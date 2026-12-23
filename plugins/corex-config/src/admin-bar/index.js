/**
 * The controls of the top bar on every CoreX screen (spec 133, FR-020 and FR-021): how the admin
 * looks to this person, and the search. The markup is the frame's own (`Corex\Admin\Frame`).
 */
import { enableAppearance } from './appearance.js';
import { enableSearch } from './search.js';

function enable() {
	enableAppearance();
	enableSearch();
}

// WordPress's palette is registered by a script that may stand after this one in the page.
if ( document.readyState === 'loading' ) {
	document.addEventListener( 'DOMContentLoaded', enable );
} else {
	enable();
}
