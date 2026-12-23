/**
 * An accordion that always keeps one open (spec 136 slice 10a, User Story 4 criterion 9; FR-042). `AccordionViewScript`
 * loads this only where an accordion has the setting on.
 *
 * The page prints one item open, and the `name` its items share lets the browser keep at most one open. This adds the
 * rest: the press that would close the open one is refused, and its question is announced as unavailable. Enter and
 * Space reach a question as a click, so refusing the click refuses them too, and the focus stays where it is.
 *
 * Only a press is refused. A link to something inside a closed answer, a search in the page, or a script opens and
 * closes items as it always did, and the question that is open afterwards is the one held.
 */

/** What a question may hold that answers a press by itself, and so does not open or close the item. */
const CONTROLS = 'a[href], button, input, label, select, textarea';

function keepOneOpen( root ) {
	const items = [
		...root.querySelectorAll( '.corex-accordion__item' ),
	].filter( ( item ) => item.closest( '.corex-accordion' ) === root );
	const questionOf = ( item ) => item.querySelector( 'summary' );

	/** @return {Element|undefined} The only open item: where several are open, one may close. */
	const held = () => {
		const open = items.filter( ( item ) => item.open );

		return open.length === 1 ? open[ 0 ] : undefined;
	};

	const announce = () => {
		const only = held();
		items.forEach( ( item ) => {
			if ( item === only ) {
				questionOf( item ).setAttribute( 'aria-disabled', 'true' );
			} else {
				questionOf( item ).removeAttribute( 'aria-disabled' );
			}
		} );
	};

	const opened = new window.MutationObserver( announce );
	items.forEach( ( item ) => {
		questionOf( item ).addEventListener( 'click', ( event ) => {
			if ( item === held() && ! event.target.closest( CONTROLS ) ) {
				event.preventDefault();
			}
		} );
		opened.observe( item, { attributeFilter: [ 'open' ] } );
	} );
	announce();
}

function init() {
	document
		.querySelectorAll( '[data-corex-accordion-keep-open]' )
		.forEach( keepOneOpen );
}

if ( document.readyState === 'loading' ) {
	document.addEventListener( 'DOMContentLoaded', init );
} else {
	init();
}
