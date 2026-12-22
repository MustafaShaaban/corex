/**
 * Brings the focused control whole into the box that scrolls it. A browser leaves a control that is
 * only partly out of a scrolling box where it is, and the box cuts its focus ring.
 *
 * @param {Object} event The focus event, from anything inside the box.
 */
export function showWhole( event ) {
	if ( event.target !== event.currentTarget ) {
		event.target.scrollIntoView?.( {
			block: 'nearest',
			inline: 'nearest',
		} );
	}
}
