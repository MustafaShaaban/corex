/**
 * Jest: a text saved in an attribute, before its block held blocks, becomes blocks that say and do what the
 * page did (spec 136, FR-039). The page printed it through `wp_kses_post`; a block saves what it is given.
 */
import { oldTextToBlocks } from './old-text';

jest.mock(
	'@wordpress/blocks',
	() => ( {
		createBlock: ( name, attributes ) => ( { name, attributes } ),
		rawHandler: ( { HTML } ) => [ { name: 'raw', HTML } ],
	} ),
	{ virtual: true }
);

const paragraph = ( content ) => [
	{ name: 'core/paragraph', attributes: { content } },
];

describe( 'FR-039: an old text becomes blocks', () => {
	it( 'is one paragraph when it is words and inline elements', () => {
		expect(
			oldTextToBlocks(
				' Read <strong>this</strong> <a href="/x">page</a>. '
			)
		).toEqual(
			paragraph( 'Read <strong>this</strong> <a href="/x">page</a>.' )
		);
	} );

	it( 'keeps a line break of the old field the space it printed as, and one a person wrote', () => {
		expect(
			oldTextToBlocks( 'First\nsecond\r\n\t<em>third\nword</em><br>last' )
		).toEqual( paragraph( 'First second <em>third word</em><br>last' ) );
		// A space that does not break is a character, not white space of the markup.
		expect( oldTextToBlocks( '10\u00a0am' ) ).toEqual(
			paragraph( '10&nbsp;am' )
		);
	} );

	it( 'is what WordPress makes of it when a paragraph cannot hold it, however deep that is', () => {
		[
			'Before:<ul><li>Read</li></ul>',
			'<a href="/x"><div>A card</div></a>',
		].forEach( ( html ) =>
			expect( oldTextToBlocks( html ) ).toEqual( [
				{ name: 'raw', HTML: html },
			] )
		);
	} );

	it.each( [
		[ 'a script', 'Hi<script>alert(1)</script>', 'Hi' ],
		[
			'a handler',
			'<img src="/a.png" onerror="alert(1)">',
			'<img src="/a.png">',
		],
		[
			'a script for an address',
			'<a href="javascript:alert(1)">x</a>',
			'<a>x</a>',
		],
		[
			'one written to be missed',
			'<a href=" jAva&#10;script:alert(1)">x</a>',
			'<a>x</a>',
		],
		[
			'a page for an address',
			'<a href="data:text/html,x">x</a>',
			'<a>x</a>',
		],
		[ 'a frame', 'Hi<iframe srcdoc="x"></iframe>', 'Hi' ],
	] )(
		'brings nothing alive that the page left out: %s',
		( _, html, kept ) => {
			expect( oldTextToBlocks( html ) ).toEqual( paragraph( kept ) );
		}
	);

	it( 'does so in a text of blocks too, and keeps its good addresses', () => {
		expect(
			oldTextToBlocks(
				'<p onclick="alert(1)"><a href="mailto:a@example.test">Write</a></p>'
			)
		).toEqual( [
			{
				name: 'raw',
				HTML: '<p><a href="mailto:a@example.test">Write</a></p>',
			},
		] );
	} );
} );
