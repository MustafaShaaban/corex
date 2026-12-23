/**
 * What the panel of a Query Loop of chosen records asks the site (spec 149, FR-002, FR-005): the
 * post types a loop can list, the records a search finds, and the name and state of each chosen one.
 */
import { store as coreStore } from '@wordpress/core-data';
import { useSelect } from '@wordpress/data';
import { useEffect, useRef } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { LIMIT } from './choice';

/** How many records a search offers. */
const OFFERED = 20;

/** The states of a record nobody but its editors sees; the trash is one of them. */
const NOT_PUBLISHED = [ 'draft', 'pending', 'private', 'future', 'trash' ];

const FIELDS = 'id,title,content.protected,excerpt.protected';
const NONE = [];

const hasPassword = ( record ) =>
	Boolean( record.content?.protected || record.excerpt?.protected );

/**
 * @param {Object} record A record, as REST gives it.
 * @return {string} Its title without markup, or WordPress's words for a record that has none.
 */
export const nameOf = ( record ) =>
	new window.DOMParser()
		.parseFromString( record.title?.rendered ?? '', 'text/html' )
		.body.textContent.trim() || __( '(no title)', 'corex' );

/**
 * @return {?Array<Object>} The post types a Query Loop can list, as WordPress's own control offers
 *                          them; null while they load.
 */
export function useListedTypes() {
	const types = useSelect(
		( select ) => select( coreStore ).getPostTypes( { per_page: -1 } ),
		[]
	);

	return (
		types?.filter(
			( { viewable, slug } ) => viewable && slug !== 'attachment'
		) ?? null
	);
}

/**
 * The published records whose title holds the words, or the latest ones with no words.
 *
 * @param {string}   postType The loop's post type.
 * @param {string}   words    What was typed.
 * @param {number[]} chosen   The ids already chosen, which are not offered again.
 * @return {{records: Array<Object>, loading: boolean}} What to offer.
 */
export function useOffered( postType, words, chosen ) {
	const { found, loading } = useSelect(
		( select ) => {
			const asked = [
				'postType',
				postType,
				{
					context: 'view',
					per_page: OFFERED,
					_fields: FIELDS,
					...( chosen.length ? { exclude: chosen } : {} ),
					...( words
						? {
								search: words,
								search_columns: [ 'post_title' ],
								orderby: 'relevance',
							}
						: {} ),
				},
			];
			const store = select( coreStore );

			return {
				found: store.getEntityRecords( ...asked ),
				loading: ! store.hasFinishedResolution(
					'getEntityRecords',
					asked
				),
			};
		},
		[ postType, words, chosen ]
	);

	return {
		records: ( found ?? NONE ).filter(
			( record ) => ! hasPassword( record )
		),
		loading,
	};
}

/**
 * The records of a type with these ids, in the given states.
 *
 * @param {string}    postType The post type.
 * @param {number[]}  ids      The ids; none asks nothing.
 * @param {?string[]} status   The states to look in; published ones when not given.
 * @return {{found: Array<Object>, loading: boolean}} Those that exist.
 */
function useRecords( postType, ids, status ) {
	// Sorted, so a new order of the same records asks nothing new.
	const include = [ ...ids ].sort( ( a, b ) => a - b ).join();
	const states = status?.join();

	return useSelect(
		( select ) => {
			if ( ! include ) {
				return { found: NONE, loading: false };
			}
			const asked = [
				'postType',
				postType,
				{
					context: 'view',
					per_page: LIMIT,
					_fields: FIELDS,
					include,
					...( states ? { status: states } : {} ),
				},
			];
			const store = select( coreStore );

			return {
				found: store.getEntityRecords( ...asked ) ?? NONE,
				loading: ! store.hasFinishedResolution(
					'getEntityRecords',
					asked
				),
			};
		},
		[ postType, include, states ]
	);
}

/**
 * Each chosen record in order, with its name and, when the page leaves it out, why.
 *
 * @param {string}   postType The loop's post type.
 * @param {number[]} ids      The chosen ids.
 * @return {Object} `records`, the list to show: `id`, `name` and `problem`, empty for a record the page
 *                  lists. And `remember( id, name )`, for a name known when its record is added.
 */
export function useChosen( postType, ids ) {
	const published = useRecords( postType, ids );
	const missing = published.loading
		? NONE
		: ids.filter(
				( id ) =>
					! published.found.some( ( record ) => record.id === id )
			);
	const others = useRecords( postType, missing, NOT_PUBLISHED );

	// A change of the list asks again; the names already read stay on screen meanwhile.
	const read = useRef( {} );
	const answered = Object.fromEntries( [
		...published.found.map( ( record ) => [
			record.id,
			{
				name: nameOf( record ),
				problem: hasPassword( record )
					? __( 'Not shown: it has a password.', 'corex' )
					: '',
			},
		] ),
		...others.found.map( ( record ) => [
			record.id,
			{
				name: nameOf( record ),
				problem: __( 'Not shown: it is not published.', 'corex' ),
			},
		] ),
	] );
	useEffect( () => {
		read.current = { ...read.current, ...answered };
	} );

	const loading = published.loading || others.loading;

	return {
		records: ids.map( ( id ) => ( {
			id,
			// translators: %d: the id of a record whose title is not known.
			name: sprintf( __( 'Record %d', 'corex' ), id ),
			problem: loading
				? __( 'Loading its title…', 'corex' )
				: __(
						'Not shown: it was deleted, or is of another type.',
						'corex'
					),
			...( loading ? read.current[ id ] : {} ),
			...answered[ id ],
		} ) ),
		remember: ( id, name ) => {
			read.current = { ...read.current, [ id ]: { name, problem: '' } };
		},
	};
}
