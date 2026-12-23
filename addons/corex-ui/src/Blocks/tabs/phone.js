/**
 * Tabs an editor kept as tabs on a phone (spec 136 slice 11b, User Story 5 criterion 11; FR-046;
 * design D-5): below the breakpoint the tab list is a line inside a box, and the box scrolls.
 *
 * This keeps the box in step with its line. It marks each end that has more tabs (`has-more-left`,
 * `has-more-right`), and says where the chosen tab stands, so the style's fade leaves that tab whole.
 * It brings the chosen tab back into view when the box or the line changes size: the phone turned, a
 * font arriving late, or a closed dialog, answer or tab around them opened. A box that a person has
 * scrolled stays where they left it. A press between two labels
 * chooses the nearer one, since a short label is narrower than a finger. It leaves the focus alone: a
 * browser draws the ring on what a script focuses, and a press draws none.
 *
 * Every place is measured on the screen, so it holds in both reading directions.
 */

// Less than a pixel out of view is rounding, not another tab.
const ROUNDING = 1;

/**
 * @param {Object}        options
 * @param {Element}       options.box         What scrolls.
 * @param {Element}       options.line        The tab list inside it.
 * @param {() => Element} options.chosen      The chosen tab.
 * @param {() => boolean} options.onPhone     Whether the window is below the breakpoint.
 * @param {() => void}    options.reveal      Scrolls the box to the chosen tab.
 * @param {() => void}    options.revealAgain The same, unless a person has scrolled the box since.
 * @return {{draw: () => void}} A way to bring the box in step after a tab is chosen.
 */
export function phoneLine( {
	box,
	line,
	chosen,
	onPhone,
	reveal,
	revealAgain,
} ) {
	const tabs = Array.from( line.children );
	const place = ( element ) => element.getBoundingClientRect();

	function mark() {
		const view = place( box );
		const ends = [ tabs[ 0 ], tabs[ tabs.length - 1 ] ].map( place );
		const first = Math.min( ...ends.map( ( { left } ) => left ) );
		const last = Math.max( ...ends.map( ( { right } ) => right ) );
		const tab = place( chosen() );
		const phone = onPhone();

		box.classList.toggle(
			'has-more-left',
			phone && first < view.left - ROUNDING
		);
		box.classList.toggle(
			'has-more-right',
			phone && last > view.right + ROUNDING
		);
		box.style.setProperty(
			'--corex-tabs-chosen-left',
			`${ tab.left - view.left }px`
		);
		box.style.setProperty(
			'--corex-tabs-chosen-width',
			`${ tab.width }px`
		);
	}

	function draw() {
		if ( onPhone() ) {
			reveal();
		}
		mark();
	}

	function resized() {
		if ( onPhone() ) {
			revealAgain();
		}
		mark();
	}

	/**
	 * @param {MouseEvent} event A press on the line, or on a tab in it.
	 */
	function pressBetween( event ) {
		if ( event.target !== line || ! onPhone() ) {
			return;
		}
		const x = event.clientX;
		const away = tabs.map( ( tab ) => {
			const { left, right } = place( tab );

			return { before: left - x, after: x - right };
		} );
		const isBetween =
			away.some( ( { before } ) => before <= 0 ) &&
			away.some( ( { after } ) => after <= 0 );
		if ( isBetween ) {
			const distances = away.map( ( { before, after } ) =>
				Math.max( before, after, 0 )
			);
			tabs[ distances.indexOf( Math.min( ...distances ) ) ].click();
		}
	}

	box.addEventListener( 'scroll', mark, { passive: true } );
	line.addEventListener( 'click', pressBetween );
	if ( 'ResizeObserver' in window ) {
		const observer = new window.ResizeObserver( resized );
		observer.observe( box );
		observer.observe( line );
	}

	return { draw };
}
