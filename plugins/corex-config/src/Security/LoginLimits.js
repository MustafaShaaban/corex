import { __, sprintf } from '@wordpress/i18n';
import LoginField from './LoginField.js';
import {
	FIELD_IDS,
	RANGES,
	limitsSentence,
	secondsText,
} from './loginProtectionState.js';
import { withCode } from './loginText.js';

/**
 * How many failed sign-ins lock a username out, for how long, and what is kept of them.
 *
 * @param {Object}   root0        Props.
 * @param {Object}   root0.form   What the form holds.
 * @param {Object}   root0.stored The saved settings.
 * @param {Object}   root0.errors The route's refusals by field.
 * @param {Function} root0.onEdit Takes the fields that changed.
 */
export default function LoginLimits( { form, stored, errors, onEdit } ) {
	const number = ( field, label, keptSeconds = null ) => (
		<NumberField
			field={ field }
			label={ label }
			value={ form[ field ] }
			keptSeconds={ keptSeconds }
			error={ errors[ field ] }
			onEdit={ onEdit }
		/>
	);

	return (
		<section className="corex-surface corex-security__panel">
			<header>
				<p className="corex-admin__eyebrow">
					{ __( 'LIMITS', 'corex' ) }
				</p>
				<h2>{ __( 'Sign-in limits', 'corex' ) }</h2>
			</header>
			{ ! form.limitAttempts && (
				<p className="corex-login__alert is-warning">
					{ __(
						'Failed sign-ins are not limited. These numbers are kept, and apply when you turn “Limit failed sign-ins” on.',
						'corex'
					) }
				</p>
			) }
			<p className="corex-login__sentence">
				{ limitsSentence( form, stored ) }
			</p>
			<div className="corex-login__limits">
				{ number( 'attempts', __( 'Failed attempts', 'corex' ) ) }
				{ number(
					'windowMinutes',
					__( 'Counted within, minutes', 'corex' ),
					stored.windowMinutes === null ? stored.windowSeconds : null
				) }
				{ number(
					'lockoutMinutes',
					__( 'Locked for, minutes', 'corex' ),
					stored.lockoutMinutes === null
						? stored.lockoutSeconds
						: null
				) }
				{ number(
					'retentionDays',
					__( 'Keep records, days', 'corex' )
				) }
			</div>
			<div className="corex-login__check">
				<input
					id="corex-login-log-success"
					type="checkbox"
					aria-describedby="corex-login-log-success-help"
					checked={ form.logSuccess }
					onChange={ ( event ) =>
						onEdit( { logSuccess: event.target.checked } )
					}
				/>
				<label htmlFor="corex-login-log-success">
					{ __( 'Record successful sign-ins too', 'corex' ) }
				</label>
				<p
					className="corex-login__help"
					id="corex-login-log-success-help"
				>
					{ __( 'Failed sign-ins are always recorded.', 'corex' ) }
				</p>
			</div>
			<LoginField
				id={ FIELD_IDS.proxies }
				label={ __( 'Trusted proxies', 'corex' ) }
				error={ errors.proxies }
				help={ withCode(
					__(
						'Leave this empty unless your site sits behind a proxy or a CDN. If it does, list only its addresses or ranges, one per line, at most 100, for example <code>203.0.113.0/24</code>. Anyone listed here can choose the address their attempts are counted by, and so get past the limits.',
						'corex'
					)
				) }
			>
				{ ( control ) => (
					<textarea
						{ ...control }
						rows={ 3 }
						dir="ltr"
						spellCheck={ false }
						value={ form.proxies }
						onChange={ ( event ) =>
							onEdit( { proxies: event.target.value } )
						}
					/>
				) }
			</LoginField>
		</section>
	);
}

/**
 * One number of the limits. A length kept in seconds that no number of minutes says leaves its
 * field empty, and the help says what it is.
 *
 * @param {Object}      root0             Props.
 * @param {string}      root0.field       The form field.
 * @param {string}      root0.label       Its label.
 * @param {string}      root0.value       What is typed.
 * @param {number|null} root0.keptSeconds The saved length when minutes cannot say it.
 * @param {string}      [root0.error]     The route's refusal.
 * @param {Function}    root0.onEdit      Takes the field that changed.
 */
function NumberField( { field, label, value, keptSeconds, error, onEdit } ) {
	const { min, max } = RANGES[ field ];
	const help =
		keptSeconds === null
			? sprintf(
					/* translators: 1: the lowest number allowed, 2: the highest. */
					__( 'From %1$s to %2$s', 'corex' ),
					min.toLocaleString(),
					max.toLocaleString()
				)
			: sprintf(
					/* translators: %s: a length such as "30 seconds". */
					__(
						'Now %s, set from the command line. Leave this empty to keep it.',
						'corex'
					),
					secondsText( keptSeconds )
				);

	return (
		<LoginField
			id={ FIELD_IDS[ field ] }
			label={ label }
			error={ error }
			help={ help }
		>
			{ ( control ) => (
				<input
					{ ...control }
					type="number"
					min={ min }
					max={ max }
					step={ 1 }
					value={ value }
					onChange={ ( event ) =>
						onEdit( { [ field ]: event.target.value } )
					}
				/>
			) }
		</LoginField>
	);
}
