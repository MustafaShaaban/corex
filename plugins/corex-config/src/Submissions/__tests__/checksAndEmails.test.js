/**
 * What can be done with an email the form sent, from the panel (DECISIONS #794; spec 133, FR-024).
 */
import { createRoot } from '@wordpress/element';
// eslint-disable-next-line import/no-extraneous-dependencies
import { act } from 'react';

import ChecksAndEmails from '../detail/ChecksAndEmails.js';
import {
	installDateTimeConfig,
	removeDateTimeConfig,
} from '../../../../../tests/Support/adminDateTimeConfig.js';

jest.mock( '@wordpress/components', () => ( {
	Button: ( { variant, isDestructive, children, ...rest } ) => (
		<button type="button" { ...rest }>
			{ children }
		</button>
	),
} ) );

const work = { pending: '', during: ( name, task ) => task() };
let container;
let root;

beforeAll( () => {
	global.IS_REACT_ACT_ENVIRONMENT = true;
	installDateTimeConfig();
} );
afterAll( removeDateTimeConfig );
beforeEach( () => {
	container = document.body.appendChild( document.createElement( 'div' ) );
	root = createRoot( container );
} );
afterEach( () => {
	act( () => root.unmount() );
	container.remove();
} );

const button = ( name ) =>
	[ ...container.querySelectorAll( 'button' ) ].find( ( { textContent } ) =>
		textContent.trim().startsWith( name )
	);

const show = ( email, more = {} ) =>
	act( () =>
		root.render(
			<ChecksAndEmails
				record={ {
					id: 41,
					flow_version_id: 3,
					related_emails: {
						bindings: {
							team_notification: {
								attempt_id: 'an-attempt',
								state: 'failed',
								kind: 'team_notification',
								...email,
							},
						},
					},
					...more,
				} }
				inbox={ {} }
				work={ work }
			/>
		)
	);

it( 'can send an email again and open its record while the record is kept', () => {
	show( { resendable: true } );

	expect( button( 'Send again' ).disabled ).toBe( false );
	expect( button( 'Open log' ).disabled ).toBe( false );
} );

it( 'sends nothing again from the trash', () => {
	show( { resendable: true }, { trashed: true } );

	expect( button( 'Send again' ) ).toBeUndefined();
	expect( button( 'Open log' ) ).toBeDefined();
} );

it( 'says there is no delivery record where there is none, and offers neither', () => {
	show( { resendable: false, not_resendable_reason: 'no_record' } );

	expect( container.textContent ).toContain(
		'There is no delivery record of this email'
	);
	expect( button( 'Send again' ) ).toBeUndefined();
	expect( button( 'Open log' ) ).toBeUndefined();
} );
