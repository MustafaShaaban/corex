/**
 * The submissions before and after the open one, in the list as it is filtered and across its
 * pages (spec 133, FR-030).
 *
 * A place is counted from the first submission of the first page. It is remembered: under
 * "Unread only" opening a submission takes it out of the list, and the one after it is then
 * where it was.
 */
import { useEffect, useRef, useState } from '@wordpress/element';

/**
 * @param {Object}   state         The inbox's state.
 * @param {Object[]} state.items   The rows of the page shown.
 * @param {number}   state.page    That page.
 * @param {number}   state.perPage How many rows a page holds.
 * @param {number}   id            A submission.
 * @return {number} Its place in the whole list, or -1 when it is not on the page shown.
 */
export function placeOf( { items, page, perPage }, id ) {
	const index = items.findIndex( ( item ) => item.id === id );

	return index < 0 ? -1 : ( page - 1 ) * perPage + index;
}

/**
 * @param {{at:number,listed:boolean}} place Where the open submission is, or was.
 * @param {number}                     total How many the list holds.
 * @return {{previous:number,next:number}} The places beside it; -1 where there is none.
 */
export function neighboursOf( { at, listed }, total ) {
	const next = listed ? at + 1 : at;

	return { previous: at - 1, next: next < total ? next : -1 };
}

/**
 * @param {Object}   state         The inbox's state.
 * @param {Object[]} state.items   The rows of the page shown.
 * @param {number}   state.page    That page.
 * @param {number}   state.perPage How many rows a page holds.
 * @param {number}   at            A place in the whole list.
 * @return {{page:number,id:number}} The page it is on, and its submission: 0 when that page is not the one shown.
 */
export function rowAt( { items, page, perPage }, at ) {
	const target = Math.floor( at / perPage ) + 1;

	return {
		page: target,
		id: target === page ? items[ at % perPage ]?.id || 0 : 0,
	};
}

/**
 * @param {Object}   state  The inbox's state.
 * @param {Function} turnTo Shows another page of the list.
 * @param {Function} open   Opens a submission.
 * @return {{at:number,total:number,listed:boolean,moving:boolean,previous:Function|null,next:Function|null}|null} Where the open submission is and how to move on from it; null when it did not come from this list.
 */
export function useNeighbours( state, turnTo, open ) {
	const { drawer, total } = state;
	const last = useRef( { id: 0, at: -1 } );
	// The place asked for on a page that is still being read.
	const [ wanted, setWanted ] = useState( -1 );
	const found = placeOf( state, drawer.id );
	const listed = drawer.open && found >= 0;

	useEffect( () => {
		if ( listed ) {
			last.current = { id: drawer.id, at: found };
		}
	}, [ listed, drawer.id, found ] );

	useEffect( () => {
		if ( wanted < 0 ) {
			return;
		}
		if ( ! drawer.open || state.status === 'error' || wanted >= total ) {
			setWanted( -1 );
			return;
		}
		const { page, id } = rowAt( state, wanted );
		if ( state.status === 'ready' && page === state.page ) {
			setWanted( -1 );
			if ( id ) {
				open( id );
			}
		}
	}, [ wanted, state, drawer.open, total, open ] );

	if (
		! drawer.open ||
		( ! listed && ( last.current.id !== drawer.id || total === 0 ) )
	) {
		return null;
	}

	const at = listed ? found : last.current.at;
	const beside = neighboursOf( { at, listed }, total );
	const goTo = ( place ) => () => {
		const { page, id } = rowAt( state, place );
		if ( id ) {
			open( id );
			return;
		}
		setWanted( place );
		turnTo( page );
	};

	return {
		at,
		total,
		listed,
		moving: wanted >= 0,
		previous: beside.previous < 0 ? null : goTo( beside.previous ),
		next: beside.next < 0 ? null : goTo( beside.next ),
	};
}
