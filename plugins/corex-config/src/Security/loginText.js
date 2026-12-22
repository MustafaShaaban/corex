/**
 * The pieces the panels of the Login Protection tab share: a sentence with code in it, and an
 * alert.
 */
import { createInterpolateElement } from '@wordpress/element';

/**
 * A translated sentence whose `<code>` parts are drawn as code, left to right in every language.
 *
 * Only for sentences the plugin wrote: a value somebody typed may hold a `<` of its own.
 *
 * @param {string} sentence The translated sentence.
 * @return {Element} The sentence.
 */
export function withCode( sentence ) {
	return createInterpolateElement( sentence, { code: <code dir="ltr" /> } );
}

/**
 * Why an action did not happen, said as soon as it appears.
 *
 * @param {Object}  root0             Props.
 * @param {boolean} [root0.isWarning] Whether it is a warning, not a failure.
 * @param {Element} root0.children    What to say.
 */
export function LoginAlert( { isWarning = false, children } ) {
	return (
		<div
			className={ `corex-login__alert${ isWarning ? ' is-warning' : '' }` }
			role="alert"
		>
			{ children }
		</div>
	);
}
