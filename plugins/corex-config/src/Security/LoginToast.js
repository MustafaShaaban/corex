import { useEffect, useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/** How long a toast stays, in milliseconds. */
const SHOWN_FOR = 5000;

const prefersReducedMotion = () =>
	window.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches === true;

/**
 * What an action did, in the admin's toast. The region is there before the words are, which is
 * what makes a screen reader say them.
 *
 * @param {Object}      root0           Props.
 * @param {Object|null} root0.toast     The words and their tone.
 * @param {Function}    root0.onDismiss Takes the toast away.
 */
export default function LoginToast( { toast, onDismiss } ) {
	const focusedBefore = useRef( null );

	useEffect( () => {
		if ( ! toast || prefersReducedMotion() ) {
			return undefined;
		}
		const timer = setTimeout( onDismiss, SHOWN_FOR );

		return () => clearTimeout( timer );
	}, [ toast, onDismiss ] );

	const dismiss = () => {
		onDismiss();
		focusedBefore.current?.focus();
	};

	return (
		<div role="status">
			{ toast && (
				<div className={ `corex-toast corex-toast--${ toast.tone }` }>
					<p className="corex-toast__message">{ toast.message }</p>
					<button
						type="button"
						className="corex-toast__dismiss"
						aria-label={ __( 'Dismiss', 'corex' ) }
						onFocus={ ( event ) => {
							focusedBefore.current = event.relatedTarget;
						} }
						onClick={ dismiss }
					>
						<span aria-hidden="true">×</span>
					</button>
				</div>
			) }
		</div>
	);
}
