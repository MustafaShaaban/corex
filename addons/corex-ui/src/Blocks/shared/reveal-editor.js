/**
 * The "Reveal" setting in the block editor (spec 149 slice 6; FR-050 to FR-052a, FR-054): one closed panel in the side panel
 * of WordPress's Group, Cover and the other blocks `RevealBlocks.php` lists, which the page goes by too.
 *
 * The setting is an attribute, `corexReveal`, that is kept in the block's comment and never in its HTML. The canvas shows every
 * block in its place: nothing of the movement is loaded there.
 */
import {
	InspectorControls,
	store as blockEditorStore,
	useBlockEditingMode,
} from '@wordpress/block-editor';
import { PanelBody, SelectControl, ToggleControl } from '@wordpress/components';
import { createHigherOrderComponent } from '@wordpress/compose';
import { useSelect } from '@wordpress/data';
// eslint-disable-next-line import/no-extraneous-dependencies -- WordPress serves it; never bundled.
import { addFilter } from '@wordpress/hooks';
import { __ } from '@wordpress/i18n';

const { all, closed, withoutTurns, pictures, withPicture } =
	window.corexRevealBlocks;

/**
 * Gives a block the attribute. WordPress asks for each older form of a block too, so one of those keeps its setting as it is
 * brought up to date.
 *
 * @param {Object} settings The block's settings.
 * @param {string} name     The block.
 * @return {Object} The settings.
 */
const withAttribute = ( settings, name ) =>
	all.includes( name )
		? {
				...settings,
				attributes: {
					...settings.attributes,
					corexReveal: { type: 'object' },
				},
			}
		: settings;

function RevealPanel( { name, clientId, attributes, setAttributes } ) {
	const { effect = '', inner, open } = attributes.corexReveal ?? {};
	const editingMode = useBlockEditingMode();
	const { isClosed, holdsBlocks } = useSelect(
		( select ) => {
			const { getBlockCount, getBlockParentsByBlockName } =
				select( blockEditorStore );

			return {
				isClosed:
					getBlockParentsByBlockName( clientId, closed ).length > 0,
				holdsBlocks: getBlockCount( clientId ) > 0,
			};
		},
		[ clientId ]
	);
	if ( isClosed || editingMode !== 'default' ) {
		return null;
	}

	// Only what is on is kept, and nothing at all with no movement.
	const set = ( changes ) => {
		const next = { effect, inner, open, ...changes };
		setAttributes( {
			corexReveal: next.effect
				? Object.fromEntries(
						Object.entries( next ).filter(
							( [ , value ] ) => value
						)
					)
				: undefined,
		} );
	};

	return (
		<InspectorControls>
			<PanelBody title={ __( 'Reveal', 'corex' ) } initialOpen={ false }>
				<SelectControl
					__next40pxDefaultSize
					__nextHasNoMarginBottom
					label={ __( 'Movement', 'corex' ) }
					help={ __(
						'The block moves in once, when a visitor scrolls to it. The editor always shows it in its place.',
						'corex'
					) }
					value={ effect }
					options={ [
						{ label: __( 'None', 'corex' ), value: '' },
						{ label: __( 'Fade', 'corex' ), value: 'fade' },
						{
							label: __( 'Fade and rise', 'corex' ),
							value: 'rise',
						},
					] }
					onChange={ ( value ) => set( { effect: value } ) }
				/>
				{ effect && holdsBlocks && ! withoutTurns.includes( name ) && (
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __(
							'Inner blocks one after another',
							'corex'
						) }
						help={ __(
							'The blocks inside move in, each a moment after the one before it. In a Query Loop its cards do.',
							'corex'
						) }
						checked={ !! inner }
						onChange={ ( isOn ) => set( { inner: isOn } ) }
					/>
				) }
				{ effect && ! pictures.includes( name ) && (
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Also when the page opens', 'corex' ) }
						help={
							withPicture.includes( name )
								? __(
										'A block already on screen when the page opens moves in too. A picture behind or beside its words stays still.',
										'corex'
									)
								: __(
										'A block already on screen when the page opens moves in too.',
										'corex'
									)
						}
						checked={ !! open }
						onChange={ ( isOn ) => set( { open: isOn } ) }
					/>
				) }
			</PanelBody>
		</InspectorControls>
	);
}

const withPanel = createHigherOrderComponent(
	( BlockEdit ) => ( props ) => (
		<>
			<BlockEdit { ...props } />
			{ props.isSelected && all.includes( props.name ) && (
				<RevealPanel { ...props } />
			) }
		</>
	),
	'withReveal'
);

addFilter( 'blocks.registerBlockType', 'corex/reveal', withAttribute );
addFilter( 'editor.BlockEdit', 'corex/reveal', withPanel );
