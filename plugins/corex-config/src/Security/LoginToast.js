import { useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/** How long a toast stays, in milliseconds. */
const SHOWN_FOR = 5000;

const prefersReducedMotion = () =>
	window.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches === true;

/**
 * What an action did, in the admin's toast. The region is there before the words are, which is
 * what makes a screen reader say them.
 *
 * @param {Object}      root0               Props.
 * @param {Object|null} root0.toast         The words and their tone.
 * @param {Object}      root0.fallbackFocus Holds what takes the focus when the element that had it
 *                                          before the toast is gone.
 * @param {Function}    root0.onDismiss     Takes the toast away.
 */
export default function LoginToast( { toast, fallbackFocus, onDismiss } ) {
	return (
		<div role="status">
			{ toast && (
				<Toast
					toast={ toast }
					fallbackFocus={ fallbackFocus }
					onDismiss={ onDismiss }
				/>
			) }
		</div>
	);
}

function Toast( { toast, fallbackFocus, onDismiss } ) {
	const [ isFocused, setIsFocused ] = useState( false );
	const [ isPointedAt, setIsPointedAt ] = useState( false );
	const focusedBefore = useRef( null );
	const isHeld = isFocused || isPointedAt;

	useEffect( () => {
		if ( isHeld || prefersReducedMotion() ) {
			return undefined;
		}
		const timer = setTimeout( onDismiss, SHOWN_FOR );

		return () => clearTimeout( timer );
	}, [ toast, isHeld, onDismiss ] );

	const takeFocus = ( event ) => {
		// The browser gives the focus again when its window comes back: nothing had it in between.
		if ( ! isFocused ) {
			focusedBefore.current = event.relatedTarget;
		}
		setIsFocused( true );
	};

	const loseFocus = ( { currentTarget } ) => {
		const { activeElement } = currentTarget.ownerDocument;
		// Leaving for another window blurs the button and keeps it the active element.
		setIsFocused( currentTarget.contains( activeElement ) );
	};

	const dismiss = () => {
		onDismiss();
		if ( ! isFocused ) {
			return;
		}
		if ( focusedBefore.current?.isConnected ) {
			focusedBefore.current.focus();
			return;
		}
		fallbackFocus.current?.focus( { preventScroll: true } );
	};

	return (
		<div
			className={ `corex-toast corex-toast--${ toast.tone }` }
			onFocus={ takeFocus }
			onBlur={ loseFocus }
			onPointerEnter={ () => setIsPointedAt( true ) }
			onPointerLeave={ () => setIsPointedAt( false ) }
		>
			<p className="corex-toast__message">{ toast.message }</p>
			<button
				type="button"
				className="corex-toast__dismiss"
				aria-label={ __( 'Dismiss', 'corex' ) }
				onClick={ dismiss }
			>
				<span aria-hidden="true">×</span>
			</button>
		</div>
	);
}
