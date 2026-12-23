/**
 * Where the carousel's current slide and its arrows stand, and which controls it has, in the side panel (spec 149,
 * FR-022 to FR-025). A control is shown only while it changes something.
 */
import {
	PanelBody,
	SelectControl,
	TextControl,
	ToggleControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { optionsOf } from './sizes';

/**
 * @param {Object}                    props
 * @param {Object}                    props.attributes    The carousel's.
 * @param {(changes: Object) => void} props.setAttributes Sets them.
 */
export function OptionsPanel( { attributes, setAttributes } ) {
	const { isCentred, hasArrows, hasSideArrows, hasDots, isLoop } =
		optionsOf( attributes );

	return (
		<PanelBody
			title={ __( 'Position and controls', 'corex' ) }
			initialOpen={ false }
		>
			<SelectControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				label={ __( 'Where the current slide stands', 'corex' ) }
				value={ isCentred ? 'center' : 'start' }
				options={ [
					{ value: 'start', label: __( 'At the start', 'corex' ) },
					{ value: 'center', label: __( 'In the middle', 'corex' ) },
				] }
				onChange={ ( value ) => setAttributes( { slideAlign: value } ) }
			/>
			<TextControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				type="number"
				min={ 1 }
				label={ __( 'Opening slide', 'corex' ) }
				help={ __(
					'The number of the slide the page opens on. The order of the slides stays.',
					'corex'
				) }
				value={ attributes.openingSlide ?? 1 }
				onChange={ ( value ) =>
					setAttributes( {
						openingSlide: Math.max( 1, parseInt( value, 10 ) || 1 ),
					} )
				}
			/>
			<ToggleControl
				__nextHasNoMarginBottom
				label={ __( 'Show the arrows', 'corex' ) }
				help={ __(
					'A touch screen shows none: people swipe there.',
					'corex'
				) }
				checked={ hasArrows }
				onChange={ ( value ) => setAttributes( { arrows: value } ) }
			/>
			{ hasArrows && (
				<>
					<SelectControl
						__nextHasNoMarginBottom
						__next40pxDefaultSize
						label={ __( 'Where the arrows stand', 'corex' ) }
						value={ hasSideArrows ? 'sides' : 'below' }
						options={ [
							{
								value: 'below',
								label: __( 'Under the slides', 'corex' ),
							},
							{
								value: 'sides',
								label: __( 'At the sides', 'corex' ),
							},
						] }
						onChange={ ( value ) =>
							setAttributes( { arrowsAt: value } )
						}
					/>
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Loop', 'corex' ) }
						help={ __(
							'At the last slide, the next arrow goes back to the first.',
							'corex'
						) }
						checked={ isLoop }
						onChange={ ( value ) =>
							setAttributes( { loop: value } )
						}
					/>
				</>
			) }
			<ToggleControl
				__nextHasNoMarginBottom
				label={ __( 'Show the dots', 'corex' ) }
				checked={ hasDots }
				onChange={ ( value ) => setAttributes( { dots: value } ) }
			/>
		</PanelBody>
	);
}
