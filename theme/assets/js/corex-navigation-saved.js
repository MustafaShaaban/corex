( function ( window, document ) {
	'use strict';

	let cleanups = [];

	function megas( root ) {
		return Array.prototype.slice.call(
			root.querySelectorAll( 'details.corex-mega' )
		);
	}

	function summaryOf( details ) {
		return details.querySelector( 'summary' );
	}

	function init( root ) {
		const all = megas( root );

		all.forEach( function ( details ) {
			function onToggle() {
				if ( details.open ) {
					all.forEach( function ( other ) {
						if ( other !== details ) {
							other.open = false;
						}
					} );
				}
			}

			function onKeydown( event ) {
				if ( event.key === 'Escape' && details.open ) {
					details.open = false;
					const summary = summaryOf( details );
					if ( summary ) {
						summary.focus();
					}
				}
			}

			details.addEventListener( 'toggle', onToggle );
			details.addEventListener( 'keydown', onKeydown );
			cleanups.push( function () {
				details.removeEventListener( 'toggle', onToggle );
				details.removeEventListener( 'keydown', onKeydown );
			} );
		} );

		function onOutside( event ) {
			all.forEach( function ( details ) {
				if ( details.open && ! details.contains( event.target ) ) {
					details.open = false;
				}
			} );
		}
		document.addEventListener( 'click', onOutside );
		cleanups.push( function () {
			document.removeEventListener( 'click', onOutside );
		} );

		initSearch( root );
	}

	function destroy() {
		cleanups.forEach( function ( cleanup ) {
			cleanup();
		} );
		cleanups = [];
	}

	function panelFor( toggle, root ) {
		const id = toggle.getAttribute( 'aria-controls' );
		if ( id ) {
			const byId = document.getElementById( id );
			if ( byId ) {
				return byId;
			}
		}
		const header = toggle.closest
			? toggle.closest( '.corex-header' )
			: root;
		return ( header || root ).querySelector( '[data-corex-search-panel]' );
	}

	function initSearch( root ) {
		const toggles = root.querySelectorAll
			? Array.prototype.slice.call(
					root.querySelectorAll( '[data-corex-search-toggle]' )
				)
			: [];

		toggles.forEach( function ( toggle ) {
			const panel = panelFor( toggle, root );
			if ( ! panel ) {
				return;
			}

			function setOpen( open ) {
				toggle.setAttribute( 'aria-expanded', open ? 'true' : 'false' );
				if ( open ) {
					panel.removeAttribute( 'hidden' );
					const field = panel.querySelector(
						'input, [href], button, select, textarea'
					);
					if ( field ) {
						field.focus();
					}
				} else {
					panel.setAttribute( 'hidden', '' );
				}
			}

			function onToggleClick( event ) {
				event.preventDefault();
				setOpen( toggle.getAttribute( 'aria-expanded' ) !== 'true' );
			}

			function onKeydown( event ) {
				if (
					event.key === 'Escape' &&
					toggle.getAttribute( 'aria-expanded' ) === 'true'
				) {
					setOpen( false );
					toggle.focus();
				}
			}

			function onOutsideSearch( event ) {
				if (
					toggle.getAttribute( 'aria-expanded' ) === 'true' &&
					! panel.contains( event.target ) &&
					! toggle.contains( event.target )
				) {
					setOpen( false );
				}
			}

			toggle.removeAttribute( 'hidden' );
			setOpen( false );

			toggle.addEventListener( 'click', onToggleClick );
			panel.addEventListener( 'keydown', onKeydown );
			document.addEventListener( 'click', onOutsideSearch );
			cleanups.push( function () {
				toggle.removeEventListener( 'click', onToggleClick );
				panel.removeEventListener( 'keydown', onKeydown );
				document.removeEventListener( 'click', onOutsideSearch );
			} );
		} );
	}

	window.Corex.navigation.extend( { init, destroy } );
} )( window, document );
