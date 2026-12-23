/**
 * A retired list block's way out (spec 149, FR-007; DECISIONS #722): "Replace with a Query Loop" writes
 * WordPress's own Query Loop of the same post type and count, whose cards carry the classes the block
 * printed, so the block's stylesheet draws them as before. It runs only when an editor presses it.
 *
 * The portfolio kit builds on its own and holds a copy of this file
 * (`addons/corex-kit-portfolio/src/Blocks/shared/replace-with-query-loop.js`);
 * `tests/block-editor-records.test.js` fails when the copy differs from this one.
 */
import {
	BlockControls,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { createBlock } from '@wordpress/blocks';
import { ToolbarButton } from '@wordpress/components';
import { useDispatch } from '@wordpress/data';
import { __ } from '@wordpress/i18n';

/** What an editor sets on a block that belongs to its place in the page, and what to its look. */
const PLACE = [ 'align', 'anchor' ];
const LOOK = [ 'backgroundColor', 'textColor', 'style' ];

const only = ( names, attributes ) =>
	Object.fromEntries(
		names
			.filter( ( name ) => attributes[ name ] !== undefined )
			.map( ( name ) => [ name, attributes[ name ] ] )
	);

/**
 * @param {Object} list             The retired block.
 * @param {string} list.name        The class of its root, which its other classes start with.
 * @param {string} list.postType    What it lists.
 * @param {number} list.count       How many it lists when none is set.
 * @param {number} list.most        The most it lists.
 * @param {string} list.empty       What it says when there is nothing to list.
 * @param {string} [list.thumbnail] The size of its thumbnails; without it, it has none.
 * @param {Object} attributes       What is saved on the block.
 * @return {Object} The Query Loop that lists the same.
 */
export function queryLoop( list, attributes ) {
	const { name, postType, count, most, empty, thumbnail } = list;
	const card = [
		createBlock( 'core/post-title', {
			level: 3,
			isLink: true,
			className: `${ name }__title`,
		} ),
	];
	if ( thumbnail ) {
		card.unshift(
			createBlock( 'core/post-featured-image', {
				sizeSlug: thumbnail,
				className: `${ name }__thumb`,
			} )
		);
	}

	return createBlock(
		'core/query',
		{
			...only( PLACE, attributes ),
			className: [ name, attributes.className ]
				.filter( Boolean )
				.join( ' ' ),
			query: {
				perPage: Math.min(
					Math.max( attributes.count ?? count, 1 ),
					most
				),
				pages: 0,
				offset: 0,
				postType,
				order: 'desc',
				orderBy: 'date',
				author: '',
				search: '',
				exclude: [],
				sticky: 'ignore',
				inherit: false,
			},
		},
		[
			createBlock( 'core/post-template', only( LOOK, attributes ), [
				createBlock(
					'core/group',
					{ tagName: 'article', className: `${ name }__item` },
					card
				),
			] ),
			createBlock( 'core/query-no-results', {}, [
				createBlock( 'core/paragraph', {
					className: `${ name }__empty`,
					content: empty,
				} ),
			] ),
		]
	);
}

/**
 * The block's transform to a Query Loop, for WordPress's own "Transform to" menu.
 *
 * @param {Object} list The retired block, as `queryLoop` takes it.
 * @return {Object} The `transforms` of the block type.
 */
export const toQueryLoop = ( list ) => ( {
	to: [
		{
			type: 'block',
			blocks: [ 'core/query' ],
			transform: ( attributes ) => queryLoop( list, attributes ),
		},
	],
} );

/**
 * The button in the block's toolbar.
 *
 * @param {Object} props
 * @param {string} props.clientId   The block.
 * @param {Object} props.list       The retired block, as `queryLoop` takes it.
 * @param {Object} props.attributes What is saved on it.
 * @return {Element} The toolbar button.
 */
export function ReplaceWithQueryLoop( { clientId, list, attributes } ) {
	const { replaceBlock } = useDispatch( blockEditorStore );

	return (
		<BlockControls group="other">
			<ToolbarButton
				onClick={ () =>
					replaceBlock( clientId, queryLoop( list, attributes ) )
				}
			>
				{ __( 'Replace with a Query Loop', 'corex' ) }
			</ToolbarButton>
		</BlockControls>
	);
}
