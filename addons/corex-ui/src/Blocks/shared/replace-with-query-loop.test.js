/**
 * Jest: what a retired list block becomes (spec 149, FR-007): a Query Loop of the same post type and
 * count, whose cards carry the classes the block's own stylesheet draws. That it looks the same on the
 * page is measured in `tests/e2e/chosen-records.spec.js`.
 *
 * The same file is copied into the portfolio kit; `tests/block-editor-records.test.js` holds the copy to
 * this one.
 */
import { ReplaceWithQueryLoop, queryLoop } from './replace-with-query-loop';

const mockReplace = jest.fn();

jest.mock(
	'@wordpress/blocks',
	() => ( {
		createBlock: ( name, attributes, innerBlocks = [] ) => ( {
			name,
			attributes,
			innerBlocks,
		} ),
	} ),
	{ virtual: true }
);
jest.mock(
	'@wordpress/block-editor',
	() => ( { BlockControls: 'controls', store: 'editor' } ),
	{ virtual: true }
);
jest.mock( '@wordpress/components', () => ( { ToolbarButton: 'button' } ), {
	virtual: true,
} );
jest.mock(
	'@wordpress/data',
	() => ( { useDispatch: () => ( { replaceBlock: mockReplace } ) } ),
	{ virtual: true }
);
jest.mock( '@wordpress/i18n', () => ( { __: ( s ) => s } ), { virtual: true } );

const POSTS = {
	name: 'corex-posts',
	postType: 'post',
	count: 3,
	most: 12,
	empty: 'No posts yet.',
};

test( 'FR-007: lists the same post type and count, newest first, with sticky records in their place', () => {
	const loop = queryLoop( POSTS, { count: 5 } );

	expect( loop.name ).toBe( 'core/query' );
	expect( loop.attributes.query ).toMatchObject( {
		postType: 'post',
		perPage: 5,
		order: 'desc',
		orderBy: 'date',
		sticky: 'ignore',
		inherit: false,
	} );
} );

test.each( [
	[ undefined, 3 ],
	[ 0, 1 ],
	[ 99, 12 ],
] )(
	'FR-007: a count of %s lists what the block listed, %s',
	( count, listed ) => {
		expect( queryLoop( POSTS, { count } ).attributes.query.perPage ).toBe(
			listed
		);
	}
);

test( 'FR-007: a card is an article with a linked third-level title, under the block’s classes', () => {
	const [ template, none ] = queryLoop( POSTS, {} ).innerBlocks;
	const [ card ] = template.innerBlocks;

	expect( template.name ).toBe( 'core/post-template' );
	expect( card.attributes ).toEqual( {
		tagName: 'article',
		className: 'corex-posts__item',
	} );
	expect( card.innerBlocks ).toEqual( [
		{
			name: 'core/post-title',
			attributes: {
				level: 3,
				isLink: true,
				className: 'corex-posts__title',
			},
			innerBlocks: [],
		},
	] );
	expect( none.name ).toBe( 'core/query-no-results' );
	expect( none.innerBlocks[ 0 ].attributes ).toEqual( {
		className: 'corex-posts__empty',
		content: 'No posts yet.',
	} );
} );

test( 'FR-007: a block with thumbnails keeps them, at the size it printed', () => {
	const [ template ] = queryLoop(
		{ ...POSTS, name: 'corex-projects', thumbnail: 'medium' },
		{}
	).innerBlocks;

	expect( template.innerBlocks[ 0 ].innerBlocks[ 0 ] ).toMatchObject( {
		name: 'core/post-featured-image',
		attributes: {
			sizeSlug: 'medium',
			className: 'corex-projects__thumb',
		},
	} );
} );

test( 'FR-007: what the editor set on the block stays: its place on the loop, its look on the list', () => {
	const { attributes, innerBlocks } = queryLoop( POSTS, {
		className: 'mine',
		align: 'wide',
		anchor: 'news',
		backgroundColor: 'dark',
		textColor: 'surface',
		style: { spacing: { padding: { top: '1rem' } } },
	} );

	expect( attributes ).toMatchObject( {
		className: 'corex-posts mine',
		align: 'wide',
		anchor: 'news',
	} );
	expect( innerBlocks[ 0 ].attributes ).toEqual( {
		backgroundColor: 'dark',
		textColor: 'surface',
		style: { spacing: { padding: { top: '1rem' } } },
	} );
	expect( queryLoop( POSTS, {} ).attributes ).not.toHaveProperty( 'align' );
} );

test( 'FR-007: the button says what it does, and replaces the block only when pressed', () => {
	const button = ReplaceWithQueryLoop( {
		clientId: 'abc',
		list: POSTS,
		attributes: { count: 2 },
	} ).props.children;

	expect( button.props.children ).toBe( 'Replace with a Query Loop' );
	expect( mockReplace ).not.toHaveBeenCalled();

	button.props.onClick();
	expect( mockReplace ).toHaveBeenCalledWith(
		'abc',
		queryLoop( POSTS, { count: 2 } )
	);
} );
