/**
 * "Chosen records": WordPress's Query Loop listing records an editor picks by hand, in the order they
 * set (spec 149, FR-001 to FR-005; DECISIONS #722).
 *
 * It is a variation of `core/query`, so the site's card patterns, "No results" and everything else of
 * the loop work as they do in any other. This adds what the loop lacks: the panel to choose with, and a
 * canvas that shows what the page will.
 */
import {
	InspectorControls,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { registerBlockVariation } from '@wordpress/blocks';
import { createHigherOrderComponent } from '@wordpress/compose';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect, useMemo, useRef } from '@wordpress/element';
// eslint-disable-next-line import/no-extraneous-dependencies -- WordPress serves it; never bundled.
import { addFilter } from '@wordpress/hooks';
import { __ } from '@wordpress/i18n';

import {
	KEY,
	VARIATION,
	canvasQuery,
	chosenIn,
	listsChosen,
	startChoosing,
} from './choice';
import { ChosenRecordsPanel } from './panel';

registerBlockVariation( 'core/query', {
	name: VARIATION,
	title: __( 'Chosen records', 'corex' ),
	description: __(
		'Lists the records you choose by hand, in the order you set.',
		'corex'
	),
	category: 'corex',
	icon: 'editor-ol',
	keywords: [
		__( 'list', 'corex' ),
		__( 'posts', 'corex' ),
		__( 'featured', 'corex' ),
	],
	// Only the mark: switching a loop to this one keeps its post type, and `useStart` writes the rest.
	attributes: { namespace: VARIATION },
	isActive: [ 'namespace' ],
	scope: [ 'inserter', 'transform' ],
	// None of WordPress's query controls applies to records chosen by hand.
	allowedControls: [],
	innerBlocks: [
		[
			'core/post-template',
			{},
			[ [ 'core/post-title', { isLink: true } ] ],
		],
		[
			'core/query-no-results',
			{},
			[
				[
					'core/paragraph',
					{ content: __( 'Nothing to show yet.', 'corex' ) },
				],
			],
		],
	],
} );

/**
 * The queries of the loops that have just left the canvas, by the place they stood in. "Change design"
 * replaces the loop by the pattern's and carries over the post type only, so the loop that takes the
 * place takes the choice from here.
 */
const left = new Map();

/**
 * Gives a loop that has just become one of chosen records the query of one.
 *
 * @param {string}                   clientId      The loop.
 * @param {Object}                   query         Its query.
 * @param {(changes:Object) => void} setAttributes Sets its attributes.
 */
function useStart( clientId, query, setAttributes ) {
	const place = useSelect(
		( select ) => {
			const { getBlockIndex, getBlockRootClientId, getSettings } =
				select( blockEditorStore );
			if ( getSettings().isPreviewMode ) {
				// The preview of a pattern holds a loop of its own, in no place of the page.
				return null;
			}

			return `${ getBlockRootClientId( clientId ) } ${ getBlockIndex(
				clientId
			) }`;
		},
		[ clientId ]
	);
	const { __unstableMarkNextChangeAsNotPersistent: withoutUndoStep } =
		useDispatch( blockEditorStore );
	const { getBlockAttributes } = useSelect( blockEditorStore );
	const last = useRef();

	useEffect( () => {
		// Drawn again before the query it was just given arrives, the loop still shows the one it had.
		const now = getBlockAttributes( clientId )?.query;
		if ( ! Array.isArray( now?.[ KEY ] ) ) {
			const before = left.get( place );
			withoutUndoStep();
			setAttributes( {
				query: startChoosing(
					query,
					before?.postType === query?.postType
						? chosenIn( before )
						: []
				),
			} );
		}
		last.current = { place, query };
	} );

	useEffect(
		() => () => {
			const loop = last.current;
			if ( loop.place !== null ) {
				left.set( loop.place, loop.query );
				setTimeout( () => left.delete( loop.place ), 0 );
			}
		},
		[]
	);
}

function ChosenLoop( { BlockEdit, ...props } ) {
	const {
		attributes: { query },
		clientId,
		setAttributes,
	} = props;
	useStart( clientId, query, setAttributes );

	return (
		<>
			<InspectorControls>
				<ChosenRecordsPanel
					query={ query }
					setQuery={ ( changes ) =>
						setAttributes( { query: { ...query, ...changes } } )
					}
				/>
			</InspectorControls>
			<BlockEdit { ...props } />
		</>
	);
}

// The Post Template of a loop of chosen records, which asks for them as `canvasQuery` says.
function ChosenTemplate( { BlockEdit, context, ...props } ) {
	const inCanvas = useMemo(
		() => ( { ...context, query: canvasQuery( context.query ) } ),
		[ context ]
	);

	return <BlockEdit { ...props } context={ inCanvas } />;
}

addFilter(
	'editor.BlockEdit',
	'corex/chosen-records',
	createHigherOrderComponent(
		( BlockEdit ) => ( props ) => {
			if (
				props.name === 'core/query' &&
				listsChosen( props.attributes )
			) {
				return <ChosenLoop BlockEdit={ BlockEdit } { ...props } />;
			}
			if (
				props.name === 'core/post-template' &&
				props.context?.query?.[ KEY ] !== undefined
			) {
				return <ChosenTemplate BlockEdit={ BlockEdit } { ...props } />;
			}

			return <BlockEdit { ...props } />;
		},
		'withChosenRecords'
	)
);
