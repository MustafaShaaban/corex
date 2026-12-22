import { useCallback, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import LoginLimits from './LoginLimits.js';
import LoginLockouts from './LoginLockouts.js';
import LoginRecovery from './LoginRecovery.js';
import LoginSave from './LoginSave.js';
import LoginStatusCard from './LoginStatusCard.js';
import LoginSwitches from './LoginSwitches.js';
import LoginToast from './LoginToast.js';
import {
	changedSettings,
	formAfterSave,
	isChanged,
	lockoutList,
	loginForm,
	refusalAfterEdit,
	refusedFields,
	storedLogin,
} from './loginProtectionState.js';
import { securityEndpoint } from './securityCenterState.js';

/**
 * The Login Protection tab (spec 124, User Stories 6 to 8): what is in use, the switches and the
 * limits with one Save, the lockouts, and the ways back in.
 *
 * @param {Object} root0        Props.
 * @param {Object} root0.config The security config the page prints.
 */
export default function LoginProtection( { config } ) {
	const [ stored, setStored ] = useState( () =>
		storedLogin( config.loginPolicy )
	);
	const [ form, setForm ] = useState( () => loginForm( stored ) );
	const [ lockouts, setLockouts ] = useState( () => lockoutList( config ) );
	const [ refusal, setRefusal ] = useState( null );
	const [ isSaving, setIsSaving ] = useState( false );
	const [ toast, setToast ] = useState( null );
	const isPressed = useRef( false );
	const lockoutsHeading = useRef( null );
	const dismissToast = useCallback( () => setToast( null ), [] );

	const post = async ( path, body = {} ) => {
		if ( ! window.Corex?.api || ! config.restUrl ) {
			return {
				ok: false,
				envelope: {
					message: __( 'The security API is unavailable.', 'corex' ),
				},
			};
		}

		return window.Corex.api.post(
			securityEndpoint( config.restUrl, path ),
			body,
			{ nonce: config.nonce }
		);
	};

	const edit = ( patch ) => {
		setForm( ( current ) => ( { ...current, ...patch } ) );
		setRefusal( ( current ) =>
			refusalAfterEdit( current, Object.keys( patch ) )
		);
	};

	const save = async () => {
		if ( isPressed.current ) {
			return;
		}
		setRefusal( null );
		if ( ! isChanged( form, stored ) ) {
			setToast( {
				tone: 'info',
				message: __(
					'Nothing to save. No setting has changed.',
					'corex'
				),
			} );
			return;
		}
		isPressed.current = true;
		setIsSaving( true );
		const { ok, envelope } = await post(
			'login-protection',
			changedSettings( form, stored )
		);
		isPressed.current = false;
		setIsSaving( false );

		if ( ! ok ) {
			setRefusal( {
				message: envelope.message,
				isWarning: envelope.code === 'login_settings_busy',
				errors: refusedFields( envelope.errors ),
			} );
			return;
		}

		const saved = storedLogin( envelope.data.login_protection );
		setStored( saved );
		setForm( ( current ) => formAfterSave( current, form, saved ) );
		setToast( { tone: 'success', message: envelope.data.message } );
	};

	const panel = {
		form,
		stored,
		errors: refusal?.errors || {},
		onEdit: edit,
	};

	return (
		<div className="corex-login">
			<LoginStatusCard
				stored={ stored }
				active={ lockouts.active }
				isRecoveryActive={ config.recoveryActive === true }
			/>
			<LoginSwitches { ...panel } />
			<LoginLimits { ...panel } />
			<LoginSave
				hasChanges={ isChanged( form, stored ) }
				isSaving={ isSaving }
				refusal={ refusal }
				onSave={ save }
			/>
			<LoginLockouts
				headingRef={ lockoutsHeading }
				lockouts={ lockouts }
				isLimited={ stored.limitAttempts }
				post={ post }
				onLockouts={ setLockouts }
				onToast={ setToast }
			/>
			<LoginRecovery command={ config.recoveryCommand } />
			<LoginToast
				toast={ toast }
				fallbackFocus={ lockoutsHeading }
				onDismiss={ dismissToast }
			/>
		</div>
	);
}
