/**
 * What a carousel takes its slides from (spec 149, FR-010; DECISIONS #723): its slides, one Query Loop,
 * each record a slide, or one Gallery, each image a slide. `CarouselSources.php` holds the page's side.
 */
import { createBlock } from '@wordpress/blocks';
// eslint-disable-next-line import/no-extraneous-dependencies -- WordPress serves it; never bundled.
import { addFilter } from '@wordpress/hooks';
import { __ } from '@wordpress/i18n';

export const SLIDE = 'corex/slide';
export const LOOP = 'core/query';
export const GALLERY = 'core/gallery';

const SOURCES = [ SLIDE, LOOP, GALLERY ];

/**
 * @param {Array<{name: string}>|undefined} blocks What the carousel holds.
 * @return {string|null} The block it takes its slides from, the first it could: the page reads the same.
 */
export function sourceOf( blocks ) {
	return (
		( blocks ?? [] ).find( ( { name } ) => SOURCES.includes( name ) )
			?.name ?? null
	);
}

/**
 * @param {Array<{name: string}>|undefined} blocks What the carousel holds.
 * @return {boolean} Whether it holds something the page leaves out: a second source.
 */
export function holdsMore( blocks ) {
	const [ first, ...others ] = ( blocks ?? [] ).filter( ( { name } ) =>
		SOURCES.includes( name )
	);

	return others.some(
		( { name } ) => first.name !== SLIDE || name !== SLIDE
	);
}

/**
 * What may be put into the carousel. A loop may take a loop's place, which is how WordPress changes its
 * design; nothing of WordPress replaces a gallery by a gallery.
 *
 * @param {string|null} source What the carousel takes its slides from.
 * @return {Array<string>} Block names.
 */
export function allowedBeside( source ) {
	if ( source === null ) {
		return SOURCES;
	}

	return source === GALLERY ? [] : [ source ];
}

/**
 * Keeps a slide out of a carousel that takes its slides from a loop or a gallery. A slide names the carousel
 * as its parent, and WordPress lets a block into its parent whatever the parent allows; its own blocks use
 * this filter for the same purpose. Without it a slide could be added there, and the page would leave it out.
 */
export function refuseSlidesBesideSource() {
	addFilter(
		'blockEditor.__unstableCanInsertBlockType',
		'corex/carousel-source',
		( canInsert, { name }, rootClientId, { getBlock } ) => {
			if ( ! canInsert || name !== SLIDE ) {
				return canInsert;
			}

			return [ null, SLIDE ].includes(
				sourceOf( getBlock( rootClientId )?.innerBlocks )
			);
		}
	);
}

/** What an editor is offered while the carousel holds nothing, and what each choice puts into it. */
export const CHOICES = [
	{
		source: SLIDE,
		label: __( 'My own slides', 'corex' ),
		// The fewest the arrows can move between.
		create: () => [ createBlock( SLIDE ), createBlock( SLIDE ) ],
	},
	{
		source: LOOP,
		label: __( 'Posts from the site', 'corex' ),
		create: () => [
			createBlock(
				LOOP,
				{
					query: {
						perPage: 8,
						pages: 0,
						offset: 0,
						postType: 'post',
						order: 'desc',
						orderBy: 'date',
						author: '',
						search: '',
						exclude: [],
						sticky: '',
						inherit: false,
					},
				},
				[
					createBlock( 'core/post-template', {}, [
						createBlock( 'core/post-featured-image', {
							isLink: true,
						} ),
						createBlock( 'core/post-title', {
							isLink: true,
							level: 3,
						} ),
					] ),
					createBlock( 'core/query-no-results', {}, [
						createBlock( 'core/paragraph', {
							content: __( 'Nothing to show yet.', 'corex' ),
						} ),
					] ),
				]
			),
		],
	},
	{
		source: GALLERY,
		label: __( 'Pictures', 'corex' ),
		create: () => [ createBlock( GALLERY ) ],
	},
];
