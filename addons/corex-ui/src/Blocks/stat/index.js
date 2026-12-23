/**
 * Corex Stat — DYNAMIC block edited INLINE on the canvas (spec 029). The value/label/
 * description are RichText regions: type into them directly, like a modern page builder.
 * The text lives in block attributes; the PHP StatRenderer renders them server-side
 * (save: () => null), so editor and front end share one source of truth. "Count up" (spec 149)
 * is in the side panel; the canvas shows the final value and never counts.
 */
import './style.scss';

import { registerBlockType } from '@wordpress/blocks';
import {
	useBlockProps,
	InspectorControls,
	RichText,
} from '@wordpress/block-editor';
import { PanelBody, ToggleControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import metadata from './block.json';

function Edit( { attributes, setAttributes } ) {
	const blockProps = useBlockProps( { className: 'corex-stat' } );
	const { value, label, description, countUp, countUpAlways } = attributes;
	const mark = countUpAlways ? 'always' : '';

	return (
		<div { ...blockProps }>
			<InspectorControls>
				<PanelBody title={ __( 'Stat', 'corex' ) }>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Count up', 'corex' ) }
						help={ __(
							'The value counts from zero when a visitor scrolls to it. Only a number counts, with a sign or a short unit if you like: 120+, 99.9%, or $2.5M. Anything else is shown as typed.',
							'corex'
						) }
						checked={ !! countUp }
						onChange={ ( isOn ) =>
							setAttributes( { countUp: isOn } )
						}
					/>
					{ countUp && (
						<ToggleControl
							__nextHasNoMarginBottom
							label={ __( 'Also when the page opens', 'corex' ) }
							help={ __(
								'A value already on screen when the page opens counts up too. A visitor may see the final value for a moment first.',
								'corex'
							) }
							checked={ !! countUpAlways }
							onChange={ ( isOn ) =>
								setAttributes( { countUpAlways: isOn } )
							}
						/>
					) }
				</PanelBody>
			</InspectorControls>
			<RichText
				tagName="span"
				className="corex-stat__value"
				value={ value }
				onChange={ ( v ) => setAttributes( { value: v } ) }
				placeholder={ __( 'Value (e.g. 98%)', 'corex' ) }
				data-corex-count-up={ countUp ? mark : undefined }
			/>
			<RichText
				tagName="span"
				className="corex-stat__label"
				value={ label }
				onChange={ ( v ) => setAttributes( { label: v } ) }
				placeholder={ __( 'Label', 'corex' ) }
			/>
			<RichText
				tagName="p"
				className="corex-stat__desc"
				value={ description }
				onChange={ ( v ) => setAttributes( { description: v } ) }
				placeholder={ __( 'Description (optional)', 'corex' ) }
			/>
		</div>
	);
}

registerBlockType( metadata.name, {
	edit: Edit,
	save: () => null,
} );
