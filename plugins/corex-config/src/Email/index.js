import { createRoot, render, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import CorexLoadable from '../admin/components/CorexLoadable.js';
import CorexSkeleton, {
	SkeletonBar,
} from '../admin/components/CorexSkeleton.js';
import { TABS, studioStatus } from './emailStudioClient.js';
import { Notice, StudioTabs } from './components/index.js';
import { MailOutcomeBanner } from './components/MailOutcomeBanner.js';
import { StudioPanel } from './StudioPanel.js';
import { useEmailStudio } from './useEmailStudio.js';

const config = window.corexEmailStudio || {
	restUrl: '',
	nonce: '',
	settingsUrl: '',
};

function translatedTabs() {
	const labels = {
		overview: __( 'Overview', 'corex' ),
		templates: __( 'Templates', 'corex' ),
		layouts: __( 'Layouts', 'corex' ),
		partials: __( 'Partials', 'corex' ),
		variables: __( 'Variables', 'corex' ),
		routing: __( 'Routing', 'corex' ),
		preview: __( 'Preview', 'corex' ),
		plain: __( 'Plain text', 'corex' ),
		test: __( 'Test send', 'corex' ),
		logs: __( 'Delivery logs', 'corex' ),
		health: __( 'Health', 'corex' ),
	};
	return TABS.map( ( tab ) => ( { ...tab, label: labels[ tab.key ] } ) );
}

const PLACEHOLDER_LINES = [ 'medium', 'full', 'long', 'full', 'medium' ];

function StudioSkeleton() {
	return (
		<CorexSkeleton>
			<section className="corex-surface">
				{ PLACEHOLDER_LINES.map( ( width, line ) => (
					<p key={ line }>
						<SkeletonBar width={ width } />
					</p>
				) ) }
			</section>
		</CorexSkeleton>
	);
}

function StudioContent( { tab, studio } ) {
	return (
		<CorexLoadable
			status={ studioStatus( studio.state ) }
			skeleton={ <StudioSkeleton /> }
			loadingLabel={ __( 'Loading Email…', 'corex' ) }
			errorMessage={ __(
				'The Email screen could not be loaded.',
				'corex'
			) }
			onRetry={ () => studio.load() }
		>
			<StudioPanel tab={ tab } studio={ studio } config={ config } />
		</CorexLoadable>
	);
}

/**
 * The tab the address names (`&tab=logs`), so that another screen can link to the log; the
 * overview otherwise.
 *
 * @return {string} A tab key.
 */
function initialTab() {
	const asked = new URLSearchParams( window.location.search ).get( 'tab' );
	return TABS.some( ( tab ) => tab.key === asked ) ? asked : 'overview';
}

function App() {
	const [ tab, setTab ] = useState( initialTab );
	const studio = useEmailStudio( config, setTab, tab );

	return (
		<div className="corex-email-app">
			<StudioTabs
				tabs={ translatedTabs() }
				active={ tab }
				onChange={ setTab }
			/>
			{ studio.state.message && (
				<Notice
					tone={
						studio.state.status === 'error' ? 'error' : 'success'
					}
				>
					{ studio.state.message }
				</Notice>
			) }
			<MailOutcomeBanner outcome={ studio.state.data?.outcome } />
			<StudioContent tab={ tab } studio={ studio } />
		</div>
	);
}

const mount = document.getElementById( 'corex-email-studio-app' );
if ( mount ) {
	if ( typeof createRoot === 'function' ) {
		createRoot( mount ).render( <App /> );
	} else {
		render( <App />, mount );
	}
}
