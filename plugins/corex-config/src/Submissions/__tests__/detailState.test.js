/**
 * What the detail pane says about one submission (spec 103, US5).
 */
import {
	answersOf,
	assignmentOf,
	contactOf,
	historyLine,
	ownerOptions,
	ownerValue,
	technicalGroups,
	exportedWords,
	formVersionLine,
	keptWords,
	positionWords,
} from '../detail/detailState.js';
import {
	installDateTimeConfig,
	removeDateTimeConfig,
} from '../../../../../tests/Support/adminDateTimeConfig.js';

beforeAll( installDateTimeConfig );
afterAll( removeDateTimeConfig );

const lead = ( overrides = {} ) => ( {
	id: 41,
	form: 'lead',
	flow: 'Lead form',
	flow_version_id: 0,
	owner_type: 'none',
	owner_key: '',
	owner_name: '',
	submitter_email: 'salma@example.com',
	questions: [
		{ key: 'name', label: 'Name', type: 'text' },
		{ key: 'email', label: 'Email', type: 'email' },
		{ key: 'phone', label: 'Phone', type: 'tel' },
		{
			key: 'looking_for',
			label: 'What are you looking for?',
			type: 'select',
		},
	],
	values: {
		name: 'Salma',
		email: 'salma@example.com',
		phone: '+20 101 699 9700',
		looking_for: 'Branding',
	},
	owners: [
		{ key: '7', label: 'Mona Adel' },
		{ key: '9', label: 'Omar Said' },
	],
	...overrides,
} );

describe( 'the answers', () => {
	it( 'are in the form’s order, under the form’s wording', () => {
		expect(
			answersOf( lead() ).map( ( answer ) => [
				answer.label,
				answer.value,
			] )
		).toEqual( [
			[ 'Name', 'Salma' ],
			[ 'Email', 'salma@example.com' ],
			[ 'Phone', '+20 101 699 9700' ],
			[ 'What are you looking for?', 'Branding' ],
		] );
	} );

	it( 'leave out a question nobody answered', () => {
		const answers = answersOf(
			lead( { values: { name: 'Salma', looking_for: 'Branding' } } )
		);

		expect( answers.map( ( answer ) => answer.key ) ).toEqual( [
			'name',
			'looking_for',
		] );
	} );

	it( 'keep an answer the form no longer asks for, under its key, last', () => {
		const answers = answersOf(
			lead( { values: { old_field: 'kept', name: 'Salma' } } )
		);

		expect( answers.map( ( answer ) => answer.label ) ).toEqual( [
			'Name',
			'old_field',
		] );
	} );

	it( 'fall back to keys when the form’s questions are not known', () => {
		expect(
			answersOf( lead( { questions: [] } ) ).map(
				( answer ) => answer.label
			)
		).toEqual( [ 'name', 'email', 'phone', 'looking_for' ] );
	} );
} );

describe( 'how to reach the sender', () => {
	it( 'is the email and the phone the form asked for', () => {
		expect( contactOf( lead() ) ).toEqual( {
			email: 'salma@example.com',
			phone: '+20 101 699 9700',
			phoneHref: '+201016999700',
		} );
	} );

	it( 'is the email answer when the submission recorded no sender address', () => {
		expect( contactOf( lead( { submitter_email: '' } ) ).email ).toBe(
			'salma@example.com'
		);
	} );

	it( 'is nothing for a form that asked for neither', () => {
		expect(
			contactOf(
				lead( {
					submitter_email: '',
					questions: [ { key: 'name', label: 'Name', type: 'text' } ],
				} )
			)
		).toEqual( { email: '', phone: '', phoneHref: '' } );
	} );
} );

describe( 'the assignment control', () => {
	it( 'lists nobody, then the people who can own a submission', () => {
		expect( ownerOptions( lead() ) ).toEqual( [
			{ value: 'none', label: 'Unassigned' },
			{ value: 'user:7', label: 'Mona Adel' },
			{ value: 'user:9', label: 'Omar Said' },
		] );
		expect( ownerValue( lead() ) ).toBe( 'none' );
	} );

	it( 'shows the person a submission is assigned to as chosen', () => {
		expect(
			ownerValue( lead( { owner_type: 'user', owner_key: '9' } ) )
		).toBe( 'user:9' );
	} );

	it.each( [
		[
			'a team, by its name',
			{
				owner_type: 'team',
				owner_key: 'sales',
				owner_names: { 'team:sales': 'Sales' },
			},
			{ value: 'team:sales', label: 'Sales' },
		],
		[
			'the form’s owner',
			{
				owner_type: 'flow_owner',
				owner_key: '',
				owner_names: { 'flow_owner:': 'Form owner (not set)' },
			},
			{ value: 'flow_owner:', label: 'Form owner (not set)' },
		],
		[
			'an account that is gone',
			{ owner_type: 'user', owner_key: '3' },
			{
				value: 'user:3',
				label: 'Someone who is no longer on the site',
			},
		],
		[
			'a person who can no longer manage submissions',
			{ owner_type: 'user', owner_key: '3', owner_name: 'Former Staff' },
			{ value: 'user:3', label: 'Former Staff' },
		],
	] )(
		'keeps %s in the list when that is the current owner',
		( _name, owner, option ) => {
			const options = ownerOptions( lead( owner ) );

			expect( options ).toHaveLength( 4 );
			expect( options[ 3 ] ).toEqual( option );
			expect( ownerValue( lead( owner ) ) ).toBe( option.value );
		}
	);

	it( 'offers what the bulk bar offers, where the server says who that is', () => {
		const assignable = [
			{ value: 'none', label: 'Unassigned' },
			{ value: 'user:7', label: 'Mona Adel' },
			{ value: 'team:sales', label: 'Sales (team)' },
		];

		expect(
			ownerOptions(
				lead( {
					assignable,
					owner_type: 'team',
					owner_key: 'sales',
				} )
			)
		).toEqual( assignable );
	} );

	it( 'names whom it was assigned to by the names the server sent', () => {
		const names = {
			'team:sales': 'Sales',
			'flow_owner:': 'Form owner (not set)',
		};
		for ( const [ to, name ] of Object.entries( names ) ) {
			expect(
				historyLine(
					{ stage: 'assignment', summary: { to } },
					lead( { owner_names: names } )
				)
			).toBe( `Assigned to ${ name }` );
		}
	} );

	it.each( [
		[ 'none', { owner_type: 'none', owner_key: '' } ],
		[ 'user:9', { owner_type: 'user', owner_key: '9' } ],
		[ 'team:sales', { owner_type: 'team', owner_key: 'sales' } ],
	] )( 'turns "%s" into what the route takes', ( value, assignment ) => {
		expect( assignmentOf( value ) ).toEqual( assignment );
	} );
} );

describe( 'the technical details', () => {
	it( 'are only the groups that hold something', () => {
		const groups = technicalGroups(
			lead( {
				hidden_metadata: {},
				utm: { source: 'newsletter' },
				consent_snapshot: null,
			} )
		);

		expect( groups.map( ( group ) => group.id ) ).toEqual( [ 'utm' ] );
		expect( groups[ 0 ].entries ).toEqual( [ [ 'source', 'newsletter' ] ] );
	} );

	it( 'are none at all when nothing was recorded', () => {
		expect( technicalGroups( lead() ) ).toEqual( [] );
	} );
} );

describe( 'a line of the history', () => {
	const said = ( event, record = lead() ) => historyLine( event, record );

	it.each( [
		[ { stage: 'submitted', outcome: 'success' }, 'Submitted' ],
		[ { stage: 'read', outcome: 'success' }, 'Marked read' ],
		[ { stage: 'unread', outcome: 'success' }, 'Marked unread' ],
		[ { stage: 'note', outcome: 'success' }, 'Note added' ],
		[ { stage: 'email', outcome: 'success' }, 'Reply sent' ],
		[ { stage: 'email', outcome: 'failure' }, 'Reply could not be sent' ],
	] )( 'says what happened: %j', ( event, line ) => {
		expect( said( event ) ).toBe( line );
	} );

	it( 'names both statuses of a status change', () => {
		expect(
			said( {
				stage: 'status',
				outcome: 'success',
				summary: { from: 'new', to: 'in_progress' },
			} )
		).toBe( 'Status changed from New to In progress' );
	} );

	it( 'names the person a submission was assigned to', () => {
		const record = lead( {
			owners: [ { key: '7', label: 'Salma Adel' } ],
		} );

		expect(
			said( { stage: 'assignment', summary: { to: 'user:7' } }, record )
		).toBe( 'Assigned to Salma Adel' );
		expect(
			said( { stage: 'assignment', summary: { to: 'none' } }, record )
		).toBe( 'Unassigned' );
	} );

	it( 'does not print an owner it cannot name', () => {
		expect(
			said( { stage: 'assignment', summary: { to: 'user:99' } } )
		).toBe( 'Assignment changed' );
	} );

	it( 'says what became of the notification', () => {
		expect(
			said( {
				stage: 'notification',
				outcome: 'failure',
				summary: { delivery_status: 'bounced' },
			} )
		).toBe( 'Notification bounced' );
	} );

	it( 'says of an event it does not know that there was one, and never a stored code', () => {
		expect( said( { stage: 'imported', outcome: 'success' } ) ).toBe(
			'Another change was recorded'
		);
	} );

	it.each( [
		[ { stage: 'trash' }, 'Moved to the trash' ],
		[
			{ stage: 'trash', summary: { via: 'retention' } },
			'Moved to the trash when its period ended',
		],
		[ { stage: 'restore' }, 'Restored from the trash' ],
		[
			{ stage: 'retention', summary: { state: 'anonymized' } },
			'Anonymized',
		],
		[ { stage: 'retention', summary: { state: 'archived' } }, 'Archived' ],
	] )( 'says what became of it (FR-030): %j', ( event, line ) => {
		expect( said( event ) ).toBe( line );
	} );

	it( 'names who did it, and says so when that account is gone (FR-030)', () => {
		const record = lead( { actors: { 7: 'Mona Adel', 8: '' } } );

		expect(
			said( { stage: 'read', summary: { actor_id: 7 } }, record )
		).toBe( 'Marked read, by Mona Adel' );
		expect(
			said( { stage: 'note', summary: { actor_id: 8 } }, record )
		).toBe( 'Note added, by someone who is no longer on the site' );
	} );

	it( 'names an owner who can no longer be given a submission', () => {
		expect(
			said(
				{ stage: 'assignment', summary: { to: 'user:7' } },
				lead( { owner_names: { 'user:7': 'Mona Adel' } } )
			)
		).toContain( 'Mona Adel' );
	} );
} );

describe( 'the form a submission was sent with (FR-030)', () => {
	it( 'names its version and when that was saved, or only the version', () => {
		expect(
			formVersionLine( {
				form_version: { number: 3, saved_at: '2026-10-01 10:00:00' },
			} )
		).toMatch( /^Sent with version 3 of the form, saved .*October/ );
		expect(
			formVersionLine( { form_version: { number: 3, saved_at: '' } } )
		).toBe( 'Sent with version 3 of the form' );
	} );

	it( 'is nothing when no version is known', () => {
		expect( formVersionLine( { form_version: null } ) ).toBe( '' );
	} );
} );

describe( 'how long a submission is kept (spec 133, FR-030)', () => {
	const now = Date.parse( '2026-12-22T00:00:00Z' );
	const due = ( at ) => ( {
		retention_state: 'active',
		retention: { days: 365, due_at: at },
	} );

	it( 'says it is kept when no period is set', () => {
		expect( keptWords( due( null ), now ) ).toBe(
			'Kept until someone deletes it'
		);
	} );

	it( 'says a period ends when somebody applies it, before it and after', () => {
		expect( keptWords( due( '2027-12-22T00:00:00+00:00' ), now ) ).toMatch(
			/^Past its period from .*2027.*, when someone applies it$/
		);
		expect( keptWords( due( '2026-12-01T00:00:00+00:00' ), now ) ).toMatch(
			/^Past its period since .*2026.*, until someone applies it$/
		);
	} );

	it( 'says when it was anonymized, where that was recorded', () => {
		const record = { retention_state: 'anonymized' };
		expect( keptWords( record ) ).toBe( 'Anonymized' );
		expect(
			keptWords( {
				...record,
				timeline: [
					{
						stage: 'retention',
						summary: { state: 'anonymized' },
						created_at: '2026-12-20 10:00:00',
					},
				],
			} )
		).toMatch( /^Anonymized on .*December/ );
	} );

	it( 'says archived, and nothing in the trash, whose own period the list says', () => {
		expect( keptWords( { retention_state: 'archived' } ) ).toBe(
			'Archived'
		);
		expect( keptWords( { ...due( null ), trashed: true } ) ).toBe( '' );
	} );

	it( 'says when it was exported, and nothing when it was not', () => {
		expect( exportedWords( { exported_at: null } ) ).toBe( '' );
		expect(
			exportedWords( { exported_at: '2026-12-20 10:00:00' } )
		).toMatch( /^Exported on .*December/ );
	} );
} );

it( 'FR-030 says where a submission is in the list', () => {
	expect( positionWords( 1, 223 ) ).toBe( '1 of 223' );
} );
