/**
 * The carousel's arrows and dots in the editor (spec 136, FR-036): the elements and the words
 * `CarouselRenderer::controls()` prints on the page, one dot per slide. The page's are moved by the
 * view script, which the editor does not load; here a press goes to a slide of the block's own.
 */
import { __, sprintf } from '@wordpress/i18n';

/**
 * Keeps a press of the pointer from focusing the button, and so from selecting the carousel. On a phone the
 * toolbar WordPress then shows moves the canvas before the button is let go, and the click is lost. The
 * keyboard focuses the buttons as ever.
 *
 * @param {MouseEvent} event The press.
 */
const keepFocus = ( event ) => event.preventDefault();

/**
 * @param {Object}                  props
 * @param {number}                  props.count   How many slides there are.
 * @param {number}                  props.current The index of the slide shown.
 * @param {(index: number) => void} props.onGo    Called with the index to go to, which may lie past either end.
 */
export function CarouselControls( { count, current, onGo } ) {
	return (
		<div className="corex-carousel__controls">
			<button
				type="button"
				className="corex-carousel__arrow corex-carousel__arrow--prev"
				aria-label={ __( 'Previous slide', 'corex' ) }
				onMouseDown={ keepFocus }
				onClick={ () => onGo( current - 1 ) }
			>
				‹
			</button>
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
			<button
				type="button"
				className="corex-carousel__arrow corex-carousel__arrow--next"
				aria-label={ __( 'Next slide', 'corex' ) }
				onMouseDown={ keepFocus }
				onClick={ () => onGo( current + 1 ) }
			>
				›
			</button>
		</div>
	);
}
