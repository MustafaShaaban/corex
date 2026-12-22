import { __ } from '@wordpress/i18n';
import CorexTime from '../admin/components/CorexTime.js';
import LoginProtection from './LoginProtection.js';
import { securityState } from './securityCenterState.js';

/**
 * Which panels belong to which section of the screen (spec 077, FR-001).
 *
 * `all` keeps the pre-077 behaviour — every panel in one mount — so the component stays usable
 * outside the sectioned screen and its existing tests keep describing something real.
 */
const SECTION_PANELS = {
	environment: [ 'readiness' ],
	login: [ 'login' ],
	activity: [ 'activity' ],
	all: [ 'readiness', 'login', 'activity' ],
};

export default function SecurityCenter( { config = {}, section = 'all' } ) {
	const state = securityState( config );
	const panels = SECTION_PANELS[ section ] || SECTION_PANELS.all;
	const shows = ( panel ) => panels.includes( panel );

	return (
		<div className="corex-security" data-testid="corex-security-center">
			{ shows( 'readiness' ) && <LaunchChecklist state={ state } /> }
			{ shows( 'login' ) && <LoginProtection config={ config } /> }
			{ shows( 'activity' ) && (
				<div className="corex-security__grid">
					<Activity activity={ state.activity } />
				</div>
			) }
		</div>
	);
}

/**
 * Production readiness — evidence, not a control.
 *
 * It used to carry a target-mode selector, a "Type PRODUCTION" box and a maintenance confirmation,
 * none of which applied anything: the real, nonce- and capability-gated mode form is rendered by
 * ModePanel further down the same page. Two identical sets of controls,
 * one inert, sat one above the other.
 *
 * It is the one launch checklist (spec 118), in the words of the gate: each group with its own "N
 * of M ready", each row with its state in a word beside an icon, and a link to the fix on every row
 * that is not ready (US-SEC-09).
 *
 * @param {Object} root0       Props.
 * @param {Object} root0.state The security-center state.
 */
function LaunchChecklist( { state } ) {
	const readiness = state.readiness;
	const groups = readiness.groups.length
		? readiness.groups
		: [ { key: 'security', title: '', count: '', rows: readiness.checks } ];

	return (
		<section className="corex-surface corex-security__panel">
			<header className="corex-security__head">
				<div>
					<p className="corex-admin__eyebrow">
						{ __( 'LAUNCH CHECKLIST', 'corex' ) }
					</p>
					<h2>{ __( 'Production readiness', 'corex' ) }</h2>
				</div>
				<span className="corex-security__count">
					{ readiness.count }
				</span>
			</header>
			{ readiness.blockingText ? (
				<p className="corex-security__blocking">
					{ readiness.blockingText }
				</p>
			) : null }
			{ groups.map( ( group ) => (
				<div className="corex-checklist__group" key={ group.key }>
					{ group.title ? (
						<h3 className="corex-checklist__group-head">
							<span>{ group.title }</span>
							<span className="corex-checklist__group-count">
								{ group.count }
							</span>
						</h3>
					) : null }
					<ul className="corex-checklist">
						{ group.rows.map( ( check ) => (
							<ChecklistRow key={ check.key } check={ check } />
						) ) }
					</ul>
				</div>
			) ) }
		</section>
	);
}

/**
 * One check: its name (the link to its fix while it is not ready), its state in a word beside an
 * icon, and what is missing. The markup the server draws on the Hardening tab, except that a
 * constant named in a note is plain text here.
 *
 * @param {Object} root0       Props.
 * @param {Object} root0.check One normalized check.
 */
function ChecklistRow( { check } ) {
	return (
		<li
			className={ `corex-checklist__row is-${ check.chip }` }
			data-check={ check.key }
		>
			<span className="corex-checklist__label">
				{ check.resolutionUrl && check.state !== 'pass' ? (
					<a href={ check.resolutionUrl }>{ check.label }</a>
				) : (
					check.label
				) }
			</span>
			<span className={ `corex-state-chip is-${ check.chip }` }>
				<span className="corex-state-chip__icon" aria-hidden="true" />
				{ check.word }
			</span>
			<span className="corex-checklist__note">{ check.detail }</span>
		</li>
	);
}

function Activity( { activity } ) {
	return (
		<section className="corex-surface corex-security__panel">
			<h2>{ __( 'Security activity', 'corex' ) }</h2>
			{ activity.length === 0 ? (
				<p>
					{ __(
						'No security events are present in the localized snapshot.',
						'corex'
					) }
				</p>
			) : (
				<ul>
					{ activity.map( ( event ) => (
						<li key={ event.id }>
							<span>{ event.label }</span>
							<small>
								<CorexTime
									value={ event.occurredAt }
									absent={ __(
										'Time not recorded',
										'corex'
									) }
								/>
							</small>
						</li>
					) ) }
				</ul>
			) }
		</section>
	);
}
