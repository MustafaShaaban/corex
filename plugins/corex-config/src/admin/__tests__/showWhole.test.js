/**
 * A strip that scrolls sideways shows the focused tab whole, so its ring is not cut (spec 133, FR-004).
 */
import { createRoot } from '@wordpress/element';
// eslint-disable-next-line import/no-extraneous-dependencies
import { act } from 'react';

import { StudioTabs } from '../../Email/components/StudioTabs.js';
import { StageRail } from '../../Forms/StageRail.js';

beforeAll( () => {
	global.IS_REACT_ACT_ENVIRONMENT = true;
} );

it.each( [
	[
		'the Email Studio tabs',
		<StudioTabs
			key="email"
			tabs={ [
				{ key: 'overview', label: 'Overview' },
				{ key: 'logs', label: 'Delivery logs' },
			] }
			active="overview"
			onChange={ () => {} }
		/>,
	],
	[
		'the stages of a flow',
		<StageRail
			key="stages"
			active="form"
			statuses={ {} }
			onChange={ () => {} }
		/>,
	],
] )(
	'brings the focused control of %s whole into view (spec 133, FR-004)',
	( name, strip ) => {
		const container = document.createElement( 'div' );
		document.body.appendChild( container );
		const root = createRoot( container );
		act( () => root.render( strip ) );
		const last = [ ...container.querySelectorAll( 'button' ) ].pop();
		last.scrollIntoView = jest.fn();

		act( () => last.focus() );

		expect( last.scrollIntoView ).toHaveBeenCalledWith( {
			block: 'nearest',
			inline: 'nearest',
		} );
		act( () => root.unmount() );
		container.remove();
	}
);
