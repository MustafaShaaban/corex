import { __, _n, _x, sprintf } from '@wordpress/i18n';
import { withCode } from './loginText.js';

/**
 * How sign-in is protected now, from the saved settings: never from the form, which describes a
 * state the site is not in until it is saved (spec 124, FR-015).
 *
 * @param {Object}  root0                  Props.
 * @param {Object}  root0.stored           The saved settings.
 * @param {number}  root0.active           How many lockouts are active.
 * @param {boolean} root0.isRecoveryActive Whether the recovery constant is set.
 */
export default function LoginStatusCard( {
	stored,
	active,
	isRecoveryActive,
} ) {
	return (
		<section className="corex-surface corex-security__panel">
			<header>
				<p className="corex-admin__eyebrow">
					{ __( 'SAVED AND IN USE', 'corex' ) }
				</p>
				<h2>{ __( 'How sign-in is protected now', 'corex' ) }</h2>
			</header>
			<dl className="corex-login__status">
				<div>
					<dt>
						<code dir="ltr">wp-login.php</code>
					</dt>
					<LoginPageState
						stored={ stored }
						isRecoveryActive={ isRecoveryActive }
					/>
				</div>
				<div>
					<dt>{ __( 'Admin, when signed out', 'corex' ) }</dt>
					<AdminState
						isHidden={ stored.hideAdmin }
						isRecoveryActive={ isRecoveryActive }
					/>
				</div>
				<div>
					<dt>{ __( 'Failed sign-ins', 'corex' ) }</dt>
					<LimitState
						isLimited={ stored.limitAttempts }
						active={ active }
					/>
				</div>
			</dl>
			{ stored.loginUrl && (
				<p className="corex-security__login-url">
					{ __( 'Sign in at:', 'corex' ) }{ ' ' }
					<a href={ stored.loginUrl } dir="ltr" rel="bookmark">
						{ stored.loginUrl }
					</a>
				</p>
			) }
			{ isRecoveryActive && (
				<p className="corex-security__warning">
					{ withCode(
						stored.hideWpLogin
							? __(
									'Recovery is on: <code>wp-login.php</code> is open to everyone. Remove <code>COREX_LOGIN_UNGUARD</code> from <code>wp-config.php</code> to hide it again.',
									'corex'
								)
							: __(
									'Recovery is on: nothing is hidden while it is. Remove <code>COREX_LOGIN_UNGUARD</code> from <code>wp-config.php</code> when you no longer need it.',
									'corex'
								)
					) }
				</p>
			) }
			{ stored.slugSubstituted && (
				<p className="corex-security__warning">
					{ sprintf(
						/* translators: 1: the unusable saved address, 2: the address in use instead. */
						__(
							'The saved login address (%1$s) cannot be used, so CoreX is serving the login at %2$s instead. Type another address, or save any change to keep the one in use.',
							'corex'
						),
						stored.storedSlug,
						stored.slug
					) }
				</p>
			) }
		</section>
	);
}

function State( { kind, word, children } ) {
	return (
		<dd>
			<span className={ `corex-state-chip is-${ kind }` }>
				<span className="corex-state-chip__icon" aria-hidden="true" />
				{ word }
			</span>
			{ children && <span>{ children }</span> }
		</dd>
	);
}

function LoginPageState( { stored, isRecoveryActive } ) {
	if ( ! stored.hideWpLogin ) {
		return (
			<State
				kind="inapplicable"
				word={ __( 'Open to everyone', 'corex' ) }
			/>
		);
	}

	if ( isRecoveryActive ) {
		return <OpenForRecovery />;
	}

	return (
		<State
			kind="done"
			word={ _x( 'Hidden', 'a sign-in address', 'corex' ) }
		>
			{ ! stored.hideAdmin &&
				__( 'Your address is still public', 'corex' ) }
		</State>
	);
}

function AdminState( { isHidden, isRecoveryActive } ) {
	if ( ! isHidden ) {
		return (
			<State
				kind="inapplicable"
				word={ __( 'Sends visitors to sign in', 'corex' ) }
			/>
		);
	}

	return isRecoveryActive ? (
		<OpenForRecovery />
	) : (
		<State
			kind="done"
			word={ _x( 'Hidden', 'a sign-in address', 'corex' ) }
		/>
	);
}

function OpenForRecovery() {
	return (
		<State
			kind="attention"
			word={ __( 'Open: recovery is on', 'corex' ) }
		/>
	);
}

function LimitState( { isLimited, active } ) {
	if ( ! isLimited ) {
		return (
			<State kind="attention" word={ __( 'Not limited', 'corex' ) }>
				{ __( 'Passwords can be guessed without end', 'corex' ) }
			</State>
		);
	}

	return (
		<State kind="done" word={ __( 'Limited', 'corex' ) }>
			{ active > 0 && (
				<a href="#lockouts">
					{ sprintf(
						/* translators: %s: a number of lockouts. */
						_n(
							'%s active lockout',
							'%s active lockouts',
							active,
							'corex'
						),
						active.toLocaleString()
					) }
				</a>
			) }
		</State>
	);
}
