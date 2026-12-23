/**
 * Whether the carousel advances by itself, where its current slide and its arrows stand, which controls it has and where it
 * fades, in the side panel (spec 149, FR-022 to FR-026). A control is shown only while it changes something.
 */
import {
	PanelBody,
	RangeControl,
	SelectControl,
	TextControl,
	ToggleControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { MAX_SECONDS, MIN_SECONDS, optionsOf, secondsOf } from './sizes';

/**
 * @param {Object}                    props
 * @param {Object}                    props.attributes    The carousel's.
 * @param {(changes: Object) => void} props.setAttributes Sets them.
 */
export function AdvanceControls( { attributes, setAttributes } ) {
	return (
		<>
			<ToggleControl
				__nextHasNoMarginBottom
				label={ __( 'Advance by itself', 'corex' ) }
				help={ __(
					'Goes to the next slide after a few seconds, with a Pause button. It never moves for a visitor who asked for less motion, or here in the editor.',
					'corex'
				) }
				checked={ attributes.autoplay === true }
				onChange={ ( value ) => setAttributes( { autoplay: value } ) }
			/>
			{ attributes.autoplay === true && (
				<RangeControl
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					label={ __( 'Seconds for each slide', 'corex' ) }
					help={ __(
						'Give a visitor time to read the longest slide.',
						'corex'
					) }
					value={ optionsOf( attributes ).seconds }
					min={ MIN_SECONDS }
					max={ MAX_SECONDS }
					onChange={ ( value ) =>
						setAttributes( { seconds: secondsOf( value ) } )
					}
				/>
			) }
		</>
	);
}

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
			<SelectControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				label={ __( 'Fade the edges', 'corex' ) }
				help={ __(
					'Only on a side where more slides are hidden, and on a phone at the end only. You see it on the page, not here.',
					'corex'
				) }
				value={ attributes.fade ?? 'none' }
				options={ [
					{ value: 'none', label: __( 'No fade', 'corex' ) },
					{ value: 'start', label: __( 'At the start', 'corex' ) },
					{ value: 'end', label: __( 'At the end', 'corex' ) },
					{ value: 'both', label: __( 'At both ends', 'corex' ) },
				] }
				onChange={ ( value ) => setAttributes( { fade: value } ) }
			/>
		</PanelBody>
	);
}
