/**
 * One field of the Login Protection tab: its label, its control, why it was refused and its help.
 *
 * @param {Object}   root0          Props.
 * @param {string}   root0.id       The control's id, which a refusal's link points to.
 * @param {string}   root0.label    The label.
 * @param {string}   [root0.error]  The route's sentence when it refused the value.
 * @param {Element}  root0.help     What to know before typing.
 * @param {Function} root0.children Draws the control from the props that tie it to the texts.
 */
export default function LoginField( { id, label, error, help, children } ) {
	return (
		<div className="corex-login__field">
			<label htmlFor={ id }>{ label }</label>
			{ children( {
				id,
				'aria-invalid': error ? 'true' : undefined,
				'aria-describedby': error
					? `${ id }-error ${ id }-help`
					: `${ id }-help`,
			} ) }
			{ error && (
				<p className="corex-login__error" id={ `${ id }-error` }>
					{ error }
				</p>
			) }
			<p className="corex-login__help" id={ `${ id }-help` }>
				{ help }
			</p>
		</div>
	);
}
