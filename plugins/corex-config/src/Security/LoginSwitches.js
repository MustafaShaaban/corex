import { __, _x } from '@wordpress/i18n';
import LoginField from './LoginField.js';
import { FIELD_IDS } from './loginProtectionState.js';
import { withCode } from './loginText.js';

/**
 * The three things login protection does, one switch for each, and the address people sign in at.
 *
 * @param {Object}   root0        Props.
 * @param {Object}   root0.form   What the form holds.
 * @param {Object}   root0.stored The saved settings.
 * @param {Object}   root0.errors The route's refusals by field.
 * @param {Function} root0.onEdit Takes the fields that changed.
 */
export default function LoginSwitches( { form, stored, errors, onEdit } ) {
	return (
		<section className="corex-surface corex-security__panel">
			<header>
				<p className="corex-admin__eyebrow">
					{ __( 'LOGIN POLICY', 'corex' ) }
				</p>
				<h2>{ __( 'Protection settings', 'corex' ) }</h2>
			</header>
			<div className="corex-login__switches">
				<SwitchRow
					id="corex-login-hide-wp-login"
					title={ withCode(
						__(
							'Hide <code>wp-login.php</code>: sign in only at your own address',
							'corex'
						)
					) }
					help={ withCode(
						__(
							'While it is hidden, <code>/login</code>, <code>/admin</code> and <code>/dashboard</code> answer “not found” too.',
							'corex'
						)
					) }
					isOn={ form.hideWpLogin }
					onChange={ ( hideWpLogin ) => onEdit( { hideWpLogin } ) }
				>
					<LoginAddress
						slug={ form.slug }
						base={ stored.loginUrlBase }
						error={ errors.slug }
						onChange={ ( slug ) => onEdit( { slug } ) }
					/>
					{ form.hideWpLogin && ! form.hideAdmin && (
						<p className="corex-security__warning">
							{ withCode(
								__(
									'Your address is not private yet. A signed-out visit to <code>wp-admin</code> is sent to it, so anyone can find it. Hide the admin too to keep it private.',
									'corex'
								)
							) }
						</p>
					) }
					{ form.hideWpLogin && ! stored.hideWpLogin && (
						<p className="corex-security__warning">
							{ withCode(
								__(
									'Bookmark your address before you save. After that <code>wp-login.php</code> answers “not found” for everyone. If you lose the address, Recovery at the end of this page gives two ways back in.',
									'corex'
								)
							) }
						</p>
					) }
				</SwitchRow>
				<SwitchRow
					id="corex-login-hide-admin"
					title={ __(
						'Hide the admin from visitors who are not signed in',
						'corex'
					) }
					help={ withCode(
						__(
							'When on, a signed-out visit to <code>wp-admin</code> answers “not found”. The addresses that forms and plugins use keep working.',
							'corex'
						)
					) }
					isOn={ form.hideAdmin }
					onChange={ ( hideAdmin ) => onEdit( { hideAdmin } ) }
				/>
				<SwitchRow
					id="corex-login-limit-attempts"
					title={ __( 'Limit failed sign-ins', 'corex' ) }
					help={ __(
						'Too many wrong passwords lock that username from that network for a while. This is what stops guessing; hiding an address only makes it harder to find.',
						'corex'
					) }
					isOn={ form.limitAttempts }
					onChange={ ( limitAttempts ) =>
						onEdit( { limitAttempts } )
					}
				/>
			</div>
		</section>
	);
}

function SwitchRow( { id, title, help, isOn, onChange, children } ) {
	return (
		<div className="corex-login__row">
			<div className="corex-login__text">
				<h3 id={ `${ id }-title` }>{ title }</h3>
				<p className="corex-login__help" id={ `${ id }-help` }>
					{ help }
				</p>
			</div>
			<label className="corex-switch" htmlFor={ id }>
				<span className="corex-switch__control">
					<input
						id={ id }
						type="checkbox"
						role="switch"
						className="corex-switch__input"
						aria-labelledby={ `${ id }-title` }
						aria-describedby={ `${ id }-help` }
						checked={ isOn }
						onChange={ ( event ) =>
							onChange( event.target.checked )
						}
					/>
					<span className="corex-toggle__knob" aria-hidden="true" />
				</span>
				<span className="corex-switch__state" aria-hidden="true">
					<span className="corex-switch__on">
						{ _x( 'On', 'a login protection switch', 'corex' ) }
					</span>
					<span className="corex-switch__off">
						{ _x( 'Off', 'a login protection switch', 'corex' ) }
					</span>
				</span>
			</label>
			{ children && (
				<div className="corex-login__under">{ children }</div>
			) }
		</div>
	);
}

function LoginAddress( { slug, base, error, onChange } ) {
	return (
		<LoginField
			id={ FIELD_IDS.slug }
			label={ __( 'Your login address', 'corex' ) }
			error={ error }
			help={ __(
				'3 to 81 characters: lowercase letters, numbers and hyphens. It works while any of these switches is on.',
				'corex'
			) }
		>
			{ ( control ) => (
				<div className="corex-login__slug" dir="ltr">
					<code>{ base }</code>
					<input
						{ ...control }
						type="text"
						dir="ltr"
						autoComplete="off"
						autoCapitalize="none"
						spellCheck={ false }
						value={ slug }
						onChange={ ( event ) => onChange( event.target.value ) }
					/>
				</div>
			) }
		</LoginField>
	);
}
