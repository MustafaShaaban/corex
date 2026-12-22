/**
 * `data-status` on the catalog is `ready` only when its list is.
 *
 * It said `ready` between the first render and the first request, while the list was still a
 * placeholder. A browser test that waits for `ready` then read an empty list, made its flow a second
 * time and was refused.
 */
import { createRoot } from '@wordpress/element';
// eslint-disable-next-line import/no-extraneous-dependencies
import { act } from 'react';

import { FlowList } from '../FlowList.js';

let container;
let root;

beforeEach( () => {
	global.IS_REACT_ACT_ENVIRONMENT = true;
	container = document.createElement( 'div' );
	document.body.appendChild( container );
	root = createRoot( container );
} );

afterEach( () => {
	act( () => root.unmount() );
	document.body.innerHTML = '';
} );

it.each( [
	[ 'before the first request', 'idle', false, 'loading' ],
	[ 'during the first request', 'loading', false, 'loading' ],
	[ 'when the first request failed', 'error', false, 'ready' ],
	[ 'when the flows were answered', 'ready', true, 'ready' ],
	[ 'while a flow is saved', 'mutating', true, 'loading' ],
] )( '%s', ( _when, status, listed, expected ) => {
	act( () => {
		root.render(
			<FlowList
				flows={ [] }
				status={ status }
				listed={ listed }
				ownerId={ 1 }
				onLoad={ () => {} }
				onCreate={ () => {} }
				onSelect={ () => {} }
			/>
		);
	} );

	expect(
		container.querySelector( '.corex-flow-list__catalog' ).dataset.status
	).toBe( expected );
} );
