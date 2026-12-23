/**
 * Draws one block's `edit` with the shared stand-ins and compares the tree with its
 * `parity.json` (spec 136, "The parity contract", FR-012; DECISIONS #671). Call
 * `installStandIns( jest )` in the test file first.
 */
const fs = require( 'fs' );
const path = require( 'path' );
const {
	CHILD_BLOCK,
	formatTree,
	isBlockClass,
	normalizeTree,
	parityTree,
} = require( './tree' );
const { renderEdit } = require( './render' );
const { registeredBlock } = require( './stand-ins' );
const { editorScriptsOf } = require( './gate' );

/**
 * What a fixture may say the page needs to draw the block (`needs`): a current post, a mega menu
 * panel (a template part of the `mega-menu` area named by the fixture's `panel` attribute), or a
 * plug-in, named `plugin:<folder>/<file>.php`, that must be active for the page to draw the tree.
 * The editor needs none of them: it draws with what it is given, and it does not draw a panel.
 */
const KNOWN_NEEDS = [ 'post', 'panel' ];
const PLUGIN_NEED = /^plugin:[^/\s]+\/[^/\s]+\.php$/;

/**
 * @param {string} need One entry of a fixture's `needs`.
 * @return {boolean} Whether a test can give it.
 */
function isKnownNeed( need ) {
	return KNOWN_NEEDS.includes( need ) || PLUGIN_NEED.test( String( need ) );
}

const json = ( tree ) => JSON.stringify( tree, null, 2 );

/**
 * What makes a fixture unable to fail: no tree, no root that carries the prefix itself (a wrong
 * prefix gives an empty tree on both sides; a dialog's button comes before the element that carries
 * it, so any root may), or a `pageOnly` class that is a class of the block, which could hide a whole subtree from the page's side. A child block (its
 * `block.json` names a `parent`) prints its parent's prefix, so its first root carries a class of
 * the block (`corex-accordion__item`) rather than the prefix itself.
 *
 * @param {string} name       The block's name, for the messages.
 * @param {Object} fixture    The block's `parity.json`.
 * @param {Object} [metadata] The block's `block.json`, for its `parent`.
 * @return {Array<string>} The problems, each naming the block.
 */
function fixtureProblems( name, fixture, metadata = {} ) {
	const prefix = String( fixture.prefix || '' );
	const tree = normalizeTree( fixture.tree );
	const isChild =
		Array.isArray( metadata.parent ) && metadata.parent.length > 0;
	const problems = [];

	if ( tree.length === 0 ) {
		problems.push(
			`${ name }: parity.json has no tree, so the comparison proves nothing`
		);
	} else if ( isChild ) {
		if (
			! tree[ 0 ].classes.some( ( entry ) =>
				isBlockClass( entry, prefix )
			)
		) {
			problems.push(
				`${ name }: the first root of parity.json carries no class of the block ${ prefix } (a child block prints its parent's prefix)`
			);
		}
	} else if ( ! tree.some( ( { classes } ) => classes.includes( prefix ) ) ) {
		problems.push(
			`${ name }: no root of parity.json carries the prefix class ${ prefix }`
		);
	}

	const hiding = ( fixture.pageOnly || [] ).filter(
		( entry ) => prefix !== '' && isBlockClass( entry, prefix )
	);
	if ( hiding.length > 0 ) {
		problems.push(
			`${ name }: pageOnly may not name a class of the block: ${ hiding.join( ', ' ) }`
		);
	}

	return problems;
}

/**
 * What a `parity.json` compares: the fixture itself, and one more for each entry of its `also`, which
 * says only what differs from it (a carousel of records, beside one of slides).
 *
 * @param {string} name    The block's name.
 * @param {Object} fixture The block's `parity.json`.
 * @return {Array<[string, Object]>} Each fixture, with the name it goes by in a message.
 */
function fixturesOf( name, fixture ) {
	const { also = [], ...first } = fixture;

	return [
		[ name, first ],
		...also.map( ( { case: difference, ...changes } ) => [
			`${ name } (${ difference })`,
			{ ...first, ...changes },
		] ),
	];
}

/**
 * @param {string} folder A block folder, holding its `block.json` and its `parity.json`.
 * @return {string} Empty when the editor draws the tree of each fixture; otherwise what differs: the
 *                  block, both trees as outlines and the editor's markup.
 */
function editorParityProblem( folder ) {
	const read = ( file ) =>
		JSON.parse( fs.readFileSync( path.join( folder, file ), 'utf8' ) );
	const metadata = read( 'block.json' );

	return fixturesOf( metadata.name, read( 'parity.json' ) )
		.map( ( [ name, fixture ] ) =>
			fixtureParityProblem( folder, metadata, name, fixture )
		)
		.filter( Boolean )
		.join( '\n' );
}

/**
 * @param {string} folder   The block's folder.
 * @param {Object} metadata Its `block.json`.
 * @param {string} name     What a message calls the fixture.
 * @param {Object} fixture  What to draw, and its tree.
 * @return {string} As `editorParityProblem()`, for one fixture.
 */
function fixtureParityProblem( folder, metadata, name, fixture ) {
	const needs = fixture.needs || [];

	const problems = fixtureProblems( name, fixture, metadata );
	if ( problems.length > 0 ) {
		return problems.join( '\n' );
	}

	const unknownNeeds = needs.filter( ( need ) => ! isKnownNeed( need ) );
	if ( unknownNeeds.length > 0 ) {
		return `${ name }: parity.json needs what no test can give: ${ unknownNeeds.join(
			', '
		) }`;
	}

	const scripts = editorScriptsOf( folder, metadata );
	if ( scripts.length === 0 ) {
		return `${ name }: block.json names no editorScript file`;
	}
	scripts.forEach( ( script ) => require( script ) );
	const settings = registeredBlock( metadata.name );
	if ( ! settings || typeof settings.edit !== 'function' ) {
		return `${ name }: its editor script registered no edit for the block`;
	}

	const markup = renderEdit( settings.edit, {
		metadata,
		attributes: fixture.attributes || {},
		innerBlocks: fixture.innerBlocks,
		// The block context a parent gives a child block (`corex/accordionHeadingLevel`), and a
		// current post when the page needs one.
		context: {
			...( needs.includes( 'post' )
				? { postId: 1, postType: 'post' }
				: {} ),
			...( fixture.context || {} ),
		},
	} );
	const { tree, errors } = parityTree( markup, { prefix: fixture.prefix } );
	const expected = normalizeTree( fixture.tree );
	// The mark is the page side's, around each child block it draws; in the editor it would hide
	// what it holds from the comparison.
	if (
		new globalThis.DOMParser()
			.parseFromString( markup, 'text/html' )
			.querySelector( `[${ CHILD_BLOCK }]` )
	) {
		errors.push(
			`${ name }: its editor draws ${ CHILD_BLOCK }, the mark only the page side of the test puts around a child block`
		);
	}

	if ( errors.length === 0 && json( tree ) === json( expected ) ) {
		return '';
	}

	return [
		`${ name }: the editor does not draw the tree of its parity.json.`,
		...errors,
		'Editor:',
		formatTree( tree ),
		'parity.json:',
		formatTree( expected ),
		'Editor markup:',
		markup,
	].join( '\n' );
}

module.exports = {
	KNOWN_NEEDS,
	editorParityProblem,
	fixtureProblems,
	isKnownNeed,
};
