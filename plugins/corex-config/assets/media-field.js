/**
 * The media field (spec 032), on the Settings screen and on a client's option page (no build step; the
 * address can be typed without it): "Select/Change image" opens the WordPress media frame and writes the
 * chosen address into the field and its preview; "Remove" clears it.
 */
( function () {
	function mediaContainer( el ) {
		return el ? el.closest( '.corex-media' ) : null;
	}

	function setPreview( input, url ) {
		const box = mediaContainer( input );
		if ( ! box ) {
			return;
		}
		const preview = box.querySelector( '.corex-media-preview' );
		if ( preview ) {
			preview.src = url || '';
		}
		showLogo( box, !! url );
	}

	/**
	 * What the logo's box shows with an image and without one: the image and its "Remove", or the
	 * empty frame's icon and "No logo set".
	 *
	 * @param {HTMLElement} box  the field's box
	 * @param {boolean}     held whether there is an image
	 */
	function showLogo( box, held ) {
		const show = {
			'.corex-media-preview': held,
			'.corex-media-remove': held,
			'.corex-media__icon': ! held,
			'.corex-media__placeholder': ! held,
		};
		const remove = box.querySelector( '.corex-media-remove' );
		// "Remove" goes with the image it removed: whoever pressed it is taken to the button beside.
		const pressed = remove && remove === remove.ownerDocument.activeElement;
		Object.keys( show ).forEach( function ( part ) {
			const node = box.querySelector( part );
			if ( node ) {
				node.hidden = ! show[ part ];
			}
		} );
		const select = box.querySelector( '.corex-media-select' );
		if ( pressed && ! held && select ) {
			select.focus();
		}
	}

	/**
	 * How each logo preview was drawn when the page arrived, so that Discard can put it back as it
	 * was, without reading an address out of the page to draw.
	 */
	const drawnPreviews = new Map();
	document.querySelectorAll( '.corex-media' ).forEach( function ( box ) {
		const preview = box.querySelector( '.corex-media-preview' );
		if ( preview ) {
			drawnPreviews.set( box, preview.cloneNode( false ) );
		}
	} );

	function restorePreview( input ) {
		const box = mediaContainer( input );
		const drawn = box && drawnPreviews.get( box );
		const preview = box && box.querySelector( '.corex-media-preview' );
		if ( ! drawn || ! preview ) {
			return;
		}
		const again = drawn.cloneNode( false );
		preview.replaceWith( again );
		showLogo( box, ! again.hidden );
	}

	/**
	 * A value set by this script is announced as a person's edit would be, to the Settings page's
	 * save bar among others.
	 *
	 * @param {HTMLElement} control the control whose value was set
	 */
	function changed( control ) {
		control.dispatchEvent( new Event( 'change', { bubbles: true } ) );
	}

	/**
	 * What was typed, where it is a web address, and nothing where it is anything else.
	 *
	 * @param {string} typed what a person wrote
	 * @return {string} the address, or an empty string
	 */
	function webAddress( typed ) {
		try {
			const address = new URL( typed.trim() );
			return [ 'http:', 'https:' ].includes( address.protocol )
				? address.href
				: '';
		} catch {
			return '';
		}
	}

	function initMedia() {
		document.addEventListener( 'click', function ( event ) {
			const selectBtn = event.target.closest( '.corex-media-select' );
			const removeBtn = event.target.closest( '.corex-media-remove' );

			if ( selectBtn && window.wp && window.wp.media ) {
				event.preventDefault();
				const input = document.getElementById(
					selectBtn.dataset.target
				);
				const frame = window.wp.media( {
					title: selectBtn.textContent,
					button: { text: selectBtn.textContent },
					multiple: false,
				} );
				frame.on( 'select', function () {
					const url = frame
						.state()
						.get( 'selection' )
						.first()
						.toJSON().url;
					if ( input ) {
						input.value = url;
						changed( input );
					}
					setPreview( input, url );
				} );
				frame.open();
			}

			if ( removeBtn ) {
				event.preventDefault();
				const target = document.getElementById(
					removeBtn.dataset.target
				);
				if ( target ) {
					target.value = '';
					changed( target );
				}
				setPreview( target, '' );
			}
		} );

		// An address written or cleared by hand: the frame shows that one, once it is whole.
		document.addEventListener( 'change', function ( event ) {
			if ( event.target.matches( '.corex-media__url' ) ) {
				setPreview( event.target, webAddress( event.target.value ) );
			}
		} );
	}

	initMedia();

	// The Settings page's Discard puts the drawn preview back.
	window.Corex = window.Corex || {};
	window.Corex.mediaField = { restorePreview };
} )();
