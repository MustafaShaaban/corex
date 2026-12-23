/**
 * The search in the top bar (spec 133, FR-021). It opens WordPress's own command palette, which lists
 * the screens already, and adds what CoreX finds on the server: settings, forms, guides and
 * submissions, each only for a person who may open it.
 */
import apiFetch from '@wordpress/api-fetch';
import { dispatch, select } from '@wordpress/data';
import { useEffect, useMemo, useState } from '@wordpress/element';
import { addQueryArgs } from '@wordpress/url';

const PALETTE = 'core/commands';
const PREFERENCES = 'core/preferences';
const PREFIX = 'corex/';
const PAUSE = 250;
const SHORTEST = 2;
const NOTHING = { query: '', found: [] };

/**
 * What the server found, as commands of the palette.
 *
 * The palette filters what it is given by its text once more. The text it filters by holds what was
 * typed, since the server matches more than a label says (an email address, a guide's words), and the
 * entry's id, since two entries may read the same.
 *
 * @param {Array<{id: string, label: string, url: string}>} found What the server answered.
 * @param {string}                                          query What was typed.
 * @param {(url: string) => void}                           go    Opens an address.
 */
export function asCommands( found, query, go ) {
	return found.map( ( { id, label, url } ) => ( {
		name: `${ PREFIX }${ id }`,
		label,
		searchLabel: `${ label } ${ query } ${ id }`,
		category: 'view',
		callback: ( { close } ) => {
			forgetFound();
			close();
			go( url );
		},
	} ) );
}

/**
 * Takes what CoreX found out of the palette's "Recent" list, where WordPress has just put it. That list
 * holds names only, and shows the five newest it can find again with nothing typed. These are found by
 * typing alone, so each would leave an empty place there.
 */
function forgetFound() {
	const recent = select( PREFERENCES ).get( PALETTE, 'recentlyUsed' ) ?? [];
	dispatch( PREFERENCES ).set(
		PALETTE,
		'recentlyUsed',
		recent.filter( ( name ) => ! name.startsWith( PREFIX ) )
	);
}

const open = ( url ) => window.location.assign( url );

/**
 * The palette's loader: asks once the person stops typing, and drops the answer to older words.
 *
 * @param {{search: string}} props What is typed in the palette.
 */
export function useCorexResults( { search } ) {
	const query = search.trim();
	const asks = query.length >= SHORTEST;
	const [ answer, setAnswer ] = useState( NOTHING );

	useEffect( () => {
		if ( ! asks ) {
			return undefined;
		}
		let wanted = true;
		const take = ( found ) => wanted && setAnswer( { query, found } );
		const wait = setTimeout( () => {
			apiFetch( {
				path: addQueryArgs( '/corex/v1/admin-search', { query } ),
			} )
				// Without an answer the palette still finds the screens.
				.then( take, () => take( [] ) );
		}, PAUSE );

		return () => {
			wanted = false;
			clearTimeout( wait );
		};
	}, [ asks, query ] );

	const answered = asks && answer.query === query;
	const commands = useMemo(
		() => ( answered ? asCommands( answer.found, query, open ) : [] ),
		[ answered, answer, query ]
	);

	return { commands, isLoading: asks && ! answered };
}

export function enableSearch() {
	const button = document.querySelector( '[data-corex-search]' );
	if ( ! button ) {
		return;
	}
	// A site may take the palette out of its admin. Then there is nothing to open.
	if ( ! select( PALETTE ) ) {
		button.hidden = true;
		return;
	}

	dispatch( PALETTE ).registerCommandLoader( {
		name: `${ PREFIX }search`,
		hook: useCorexResults,
	} );
	button.addEventListener( 'click', () => dispatch( PALETTE ).open() );
}
