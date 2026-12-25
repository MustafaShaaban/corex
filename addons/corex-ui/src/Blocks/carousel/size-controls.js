/**
 * The carousel's sizes in the side panel (spec 149, FR-020 to FR-021a): how many slides are in view, or how wide each is,
 * and what a tablet and a phone show. A control is shown only while it changes something.
 */
import { useSettings } from '@wordpress/block-editor';
/* eslint-disable @wordpress/no-unsafe-wp-apis -- WordPress has no other field for a length. */
import {
	PanelBody,
	RangeControl,
	SelectControl,
	ToggleControl,
	__experimentalUnitControl as UnitControl,
} from '@wordpress/components';
/* eslint-enable @wordpress/no-unsafe-wp-apis */
import { __, sprintf } from '@wordpress/i18n';
import { MAX_PER_VIEW, MIN_PER_VIEW, SLIDE_WIDTH, sizesOf } from './sizes';

const MAX_STACK = 12;
const UNITS = [ 'px', 'rem', 'em', 'vw' ].map( ( unit ) => ( {
	value: unit,
	label: unit,
} ) );
const isSpace = ( width ) => width?.startsWith( 'var:' ) ?? false;

/**
 * @param {Object}                  props
 * @param {string}                  props.label    What it counts.
 * @param {number}                  props.value    The slides in view.
 * @param {(count: number) => void} props.onChange Called with the new number.
 */
function CountControl( { label, value, onChange } ) {
	return (
		<RangeControl
			__nextHasNoMarginBottom
			__next40pxDefaultSize
			label={ label }
			value={ value }
			min={ MIN_PER_VIEW }
			max={ MAX_PER_VIEW }
			onChange={ onChange }
		/>
	);
}

/**
 * @param {Object}                    props
 * @param {string}                    props.slideWidth    The width saved.
 * @param {(changes: Object) => void} props.setAttributes Sets the carousel's attributes.
 */
function WidthControls( { slideWidth, setAttributes } ) {
	const [ spaces ] = useSettings( 'spacing.spacingSizes' );
	const setWidth = ( value ) =>
		setAttributes( { slideWidth: value || SLIDE_WIDTH } );

	return (
		<>
			<SelectControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				label={ __( 'Width of a slide', 'corex' ) }
				value={ isSpace( slideWidth ) ? slideWidth : '' }
				options={ [
					{ value: '', label: __( 'Your own width', 'corex' ) },
					...( spaces ?? [] ).map( ( { name, slug } ) => ( {
						value: `var:preset|spacing|${ slug }`,
						label: sprintf(
							/* translators: %s: the name of one of the theme's spacing sizes. */
							__( 'Spacing size %s', 'corex' ),
							name
						),
					} ) ),
				] }
				onChange={ setWidth }
			/>
			{ ! isSpace( slideWidth ) && (
				<UnitControl
					__next40pxDefaultSize
					label={ __( 'Your own width', 'corex' ) }
					help={ __(
						'As many slides as fit are shown. None is wider than the carousel.',
						'corex'
					) }
					value={ slideWidth }
					units={ UNITS }
					min={ 0 }
					onChange={ ( value ) =>
						setAttributes( { slideWidth: value ?? '' } )
					}
				/>
			) }
		</>
	);
}

/**
 * How big the slides are on a wide screen: among the carousel's first settings.
 *
 * @param {Object}                    props
 * @param {Object}                    props.attributes    The carousel's.
 * @param {(changes: Object) => void} props.setAttributes Sets them.
 */
export function SizeControls( { attributes, setAttributes } ) {
	const isWidth = attributes.sizeBy === 'width';

	return (
		<>
			<SelectControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				label={ __( 'Size the slides by', 'corex' ) }
				value={ isWidth ? 'width' : 'count' }
				options={ [
					{
						value: 'count',
						label: __( 'How many are in view', 'corex' ),
					},
					{ value: 'width', label: __( 'One width', 'corex' ) },
				] }
				onChange={ ( value ) => setAttributes( { sizeBy: value } ) }
			/>
			{ isWidth ? (
				<WidthControls
					slideWidth={ attributes.slideWidth }
					setAttributes={ setAttributes }
				/>
			) : (
				<CountControl
					label={ __( 'Slides per view', 'corex' ) }
					value={ attributes.perView }
					onChange={ ( value ) =>
						setAttributes( { perView: value } )
					}
				/>
			) }
		</>
	);
}

/**
 * What a tablet and a phone show, in a panel of its own.
 *
 * @param {Object}                    props
 * @param {Object}                    props.attributes    The carousel's.
 * @param {(changes: Object) => void} props.setAttributes Sets them.
 */
export function SmallScreensPanel( { attributes, setAttributes } ) {
	const { tablet, phone, width, stack } = sizesOf( attributes );
	const isFitted =
		attributes.fitScreen === true &&
		attributes.perViewTablet === undefined &&
		attributes.perViewPhone === undefined;

	return (
		<PanelBody
			title={ __( 'On a tablet and a phone', 'corex' ) }
			initialOpen={ false }
		>
			{ width === null && (
				<ToggleControl
					__nextHasNoMarginBottom
					label={ __( 'Fit the screen', 'corex' ) }
					help={ __(
						'Shows fewer slides on a tablet and a phone. A phone is narrower than 782 pixels and a tablet than 1200, unless the theme sets other widths. Turn it off to set the numbers yourself.',
						'corex'
					) }
					checked={ isFitted }
					onChange={ ( value ) =>
						setAttributes( {
							fitScreen: value,
							perViewTablet: value ? undefined : tablet,
							perViewPhone: value ? undefined : phone,
						} )
					}
				/>
			) }
			{ width === null && ! isFitted && (
				<CountControl
					label={ __( 'Slides per view on a tablet', 'corex' ) }
					value={ tablet }
					onChange={ ( value ) =>
						setAttributes( { perViewTablet: value } )
					}
				/>
			) }
			{ width === null && ! isFitted && stack === 0 && (
				<CountControl
					label={ __( 'Slides per view on a phone', 'corex' ) }
					value={ phone }
					onChange={ ( value ) =>
						setAttributes( { perViewPhone: value } )
					}
				/>
			) }
			<RangeControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				label={ __( 'Stack the first slides on a phone', 'corex' ) }
				help={ __(
					'A phone shows this many slides, one under another, and leaves out the rest. 0 keeps the row.',
					'corex'
				) }
				value={ stack }
				min={ 0 }
				max={ MAX_STACK }
				onChange={ ( value ) =>
					setAttributes( { stackPhone: value ?? 0 } )
				}
			/>
		</PanelBody>
	);
}
