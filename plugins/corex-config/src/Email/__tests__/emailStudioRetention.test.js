/**
 * Delivery records are deleted after 180 days (DECISIONS #794): an empty list says none is kept,
 * never that none was made.
 */
import { createRoot } from '@wordpress/element';
// eslint-disable-next-line import/no-extraneous-dependencies
import { act } from 'react';

import { LogsPanel, OverviewPanel } from '../components/index.js';

let container;
let root;

beforeAll( () => {
	global.IS_REACT_ACT_ENVIRONMENT = true;
} );

beforeEach( () => {
	container = document.createElement( 'div' );
	document.body.appendChild( container );
	root = createRoot( container );
} );

afterEach( () => {
	act( () => root.unmount() );
	container.remove();
} );

const show = ( element ) => act( () => root.render( element ) );

it( 'says how long delivery attempts are kept, and that none is kept', () => {
	show(
		<LogsPanel
			attempts={ [] }
			captures={ [] }
			busy={ false }
			onResend={ () => {} }
		/>
	);

	expect( container.textContent ).toContain(
		'Each is removed 180 days after the email was sent.'
	);
	expect( container.textContent ).toContain(
		'No delivery attempts are kept.'
	);
	expect( container.textContent ).not.toContain( 'No attempts yet' );
} );

it( 'says there is no recent test send, not that none was ever made', () => {
	show(
		<OverviewPanel
			data={ { recentTestSends: [], health: [], counts: {} } }
			settingsUrl=""
			busy={ false }
			onScope={ () => {} }
		/>
	);

	expect( container.textContent ).toContain( 'No recent test sends.' );
} );
