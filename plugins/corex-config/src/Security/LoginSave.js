import { __ } from '@wordpress/i18n';
import { FIELD_IDS } from './loginProtectionState.js';
import { LoginAlert } from './loginText.js';

/** What the refusal's list calls a field: its label without the unit. */
const fieldNames = () => ( {
	slug: __( 'Your login address', 'corex' ),
	attempts: __( 'Failed attempts', 'corex' ),
	windowMinutes: __( 'Counted within', 'corex' ),
	lockoutMinutes: __( 'Locked for', 'corex' ),
	retentionDays: __( 'Keep records', 'corex' ),
	proxies: __( 'Trusted proxies', 'corex' ),
} );

/**
 * The one Save button of the tab, whether there is something to save, and why a save was refused.
 *
 * The button is never `disabled`: that would take the focus from the button just pressed.
 *
 * @param {Object}      root0            Props.
 * @param {boolean}     root0.hasChanges Whether the form differs from what is saved.
 * @param {boolean}     root0.isSaving   Whether a save is on its way.
 * @param {Object|null} root0.refusal    Why the last save did not happen.
 * @param {Function}    root0.onSave     Saves.
 */
export default function LoginSave( { hasChanges, isSaving, refusal, onSave } ) {
	return (
		<>
			{ refusal && <Refusal { ...refusal } /> }
			<div className="corex-login__save">
				{ hasChanges && (
					<p className="corex-login__help">
						{ __( 'You have unsaved changes.', 'corex' ) }
					</p>
				) }
				<button
					type="button"
					className="button button-primary"
					onClick={ onSave }
					aria-disabled={ isSaving ? 'true' : undefined }
					aria-busy={ isSaving ? 'true' : undefined }
				>
					{ isSaving
						? __( 'Saving…', 'corex' )
						: __( 'Save login protection', 'corex' ) }
				</button>
			</div>
		</>
	);
}

function Refusal( { message, isWarning, errors } ) {
	const names = fieldNames();
	const fields = Object.keys( errors );

	const focusField = ( event, field ) => {
		event.preventDefault();
		document.getElementById( FIELD_IDS[ field ] ).focus();
	};

	return (
		<LoginAlert isWarning={ isWarning }>
			<p>{ message }</p>
			{ fields.length > 0 && (
				<ul>
					{ fields.map( ( field ) => (
						<li key={ field }>
							<a
								href={ `#${ FIELD_IDS[ field ] }` }
								onClick={ ( event ) =>
									focusField( event, field )
								}
							>
								{ names[ field ] }
							</a>
						</li>
					) ) }
				</ul>
			) }
		</LoginAlert>
	);
}
