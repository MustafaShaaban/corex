/**
 * The kit's Pause and Play button (spec 136, designs D-1 and D-3): what a visitor stops with, on every
 * block that moves by itself. It is added by the block's view script, so with scripts off there is none.
 *
 * It is one button whose words change, so the focus stays on it when Pause becomes Play. The block says
 * what it is called to a screen reader, starting with the word a person sees ("Pause the tabs"), where
 * it stands, and what a press does; the look is `_play-pause.scss`.
 */
import { __ } from '@wordpress/i18n';
import { strokeIcon } from './stroke-icon';

const ICON = 'corex-play-pause__icon';
const PAUSE_MARK = 'M9 6v12M15 6v12';
const PLAY_MARK = 'M8 5.5v13l10.5-6.5L8 5.5Z';

/**
 * @param {Object}                        options
 * @param {{pause: string, play: string}} options.names   Its accessible names, translated: while the block
 *                                                        moves, and while it stands still.
 * @param {() => void}                    options.onPress Called when it is pressed. The button changes
 *                                                        nothing itself.
 * @return {{element: HTMLButtonElement, show: (playing: boolean) => void}} The button, and a way to say
 *         whether the block moves (Pause) or stands still (Play). Say it once before it is drawn.
 */
export function playPauseButton( { names, onPress } ) {
	const element = document.createElement( 'button' );
	element.type = 'button';
	element.className =
		'wp-element-button is-style-corex-secondary corex-play-pause';
	element.addEventListener( 'click', onPress );

	return {
		element,
		show( playing ) {
			element.setAttribute(
				'aria-label',
				playing ? names.pause : names.play
			);
			element.replaceChildren(
				playing
					? strokeIcon( ICON, PAUSE_MARK )
					: strokeIcon( `${ ICON } ${ ICON }--play`, PLAY_MARK ),
				playing ? __( 'Pause', 'corex' ) : __( 'Play', 'corex' )
			);
		},
	};
}
