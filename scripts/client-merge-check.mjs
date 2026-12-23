#!/usr/bin/env node
/**
 * Does a release candidate merge into a client repository, and do the client's suites pass on the
 * result? (spec 116, US-NFR-08; Definition of Done item 13)
 *
 *   node scripts/client-merge-check.mjs --client <path or URL> --candidate <ref>
 *        [--framework <path or URL>] [--suite "<command>"]... [--report <file>] [--keep]
 *
 * 1. Clones the client repository into a new temporary folder (`git clone --no-local`, so the
 *    clone shares no file with it). The repository given is only read.
 * 2. Fetches the candidate from the framework repository (the checkout this script is in, unless
 *    `--framework` says otherwise) and merges it.
 * 3. Keeps deleted what the client deleted and may (`clientMayRemove` in
 *    `.github/repository-ownership.json`), as its update guide says to, and names each file. Lists
 *    every other conflict, and marks the ones in a file a `sites/<client>/corex-baseline.json`
 *    records as a local edit (`exceptions`): the change a client made on purpose and the release
 *    also changed.
 * 4. On a clean merge, moves each baseline to the candidate, as a client does once it has taken a
 *    release, and runs each `--suite` from the clone's root, `node scripts/verify-framework.mjs`
 *    first.
 * 5. Writes a Markdown report for the release record (stdout, or `--report <file>`), and exits
 *    non-zero on a conflict or a failing suite. Removes the clone unless `--keep`.
 *
 * Before a tag, the person cutting the release runs it against each running client at its
 * recorded baseline, with that client's own suites (CONTRIBUTING.md, "Before a tag"). CI runs it
 * on every pull request against a client site it generates (the `client-merge` job).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
	OWNERSHIP_FILE,
	mayBeRemovedByClient,
	parseOwnership,
	recordedBaselines,
} from './repository-ownership.mjs';

const VERIFY = 'node scripts/verify-framework.mjs';
const GIT_OPTIONS = [
	// A name that is not ASCII is printed as it is, so it can be compared.
	'-c',
	'core.quotePath=false',
	'-c',
	'user.name=CoreX client merge check',
	'-c',
	'user.email=client-merge-check@example.invalid',
];

/**
 * Runs a program, or with `args` null a command line through the system's shell.
 *
 * @param {string}        command The program, or the whole command line.
 * @param {string[]|null} args    Its arguments; null for a command line.
 * @param {string}        cwd     Where to run it.
 * @return {{status: number, output: string}} Its exit status and everything it printed.
 */
function run( command, args, cwd ) {
	const options = {
		cwd,
		shell: args === null,
		encoding: 'utf8',
		maxBuffer: 64 * 1024 * 1024,
		windowsHide: true,
	};
	const result =
		args === null
			? spawnSync( command, options )
			: spawnSync( command, args, options );
	return {
		status: result.status ?? 1,
		output: `${ result.stdout ?? '' }${ result.stderr ?? '' }`,
	};
}

function git( cwd, ...args ) {
	const result = run( 'git', [ ...GIT_OPTIONS, ...args ], cwd );

	if ( result.status !== 0 ) {
		throw new Error(
			`git ${ args.join( ' ' ) } failed in ${ cwd }:\n${ result.output }`
		);
	}

	return result.output.trim();
}

/**
 * Points a client's baseline at a framework commit, keeping its local edits: what a client does
 * once it has taken a release. Also `--record-baseline <file> <commit>`, for a client repository
 * made to be checked.
 *
 * @param {string} file    The `corex-baseline.json` to change.
 * @param {string} release The release name to record.
 * @param {string} commit  The full commit hash to record.
 */
export function recordBaseline( file, release, commit ) {
	const record = JSON.parse( fs.readFileSync( file, 'utf8' ) );
	fs.writeFileSync(
		file,
		JSON.stringify( { ...record, release, commit }, null, '\t' ) + '\n'
	);
}

/**
 * Every `sites/<client>/corex-baseline.json` in a checkout, read.
 * @param {string} root A checkout.
 */
function baselines( root ) {
	return recordedBaselines( root ).map( ( file ) => ( {
		file,
		record: JSON.parse(
			fs.readFileSync( path.join( root, file ), 'utf8' )
		),
	} ) );
}

/**
 * The conflicts a merge left, each marked when it is in a file a baseline records as a local edit.
 *
 * @param {string}   clone         The merged clone.
 * @param {Object[]} baselinesRead What `baselines()` read before the merge.
 * @return {{file: string, localEdit: (Object|null)}[]} One entry per conflicted file.
 */
function conflictsIn( clone, baselinesRead ) {
	const localEdits = new Map(
		baselinesRead.flatMap( ( { file, record } ) =>
			( record.exceptions || [] ).map( ( exception ) => [
				exception.path,
				{ ...exception, record: file },
			] )
		)
	);

	return git( clone, 'diff', '--name-only', '--diff-filter=U' )
		.split( '\n' )
		.filter( Boolean )
		.map( ( file ) => ( {
			file,
			localEdit: localEdits.get( file ) || null,
		} ) );
}

/**
 * Settles the conflicts in files the client deleted and may delete, by keeping them deleted, and
 * finishes the merge when no other conflict is left.
 *
 * @param {string} clone The clone, its merge stopped on conflicts.
 * @return {{kept: string[], merged: boolean}} The files kept deleted, and whether the merge ended.
 */
function keepDeleted( clone ) {
	// Each line is "<mode> <hash> <stage>\t<path>"; stage 2 is the client's side.
	const unmerged = git( clone, 'ls-files', '--unmerged' )
		.split( '\n' )
		.filter( Boolean )
		.map( ( line ) => {
			const [ entry, file ] = line.split( '\t' );
			return { file, stage: entry.split( ' ' )[ 2 ] };
		} );
	const clientHas = new Set(
		unmerged
			.filter( ( { stage } ) => stage === '2' )
			.map( ( { file } ) => file )
	);
	const deleted = [
		...new Set( unmerged.map( ( { file } ) => file ) ),
	].filter( ( file ) => ! clientHas.has( file ) );

	if ( deleted.length === 0 ) {
		return { kept: [], merged: false };
	}

	// The candidate's own map, since the clone's may be one of the files in conflict.
	const ownership = parseOwnership(
		JSON.parse( git( clone, 'show', `FETCH_HEAD:${ OWNERSHIP_FILE }` ) )
	);
	const kept = deleted.filter( ( file ) =>
		mayBeRemovedByClient( ownership, file )
	);

	if ( kept.length > 0 ) {
		git( clone, 'rm', '-r', '--force', '--quiet', '--', ...kept );
	}

	const merged = git( clone, 'ls-files', '--unmerged' ) === '';

	if ( merged ) {
		git( clone, 'commit', '--quiet', '--no-edit' );
	}

	return { kept, merged };
}

/**
 * Runs `verify-framework` and then each suite from the clone's root. A suite is a command line, as
 * a client's CI writes it, so the system's shell runs it.
 *
 * @param {string}   clone  The merged clone.
 * @param {string[]} suites The client's commands.
 * @return {{command: string, status: number, seconds: number, output: string}[]} One per command.
 */
function runSuites( clone, suites ) {
	return [ VERIFY, ...suites.filter( ( suite ) => suite !== VERIFY ) ].map(
		( command ) => {
			const started = Date.now();
			const outcome = run( command, null, clone );

			return {
				command,
				status: outcome.status,
				seconds: Math.round( ( Date.now() - started ) / 1000 ),
				output: outcome.output,
			};
		}
	);
}

/**
 * The check itself, with no output of its own.
 *
 * @param {Object}   options
 * @param {string}   options.client      The client repository: a path or a URL git can clone.
 * @param {string}   options.candidate   The release candidate: a ref in the framework repository.
 * @param {string}   [options.framework] The framework repository (the current folder by default).
 * @param {string[]} [options.suites]    Commands to run from the merged clone's root.
 * @param {string}   [options.workdir]   Where to make the clone (a new temporary folder by default).
 * @return {Object} What happened: baselines, candidate, keptDeleted, conflicts, suites, passed, clone.
 */
export function checkClientMerge( {
	client,
	candidate,
	framework = process.cwd(),
	suites = [],
	workdir,
} ) {
	const folder =
		workdir ||
		fs.mkdtempSync( path.join( os.tmpdir(), 'corex-client-merge-' ) );
	const clone = path.join( folder, 'client' );

	git( folder, 'clone', '--quiet', '--no-local', client, clone );

	const before = baselines( clone );
	git( clone, 'fetch', '--quiet', framework, candidate );
	const candidateCommit = git( clone, 'rev-parse', 'FETCH_HEAD' );
	const merge = run(
		'git',
		[
			...GIT_OPTIONS,
			'merge',
			'--no-edit',
			'--no-ff',
			'--quiet',
			'FETCH_HEAD',
		],
		clone
	);
	const settled =
		merge.status === 0 ? { kept: [], merged: true } : keepDeleted( clone );
	const { merged } = settled;

	if ( merged ) {
		for ( const { file } of baselines( clone ) ) {
			recordBaseline(
				path.join( clone, file ),
				`candidate ${ candidate }`,
				candidateCommit
			);
		}
	}

	const ran = merged ? runSuites( clone, suites ) : [];

	return {
		client,
		candidate,
		candidateCommit,
		baselines: before.map( ( { file, record } ) => ( {
			file,
			release: record.release,
			commit: record.commit,
		} ) ),
		merged,
		mergeOutput: merged ? '' : merge.output.trim(),
		keptDeleted: settled.kept,
		conflicts: merged ? [] : conflictsIn( clone, before ),
		suites: ran,
		passed: merged && ran.every( ( suite ) => suite.status === 0 ),
		clone,
	};
}

/**
 * The result as the release record carries it.
 * @param {Object} result What checkClientMerge() answered.
 */
export function report( result ) {
	const lines = [
		`## Client merge check: ${ result.client }`,
		'',
		`- Candidate: \`${ result.candidate }\` (${ result.candidateCommit.slice( 0, 12 ) })`,
		...result.baselines.map(
			( baseline ) =>
				`- Baseline: ${ baseline.file }, release ${ baseline.release } (${ String( baseline.commit ).slice( 0, 12 ) })`
		),
		`- Merge: ${ result.merged ? 'clean' : `**${ result.conflicts.length } conflict(s)**` }`,
		...result.keptDeleted.map(
			( file ) => `  - \`${ file }\`: kept deleted, as the client has it`
		),
	];

	if ( ! result.merged && result.conflicts.length === 0 ) {
		lines.push( '', '```text', result.mergeOutput, '```', '' );
	}

	for ( const conflict of result.conflicts ) {
		lines.push(
			conflict.localEdit
				? `  - \`${ conflict.file }\`: **a recorded local edit** (${ conflict.localEdit.record }: ${ conflict.localEdit.reason }). The client's session agrees how it is resolved before the tag.`
				: `  - \`${ conflict.file }\``
		);
	}

	for ( const suite of result.suites ) {
		lines.push(
			`- Suite \`${ suite.command }\`: ${ suite.status === 0 ? 'passed' : `**failed** (exit ${ suite.status })` }, ${ suite.seconds }s`
		);

		if ( suite.status !== 0 ) {
			lines.push(
				'',
				'```text',
				suite.output.trim().split( '\n' ).slice( -30 ).join( '\n' ),
				'```',
				''
			);
		}
	}

	lines.push(
		'',
		`**Result: ${ result.passed ? 'the candidate merges and the suites pass' : 'the tag waits' }.**`,
		''
	);

	return lines.join( '\n' );
}

function argumentsOf( argv ) {
	const options = { suites: [] };

	for ( let index = 0; index < argv.length; index++ ) {
		const flag = argv[ index ];

		if ( flag === '--keep' ) {
			options.keep = true;
		} else if ( flag === '--suite' ) {
			options.suites.push( argv[ ++index ] );
		} else if (
			[ '--client', '--candidate', '--framework', '--report' ].includes(
				flag
			)
		) {
			options[ flag.slice( 2 ) ] = argv[ ++index ];
		} else {
			throw new Error( `Unknown argument: ${ flag }` );
		}
	}

	if ( ! options.client || ! options.candidate ) {
		throw new Error(
			'Usage: node scripts/client-merge-check.mjs --client <path or URL> --candidate <ref> [--framework <repo>] [--suite "<command>"]... [--report <file>] [--keep]'
		);
	}

	return options;
}

// Run as a command, not when a test imports it: `import.meta` does not survive Jest's transform
// (the same detection as sync-project-status.mjs).
if ( path.basename( process.argv[ 1 ] ?? '' ) === 'client-merge-check.mjs' ) {
	try {
		if ( process.argv[ 2 ] === '--record-baseline' ) {
			recordBaseline( process.argv[ 3 ], 'base', process.argv[ 4 ] );
			process.exit( 0 );
		}

		const options = argumentsOf( process.argv.slice( 2 ) );
		const result = checkClientMerge( {
			...options,
			framework:
				options.framework ||
				path.resolve( path.dirname( process.argv[ 1 ] ), '..' ),
		} );
		const text = report( result );

		if ( options.report ) {
			fs.writeFileSync( options.report, text );
		}

		process.stdout.write( text );

		if ( ! options.keep ) {
			fs.rmSync( path.dirname( result.clone ), {
				recursive: true,
				force: true,
			} );
		}

		process.exit( result.passed ? 0 : 1 );
	} catch ( error ) {
		process.stderr.write( `${ error.message }\n` );
		process.exit( 2 );
	}
}
