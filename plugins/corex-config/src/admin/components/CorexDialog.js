/**
 * CorexDialog — the one way a React admin surface asks for a decision in front of the screen
 * (spec 103, FR-034 and FR-035).
 *
 * It is the native `<dialog>`, opened modally, rendered where it is written in the tree. Two
 * things follow from that, and both are why it exists:
 *
 * - **It is styled.** Every CoreX admin style and token is scoped under `.corex-admin`. The
 *   WordPress `Modal` is drawn in a portal at the end of `<body>`, outside that scope, so a
 *   CoreX control inside one had no styles and no tokens at all. A modal `<dialog>` is shown in
 *   the browser's top layer without leaving its place in the document.
 * - **The browser keeps the focus.** A modal dialog makes the rest of the page inert, moves focus
 *   into itself, closes on Escape and puts focus back where it was. None of that is written here,
 *   so none of it can be written wrong.
 *
 * Closing is the caller's: this asks to be closed and the caller stops rendering it.
 */
import { useId, useLayoutEffect, useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * @param {Object}                    props
 * @param {string}                    props.title       Names the dialog, visibly and to assistive technology.
 * @param {Function}                  props.onClose     Called when the person asks to leave: Escape, the close button, or a press that starts and ends outside the panel.
 * @param {import('react').ReactNode} props.children    The dialog's content.
 * @param {import('react').ReactNode} [props.footer]    Actions, kept in view under content that scrolls.
 * @param {string}                    [props.className] An extra class for the surface that uses it.
 * @param {boolean}                   [props.busy]      When true, leaving is refused: something is in progress that leaving would lose sight of.
 * @param {string}                    [props.variant]   `drawer` docks it to the end of the window at full height, for reading one record beside the list it came from.
 * @param {import('react').ReactNode} [props.subtitle]  What belongs under the title in the header and stays in view with it.
 * @param {import('react').ReactNode} [props.lead]      What the header holds instead of the title, beside the close button. The title and what belongs under it then begin the content, and scroll with it.
 * @param {string}                    [props.id]        An id, for a control elsewhere that says it opens this.
 * @return {import('react').ReactElement} The dialog.
 */
export default function CorexDialog( {
	title,
	onClose,
	children,
	footer,
	className = '',
	busy = false,
	variant = '',
	subtitle = null,
	lead = null,
	id,
} ) {
	const dialog = useRef( null );
	// Whether the press of the mouse now in progress began on the backdrop and, once it is let
	// go, ended there too.
	const pressOnBackdrop = useRef( false );
	const titleId = useId();

	// A layout effect, for its cleanup: that runs while the dialog is still in the document. The
	// browser hands focus back when a dialog is closed, and it cannot for one already removed.
	useLayoutEffect( () => {
		const node = dialog.current;
		// Not every environment that renders this has the method: a test's DOM may not.
		if ( typeof node.showModal === 'function' && ! node.open ) {
			node.showModal();
		}

		return () => {
			if ( typeof node.close === 'function' && node.open ) {
				node.close();
			}
		};
	}, [] );

	const leave = () => {
		if ( ! busy ) {
			onClose();
		}
	};

	// The backdrop is the dialog element itself, outside its panel.
	const isOnBackdrop = ( event ) => event.target === dialog.current;

	const heading = (
		<div className="corex-dialog__heading">
			<h2 id={ titleId } className="corex-dialog__title">
				{ title }
			</h2>
			{ subtitle }
		</div>
	);

	return (
		// Escape is the keyboard's way out and arrives as `cancel`. The mouse handlers are for a
		// press on the backdrop, and a click there is not enough to know one by: when the mouse
		// goes down on one element and comes up on another, the browser gives the click to the
		// nearest element holding both, which between the backdrop and anything in the panel is
		// this one. So both ends of the press are read, as they happen and before anything in the
		// panel can stop them: a press slid off a button and let go outside is not a way out.
		// eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
		<dialog
			ref={ dialog }
			id={ id }
			className={ [
				'corex-dialog',
				variant === 'drawer' ? 'is-drawer' : '',
				className,
			]
				.filter( Boolean )
				.join( ' ' ) }
			aria-labelledby={ titleId }
			onCancel={ ( event ) => {
				// A dialog opened inside this one has its own Escape. The browser sends
				// `cancel` to that dialog alone; React hands it on to this one as well, and
				// without this the dialog behind closed with the one in front.
				if ( event.target !== dialog.current ) {
					return;
				}
				// The caller decides whether it closes; the browser must not close it first.
				event.preventDefault();
				leave();
			} }
			onMouseDownCapture={ ( event ) => {
				pressOnBackdrop.current = isOnBackdrop( event );
			} }
			onMouseUpCapture={ ( event ) => {
				pressOnBackdrop.current =
					pressOnBackdrop.current && isOnBackdrop( event );
			} }
			onClick={ ( event ) => {
				if ( pressOnBackdrop.current && isOnBackdrop( event ) ) {
					leave();
				}
			} }
		>
			<div className="corex-dialog__panel">
				<header className="corex-dialog__header">
					{ lead || heading }
					<button
						type="button"
						className="corex-dialog__close"
						onClick={ leave }
						disabled={ busy }
						aria-label={ __( 'Close', 'corex' ) }
					>
						<span
							className="dashicons dashicons-no-alt"
							aria-hidden="true"
						/>
					</button>
				</header>
				<div className="corex-dialog__body">
					{ lead && heading }
					{ children }
				</div>
				{ footer && (
					<footer className="corex-dialog__footer">{ footer }</footer>
				) }
			</div>
		</dialog>
	);
}
