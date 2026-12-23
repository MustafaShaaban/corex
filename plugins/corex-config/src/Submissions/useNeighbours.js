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
 * Where the open submission was, now that the list no longer holds it. Counted from the rows that
 * were around it: under "Unread only" the ones before it may have left the list too, and a place
 * remembered as a number would then skip somebody.
 *
 * @param {Object}   state         The inbox's state.
 * @param {Object[]} state.items   The rows of the page shown.
 * @param {number}   state.page    That page.
 * @param {number}   state.perPage How many rows a page holds.
 * @param {Object}   last          When it was last listed: `{ at, page, before, after }`, the last two the ids around it.
 * @return {number} The place of the one after it.
 */
export function placeLeft( { items, page, perPage }, last ) {
	if ( page !== last.page ) {
		return last.at;
	}
	const start = ( page - 1 ) * perPage;
	const after = items.findIndex( ( { id } ) => last.after.includes( id ) );
	if ( after >= 0 ) {
		return start + after;
	}

	return (
		start + items.filter( ( { id } ) => last.before.includes( id ) ).length
	);
}

/**
 * @param {Object}   state  The inbox's state.
 * @param {Function} turnTo Shows another page of the list.
 * @param {Function} open   Opens a submission.
 * @return {{at:number,total:number,listed:boolean,moving:boolean,failed:boolean,previous:Function|null,next:Function|null}|null} Where the open submission is and how to move on from it; null when it did not come from this list. `failed` says the page the next one is on could not be read.
 */
export function useNeighbours( state, turnTo, open ) {
	const { drawer, total, items, page, answers } = state;
	const last = useRef( { id: 0 } );
	// The place asked for on a page that is still being read, and the list it was counted in.
	const [ wanted, setWanted ] = useState( null );
	const [ failed, setFailed ] = useState( null );
	const found = placeOf( state, drawer.id );
	const listed = drawer.open && found >= 0;

	useEffect( () => {
		if ( listed ) {
			const ids = items.map( ( { id } ) => id );
			const index = ids.indexOf( drawer.id );
			last.current = {
				id: drawer.id,
				at: found,
				page,
				before: ids.slice( 0, index ),
				after: ids.slice( index + 1 ),
			};
		}
	}, [ listed, drawer.id, found, items, page ] );

	useEffect( () => {
		if ( ! wanted ) {
			return;
		}
		if ( ! drawer.open ) {
			setWanted( null );
			return;
		}
		// The list shown is still the one the place was counted in.
		if ( answers === wanted.answers || state.status === 'loading' ) {
			return;
		}
		if ( state.status === 'error' ) {
			setWanted( null );
			setFailed( { id: drawer.id, answers } );
			return;
		}
		// Rows that left the list meanwhile, being read, were before the one asked for.
		const at = wanted.onwards
			? Math.max( 0, wanted.at + total - wanted.total )
			: wanted.at;
		const row = rowAt( state, at );
		if ( at < total && row.page !== page ) {
			setWanted( { ...wanted, at, total, answers } );
			turnTo( row.page );
			return;
		}
		setWanted( null );
		if ( at < total && row.id ) {
			open( row.id );
		}
	}, [ wanted, state, drawer, page, answers, total, turnTo, open ] );

	if (
		! drawer.open ||
		( ! listed && ( last.current.id !== drawer.id || total === 0 ) )
	) {
		return null;
	}

	const at = listed ? found : placeLeft( state, last.current );
	const beside = neighboursOf( { at, listed }, total );
	const goTo = ( place, onwards ) => () => {
		const row = rowAt( state, place );
		setFailed( null );
		if ( row.id ) {
			open( row.id );
			return;
		}
		setWanted( { at: place, total, answers, onwards } );
		turnTo( row.page );
	};

	return {
		at,
		total,
		listed,
		moving: wanted !== null,
		failed: failed?.id === drawer.id && failed.answers === answers,
		previous: beside.previous < 0 ? null : goTo( beside.previous, false ),
		next: beside.next < 0 ? null : goTo( beside.next, true ),
	};
}
