/**
 * The carousel's arrows and dots in the editor (spec 136, FR-036; spec 149, FR-023, FR-025): the elements and the words
 * `CarouselControls.php` prints on the page, one dot per slide, so every slide is in reach. The Pause button is not here,
 * where nothing advances (FR-029a). The page's are moved by the
 * view script, which the editor does not load; here a press goes to a slide of the block's own.
 */
import { __, sprintf } from '@wordpress/i18n';
import { optionsOf, sizesOf } from './sizes';

/**
 * Keeps a press of the pointer from focusing the button, and so from selecting the carousel. On a phone the
 * toolbar WordPress then shows moves the canvas before the button is let go, and the click is lost. The
 * keyboard focuses the buttons as ever.
 *
 * @param {MouseEvent} event The press.
 */
const keepFocus = ( event ) => event.preventDefault();

/** The kit's chevrons, for a page read from left to right; the style sheet turns them the other way. */
const ICONS = { prev: 'm15 18-6-6 6-6', next: 'm9 18 6-6-6-6' };

/**
 * @param {Object}     props
 * @param {string}     props.way     `prev` or `next`.
 * @param {string}     props.label   What it is called.
 * @param {string}     props.mark    What it shows on a carousel saved before its options, `null` for the kit's icon.
 * @param {boolean}    props.isAtEnd Whether there is no slide that way.
 * @param {() => void} props.onGo    Called when it is pressed.
 */
function Arrow( { way, label, mark, isAtEnd, onGo } ) {
	return (
		<button
			type="button"
			className={ `corex-carousel__arrow corex-carousel__arrow--${ way }` }
			aria-label={ label }
			aria-disabled={ isAtEnd ? 'true' : undefined }
			onMouseDown={ keepFocus }
			onClick={ onGo }
		>
			{ mark ?? (
				<svg
					className="corex-carousel__arrow-icon"
					viewBox="0 0 24 24"
					aria-hidden="true"
					focusable="false"
				>
					<path
						d={ ICONS[ way ] }
						fill="none"
						stroke="currentColor"
						strokeWidth="1.75"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</svg>
			) }
		</button>
	);
}

function Dots( { count, current, onGo } ) {
	return (
		<div
			className="corex-carousel__dots"
			role="group"
			aria-label={ __( 'Choose slide', 'corex' ) }
		>
			{ Array.from( { length: count }, ( _, index ) => (
				<button
					key={ index }
					type="button"
					className="corex-carousel__dot"
					aria-label={ sprintf(
						/* translators: %d: slide number. */
						__( 'Go to slide %d', 'corex' ),
						index + 1
					) }
					aria-current={ index === current ? 'true' : undefined }
					onMouseDown={ keepFocus }
					onClick={ () => onGo( index ) }
				/>
			) ) }
		</div>
	);
}

/**
 * @param {Object}                  props
 * @param {Object}                  props.attributes The carousel's.
 * @param {number}                  props.count      How many slides there are.
 * @param {number}                  props.current    The index of the slide shown.
 * @param {(index: number) => void} props.onGo       Called with the index to go to, which may lie past either end.
 */
export function CarouselControls( { attributes, count, current, onGo } ) {
	const isNew = sizesOf( attributes ).areSet;
	const { hasArrows, hasSideArrows, hasDots, isLoop } =
		optionsOf( attributes );
	const stops = isNew && ! isLoop;
	const go = ( index ) => onGo( isLoop ? ( index + count ) % count : index );

	const dots = hasDots && (
		<Dots count={ count } current={ current } onGo={ onGo } />
	);
	const previous = hasArrows && (
		<Arrow
			way="prev"
			label={ __( 'Previous slide', 'corex' ) }
			mark={ isNew ? null : '‹' }
			isAtEnd={ stops && current === 0 }
			onGo={ () => go( current - 1 ) }
		/>
	);
	const next = hasArrows && (
		<Arrow
			way="next"
			label={ __( 'Next slide', 'corex' ) }
			mark={ isNew ? null : '›' }
			isAtEnd={ stops && current === count - 1 }
			onGo={ () => go( current + 1 ) }
		/>
	);
	if ( ! hasArrows && ! hasDots ) {
		return null;
	}

	return (
		<div className="corex-carousel__controls">
			{ isNew ? (
				<>
					{ hasSideArrows && dots ? (
						<div className="corex-carousel__line">{ dots }</div>
					) : (
						dots
					) }
					{ hasArrows && (
						<div className="corex-carousel__buttons">
							{ previous }
							{ next }
						</div>
					) }
				</>
			) : (
				<>
					{ previous }
					{ dots }
					{ next }
				</>
			) }
		</div>
	);
}
