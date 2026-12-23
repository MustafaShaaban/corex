/**
 * The records chosen for a Query Loop, as its `query` holds them (spec 149, FR-001, FR-003). No
 * WordPress here: what the panel, the canvas and the switch from another loop share.
 *
 * `Corex\Blocks\ChosenRecords\ChosenRecords` reads the same key with the same limit.
 */

/** The variation's name, and the `namespace` that marks a loop as one. */
export const VARIATION = 'corex/chosen-records';

/** The key of the loop's `query` that holds the chosen ids, in order. */
export const KEY = 'corexChosen';

/** Set by a pattern, it keeps the post type as the pattern has it. */
export const LOCK = 'corexLockPostType';

/** The most records one loop lists: the most a REST request answers. */
export const LIMIT = 100;

/**
 * Whether a Query Loop lists chosen records.
 *
 * @param {Object} attributes             The loop's attributes.
 * @param {string} [attributes.namespace] The variation it is.
 * @param {Object} [attributes.query]     Its query.
 * @return {boolean} Whether it is the variation, or holds a choice.
 */
export const listsChosen = ( { namespace, query } ) =>
	namespace === VARIATION || query?.[ KEY ] !== undefined;

/**
 * @param {Object} query A loop's query.
 * @return {number[]} The ids it holds, in order, as the page reads them: each once, the first hundred;
 *                    none when it holds no list.
 */
export const chosenIn = ( query ) =>
	Array.isArray( query?.[ KEY ] )
		? [ ...new Set( query[ KEY ] ) ].slice( 0, LIMIT )
		: [];

/**
 * The query of a loop that has just become one of chosen records: its post type stays, and what no
 * longer applies to it (terms, order, search, the page's own query) goes.
 *
 * @param {Object}   query The query it had.
 * @param {number[]} ids   What is already chosen.
 * @return {Object} The query it holds from now on.
 */
export const startChoosing = ( query, ids ) => ( {
	perPage: query?.perPage ?? null,
	postType: query?.postType ?? 'post',
	inherit: false,
	...( query?.[ LOCK ] ? { [ LOCK ]: true } : {} ),
	[ KEY ]: ids,
} );

/**
 * The query WordPress's Post Template asks the REST API with, in the canvas.
 *
 * WordPress shows no more than `perPage` of the answer, so it asks for the most there can be. An
 * empty list never reaches the address, and the answer would be the latest records: 0, the id of no
 * record, says that nothing is chosen.
 *
 * @param {Object} query The loop's query.
 * @return {Object} The query for the canvas.
 */
export function canvasQuery( query ) {
	const ids = chosenIn( query );

	return {
		perPage: LIMIT,
		postType: query.postType,
		order: 'desc',
		orderBy: 'date',
		inherit: false,
		[ KEY ]: ids.length ? ids : [ 0 ],
	};
}

/**
 * @param {number[]} ids  The chosen ids.
 * @param {number}   id   The one to move.
 * @param {number}   step -1 for up, 1 for down.
 * @return {number[]} The ids in their new order.
 */
export function moved( ids, id, step ) {
	const from = ids.indexOf( id );
	const to = from + step;
	if ( from < 0 || to < 0 || to >= ids.length ) {
		return ids;
	}
	const next = [ ...ids ];
	next.splice( to, 0, ...next.splice( from, 1 ) );

	return next;
}
