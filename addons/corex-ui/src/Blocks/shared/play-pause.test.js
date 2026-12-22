/**
 * Jest: the kit's Pause and Play button (spec 136, FR-035, designs D-1 and D-3): one button whose words,
 * mark and name change, so the focus stays on it.
 */
import { playPauseButton } from './play-pause';

const NAMES = { pause: 'Pause the tabs', play: 'Play the tabs' };

function made( playing, onPress = jest.fn() ) {
	const button = playPauseButton( { names: NAMES, onPress } );
	button.show( playing );
	document.body.replaceChildren( button.element );

	return button;
}

const markOf = ( { element } ) => element.querySelector( 'svg' );

test( 'while it plays: the word Pause, the pause mark, and the name it was given', () => {
	const button = made( true );

	expect( button.element.type ).toBe( 'button' );
	expect( button.element.textContent ).toBe( 'Pause' );
	expect( button.element.getAttribute( 'aria-label' ) ).toBe(
		'Pause the tabs'
	);
	expect( markOf( button ).getAttribute( 'aria-hidden' ) ).toBe( 'true' );
	expect(
		markOf( button ).classList.contains( 'corex-play-pause__icon--play' )
	).toBe( false );
} );

test( 'while it stands still: the word Play, the play mark, and its name', () => {
	const button = made( false );

	expect( button.element.textContent ).toBe( 'Play' );
	expect( button.element.getAttribute( 'aria-label' ) ).toBe(
		'Play the tabs'
	);
	expect(
		markOf( button ).classList.contains( 'corex-play-pause__icon--play' )
	).toBe( true );
} );

test( 'it is one button whose words change: the focus stays on it', () => {
	const button = made( true );
	button.element.focus();
	button.show( false );

	expect( document.activeElement ).toBe( button.element );
	expect( button.element.querySelectorAll( 'svg' ) ).toHaveLength( 1 );
	expect( button.element.textContent ).toBe( 'Play' );
} );

test( 'a press is told, and changes nothing by itself', () => {
	const onPress = jest.fn();
	const button = made( true, onPress );
	button.element.click();

	expect( onPress ).toHaveBeenCalledTimes( 1 );
	expect( button.element.textContent ).toBe( 'Pause' );
} );

test( "it carries the kit's secondary button's classes and its own", () => {
	expect( made( true ).element.className ).toBe(
		'wp-element-button is-style-corex-secondary corex-play-pause'
	);
} );
