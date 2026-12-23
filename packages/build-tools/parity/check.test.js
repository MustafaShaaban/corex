/**
 * A `parity.json` that could not fail is itself a failure (spec 136, "The parity contract",
 * FR-012): an empty tree, no root that carries the prefix, or a `pageOnly` class
 * that is a class of the block, which could hide a whole subtree.
 */
const { fixtureProblems, isKnownNeed } = require( './check' );

const node = ( classes ) => ( { tag: 'div', classes } );

describe( 'FR-012: a fixture that proves something', () => {
	test( 'a well-formed fixture has no problem', () => {
		expect(
			fixtureProblems( 'corex/hero', {
				prefix: 'corex-hero',
				pageOnly: [ 'corex-trap' ],
				tree: [ node( [ 'corex-hero' ] ) ],
			} )
		).toEqual( [] );
	} );

	test( 'an empty or missing tree fails, naming the block', () => {
		expect(
			fixtureProblems( 'corex/hero', { prefix: 'corex-hero' } )
		).toEqual( [
			'corex/hero: parity.json has no tree, so the comparison proves nothing',
		] );
		expect(
			fixtureProblems( 'corex/hero', { prefix: 'corex-hero', tree: [] } )
		).toEqual( [
			'corex/hero: parity.json has no tree, so the comparison proves nothing',
		] );
	} );

	test( 'no root that carries the prefix fails, naming the block; a later root may carry it', () => {
		expect(
			fixtureProblems( 'corex/hero', {
				prefix: 'corex-heros',
				tree: [ node( [ 'corex-hero' ] ) ],
			} )
		).toEqual( [
			'corex/hero: no root of parity.json carries the prefix class corex-heros',
		] );
		expect(
			fixtureProblems( 'corex/hero', {
				prefix: 'corex-hero',
				tree: [ node( [ 'corex-hero__inner' ] ) ],
			} )
		).toEqual( [
			'corex/hero: no root of parity.json carries the prefix class corex-hero',
		] );
		// A dialog's button stands before the dialog.
		expect(
			fixtureProblems( 'corex/modal', {
				prefix: 'corex-modal',
				tree: [
					node( [ 'corex-modal__trigger' ] ),
					node( [ 'corex-modal' ] ),
				],
			} )
		).toEqual( [] );
	} );

	test( "a child block's first root carries a class of its parent's prefix, not the prefix itself", () => {
		const child = { parent: [ 'corex/accordion' ] };

		expect(
			fixtureProblems(
				'corex/accordion-item',
				{
					prefix: 'corex-accordion',
					tree: [ node( [ 'corex-accordion__item' ] ) ],
				},
				child
			)
		).toEqual( [] );
		expect(
			fixtureProblems(
				'corex/accordion-item',
				{
					prefix: 'corex-accordion',
					tree: [ node( [ 'corex-accordions__item' ] ) ],
				},
				child
			)
		).toEqual( [
			"corex/accordion-item: the first root of parity.json carries no class of the block corex-accordion (a child block prints its parent's prefix)",
		] );
	} );

	test( 'a pageOnly class that is a class of the block fails, naming the block', () => {
		expect(
			fixtureProblems( 'corex/hero', {
				prefix: 'corex-hero',
				pageOnly: [
					'corex-hero',
					'corex-hero__trap',
					'corex-hero--x',
					'trap',
				],
				tree: [ node( [ 'corex-hero' ] ) ],
			} )
		).toEqual( [
			'corex/hero: pageOnly may not name a class of the block: corex-hero, corex-hero__trap, corex-hero--x',
		] );
	} );
} );

describe( 'what a fixture may say the page needs', () => {
	test( 'a current post, a mega menu panel, or an active plug-in named by its file', () => {
		expect( isKnownNeed( 'post' ) ).toBe( true );
		expect( isKnownNeed( 'panel' ) ).toBe( true );
		expect(
			isKnownNeed( 'plugin:corex-newsletter/corex-newsletter.php' )
		).toBe( true );
	} );

	test( 'anything else, a plug-in with no file among it, is unknown', () => {
		expect( isKnownNeed( 'posts' ) ).toBe( false );
		expect( isKnownNeed( 'plugin:' ) ).toBe( false );
		expect( isKnownNeed( 'plugin:corex-newsletter' ) ).toBe( false );
	} );
} );

describe( 'FR-012: a block that holds blocks, drawn by the editor', () => {
	const fs = require( 'fs' );
	const os = require( 'os' );
	const path = require( 'path' );
	const { installStandIns } = require( './stand-ins' );
	const { editorParityProblem } = require( './check' );

	installStandIns( jest );

	// The probe's script lives outside the repository, so it names React by its full path.
	const REACT = JSON.stringify( require.resolve( 'react' ) );
	let folder;

	/**
	 * A block in a scratch folder: its block.json, its editor script and its parity.json.
	 *
	 * @param {Object} metadata The block.json.
	 * @param {string} edit     The body of its edit, given `h`, `props` and the block editor.
	 * @param {Object} fixture  The parity.json.
	 * @return {string} What editorParityProblem says of it.
	 */
	function probe( metadata, edit, fixture ) {
		fs.writeFileSync(
			path.join( folder, 'block.json' ),
			JSON.stringify( { editorScript: 'file:./index.js', ...metadata } )
		);
		fs.writeFileSync(
			path.join( folder, 'index.js' ),
			[
				`const { createElement: h } = require( ${ REACT } );`,
				"const editor = require( '@wordpress/block-editor' );",
				"require( '@wordpress/blocks' ).registerBlockType(",
				`	${ JSON.stringify( metadata.name ) },`,
				`	{ edit: ( props ) => { ${ edit } } }`,
				');',
			].join( '\n' )
		);
		fs.writeFileSync(
			path.join( folder, 'parity.json' ),
			JSON.stringify( fixture )
		);

		return editorParityProblem( folder );
	}

	beforeEach( () => {
		folder = fs.mkdtempSync( path.join( os.tmpdir(), 'corex-holder-' ) );
	} );

	afterEach( () => fs.rmSync( folder, { recursive: true, force: true } ) );

	test( 'spec 149: a fixture of `also` is compared too, with the child blocks it holds and what it does not say', () => {
		const metadata = {
			name: 'corex/probe-source',
			attributes: { note: { type: 'string' } },
		};
		const edit = [
			"const [ first ] = require( '@wordpress/data' ).useSelect( ( select ) => select( 'core/block-editor' ).getBlocks() );",
			"return h( first ? 'ul' : 'p', { className: 'corex-probe' }, h( 'i', { className: 'corex-probe__' + props.attributes.note } ) );",
		].join( ' ' );
		const tree = ( tag ) => [
			{
				tag,
				classes: [ 'corex-probe' ],
				children: [ { tag: 'i', classes: [ 'corex-probe__note' ] } ],
			},
		];
		const fixture = ( tag ) => ( {
			prefix: 'corex-probe',
			attributes: { note: 'note' },
			tree: tree( 'p' ),
			also: [
				{
					case: 'with a child',
					innerBlocks: [ { name: 'corex/probe-child' } ],
					tree: tree( tag ),
				},
			],
		} );

		expect( probe( metadata, edit, fixture( 'ul' ) ) ).toBe( '' );
		const problem = probe( metadata, edit, fixture( 'ol' ) );
		expect( problem ).toContain( 'corex/probe-source (with a child)' );
		expect( problem ).not.toContain( 'corex/probe-source:' );
	} );

	test( 'the element that holds the child blocks is compared, and the children are not drawn', () => {
		expect(
			probe(
				{ name: 'corex/probe-holder' },
				"return h( 'div', editor.useInnerBlocksProps( editor.useBlockProps( { className: 'corex-probe' } ) ) );",
				{
					prefix: 'corex-probe',
					innerBlocks: [
						{
							name: 'corex/probe-child',
							attributes: { question: 'Q' },
						},
					],
					tree: [ { tag: 'div', classes: [ 'corex-probe' ] } ],
				}
			)
		).toBe( '' );
	} );

	test( "a child block is drawn with the block context its fixture gives, and prints its parent's prefix", () => {
		const edit =
			"const level = props.context[ 'corex/probeLevel' ]; " +
			"return h( 'div', editor.useBlockProps( { className: 'corex-probe__item' } ), " +
			"h( level ? 'h' + level : 'span', { className: 'corex-probe__question' } ) );";
		const fixture = {
			prefix: 'corex-probe',
			context: { 'corex/probeLevel': 3 },
			tree: [
				{
					tag: 'div',
					classes: [ 'corex-probe__item' ],
					children: [
						{ tag: 'h3', classes: [ 'corex-probe__question' ] },
					],
				},
			],
		};

		expect(
			probe(
				{ name: 'corex/probe-child', parent: [ 'corex/probe-holder' ] },
				edit,
				fixture
			)
		).toBe( '' );
		// Without the parent named, a root must carry the prefix itself.
		expect( probe( { name: 'corex/probe-orphan' }, edit, fixture ) ).toBe(
			'corex/probe-orphan: no root of parity.json carries the prefix class corex-probe'
		);
	} );

	test( "an editor that draws the page side's child mark fails: the mark would hide what it holds", () => {
		const problem = probe(
			{ name: 'corex/probe-marked' },
			"return h( 'div', editor.useBlockProps( { className: 'corex-probe' } ), " +
				"h( 'div', { 'data-corex-parity-child': '' }, h( 'p', { className: 'corex-probe__text' } ) ) );",
			{
				prefix: 'corex-probe',
				tree: [ { tag: 'div', classes: [ 'corex-probe' ] } ],
			}
		);

		expect( problem ).toContain(
			'corex/probe-marked: its editor draws data-corex-parity-child, the mark only the page side of the test puts around a child block'
		);
	} );
} );
