/**
 * CoreX Setup Wizard — the nine-step guided flow (spec 068 T196). Vanilla JS over window.Corex.api:
 * it loads the real config + progress from /setup/state, walks the nine steps, previews a kit plan
 * with real conflicts, and applies with the operator's conflict choices only after the person confirms
 * they have a full backup of their own (FR-143). CoreX takes no backup: it records the pages a plan
 * replaces or adopts and the front-page settings, so a reset can put them back (spec 115). Progressive enhancement — the server-rendered flow is the
 * no-JS fallback. No build step; accessible, keyboard-operable.
 *
 * @param {Object} wp   The global `window.wp` (apiFetch + i18n).
 * @param {Object} data The localized `window.corexSetup` config.
 */
( function ( wp, data ) {
	const root = document.getElementById( 'corex-setup-app' );
	if ( ! root || ! window.Corex || ! window.Corex.api || ! data ) {
		return;
	}

	const api = window.Corex.api;
	const { restUrl, readinessUrl, nonce, adminUrl } = data;
	// Named `__` so the translation template reads the literal of every call (spec 121); a page
	// without wp-i18n shows the English.
	/* eslint-disable @wordpress/i18n-no-variables, @wordpress/i18n-text-domain */
	const __ = ( text, domain ) =>
		wp.i18n ? wp.i18n.__( text, domain ) : text;
	const _n = ( one, many, count, domain ) => {
		if ( wp.i18n ) {
			return wp.i18n._n( one, many, count, domain );
		}
		return count === 1 ? one : many;
	};
	const _x = ( text, context, domain ) =>
		wp.i18n ? wp.i18n._x( text, context, domain ) : text;
	/* eslint-enable @wordpress/i18n-no-variables, @wordpress/i18n-text-domain */

	const STEPS = [
		'welcome',
		'brand',
		'kit',
		'demo',
		'plan',
		'backup',
		'apply',
		'launch',
		'done',
	];

	const state = {
		index: 0,
		config: null,
		progress: null,
		kit: '',
		level: 'standard',
		choices: {},
		backupConfirmed: false,
		plan: null,
		// Why the plan could not be read, or could not be applied. Both used to fail without a
		// word: the plan step said "0 pages", and "Apply plan" came back as if never pressed.
		planError: '',
		applied: null,
		applyError: '',
		// The one launch checklist (spec 118): null until read, `false` when it could not be.
		readiness: null,
		// What the mode form answered, when the launch step's Go live came back here.
		launchStatus: '',
		// The checks that began to block between the page being read and Go live being pressed.
		launchStarted: [],
		/** Whether the reader was already taken to why the launch did not happen. */
		isRefusalShown: false,
		// Kept here because the step is drawn again under the person who is typing it.
		launchPhrase: '',
	};

	function escape( s ) {
		const d = document.createElement( 'div' );
		d.textContent = s === null || s === undefined ? '' : String( s );
		// It writes attribute values too, where a quote would end the attribute.
		return d.innerHTML.replace( /"/g, '&quot;' ).replace( /'/g, '&#39;' );
	}

	/**
	 * The admin's error for an action that did not happen, written as markup: this screen is
	 * not React.
	 *
	 * @param {string} message What to say.
	 * @return {string} The error's HTML.
	 */
	function failure( message ) {
		return `<div class="corex-error-state corex-error-state--action" role="alert"><p class="corex-error-state__message">${ escape(
			message
		) }</p></div>`;
	}

	/**
	 * Why the launch did not happen, in the Operations screen's red box. The answer's address leads
	 * to it, and it can take the focus.
	 *
	 * @param {string} message What to say.
	 * @return {string} The box's HTML.
	 */
	function refusal( message ) {
		return `<div class="corex-setup__launch-box is-error" id="corex-mode-refusal" role="alert" tabindex="-1"><p>${ escape(
			message
		) }</p></div>`;
	}

	function sectionUrl( page ) {
		return `${ adminUrl }admin.php?page=${ page }`;
	}

	function stepper() {
		const items = STEPS.map( ( key, i ) => {
			let cls = '';
			if ( i === state.index ) {
				cls = 'is-current';
			} else if ( i < state.index ) {
				cls = 'is-done';
			}
			const label = state.progress
				? ( state.progress.steps[ i ] || {} ).label || key
				: key;
			return `<li class="corex-setup__step ${ cls }"><span class="corex-setup__step-num">${
				i + 1
			}</span><span>${ escape( label ) }</span></li>`;
		} ).join( '' );
		const pct = Math.round( ( state.index / ( STEPS.length - 1 ) ) * 100 );
		return (
			`<ol class="corex-setup__stepper" aria-label="${ escape(
				__( 'Setup steps', 'corex' )
			) }">${ items }</ol>` +
			`<div class="corex-setup__progress" role="progressbar" aria-valuenow="${ pct }" aria-valuemin="0" aria-valuemax="100"><span style="inline-size:${ pct }%"></span></div>`
		);
	}

	function kitOptions() {
		return ( state.config.kits || [] )
			.map(
				( kit ) =>
					`<label class="corex-setup__option"><input type="radio" name="corex-kit" value="${ escape(
						kit.name
					) }"${
						state.kit === kit.name ? ' checked' : ''
					} /> <strong>${ escape( kit.name ) }</strong></label>`
			)
			.join( '' );
	}

	function levelOptions() {
		return ( state.config.demoLevels || [] )
			.map(
				( lvl ) =>
					`<label class="corex-setup__option"><input type="radio" name="corex-level" value="${ escape(
						lvl.id
					) }"${ state.level === lvl.id ? ' checked' : '' } /> <strong>${ escape(
						lvl.label
					) }</strong><span class="corex-setup__muted">${ escape(
						lvl.description
					) }</span></label>`
			)
			.join( '' );
	}

	function conflictControls() {
		const conflicts = ( state.plan && state.plan.conflicts ) || [];
		if ( conflicts.length === 0 ) {
			return `<p class="corex-setup__muted">${ escape(
				__(
					'No conflicts — no existing page will be changed.',
					'corex'
				)
			) }</p>`;
		}
		const choices = state.config.conflictChoices || [];
		return conflicts
			.map( ( c ) => {
				const radios = choices
					.map(
						( ch ) =>
							`<label><input type="radio" name="conflict-${ escape(
								c.slug
							) }" value="${ escape( ch.id ) }"${
								( state.choices[ c.slug ] || 'keep' ) === ch.id
									? ' checked'
									: ''
							} /> ${ escape( ch.label ) }</label>`
					)
					.join( ' ' );
				return `<div class="corex-setup__conflict"><strong>${ escape(
					c.title
				) }</strong><div>${ radios }</div></div>`;
			} )
			.join( '' );
	}

	/**
	 * What CoreX records before applying, said on the welcome and on the Backup step, and by the
	 * server when an apply arrives without the confirmation.
	 *
	 * @return {string} The sentence, translated.
	 */
	function recordedSentence() {
		return __(
			'Before applying, CoreX records the pages this plan replaces or adopts and your front-page settings, so a reset can put them back. It does not back up anything else.',
			'corex'
		);
	}

	/**
	 * The owner's pages this plan will record: the ones it adopts, and the conflicts the person
	 * chose to replace. Each by the title the page has now.
	 *
	 * @return {string[]} The titles.
	 */
	function recordedTitles() {
		const plan = state.plan || {};
		// A page an earlier apply made is the kit's, and nothing of it is recorded.
		const owners = ( page ) => page.recorded !== false;
		const adopted = ( plan.adopted || [] )
			.filter( owners )
			.map( ( page ) => page.pageTitle );
		const replaced = ( plan.conflicts || [] )
			.filter(
				( c ) => owners( c ) && state.choices[ c.slug ] === 'replace'
			)
			.map( ( c ) => c.pageTitle || c.title );
		return [ ...adopted, ...replaced ];
	}

	function backupStep() {
		const titles = recordedTitles();
		const list =
			titles.length > 0
				? `<p>${ escape(
						__( 'The pages that will be recorded:', 'corex' )
					) }</p><ul class="corex-setup__recorded">${ titles
						.map( ( title ) => `<li>${ escape( title ) }</li>` )
						.join( '' ) }</ul>`
				: `<p class="corex-setup__muted">${ escape(
						__(
							'This plan changes none of your existing pages.',
							'corex'
						)
					) }</p>`;
		return (
			`<p>${ escape( recordedSentence() ) }</p>` +
			list +
			`<p>${ escape(
				__(
					'Take a full backup with your host or a backup plugin before you apply. Apply stays off until you confirm you have one.',
					'corex'
				)
			) }</p>` +
			`<label class="corex-setup__confirm"><input type="checkbox" id="corex-setup-backup"${
				state.backupConfirmed ? ' checked' : ''
			} /> ${ escape( __( 'I have a full backup of this site.', 'corex' ) ) }</label>`
		);
	}

	function stepBody() {
		const key = STEPS[ state.index ];
		if ( key === 'welcome' ) {
			return (
				`<p>${ escape(
					__(
						'This wizard configures your brand, chooses a starter kit and demo level, and shows you the plan before it applies it.',
						'corex'
					)
				) }</p>` + `<p>${ escape( recordedSentence() ) }</p>`
			);
		}
		if ( key === 'brand' ) {
			const rows = ( state.config.brandFields || [] )
				.map( ( f ) => `<li>${ escape( f.label ) }</li>` )
				.join( '' );
			return (
				`<p>${ escape(
					__(
						'Set your company brand details — these save to CoreX Settings and are read across the site.',
						'corex'
					)
				) }</p>` +
				`<ul class="corex-setup__fields">${ rows }</ul>` +
				`<p><a class="button" href="${ escape(
					sectionUrl( 'corex-settings-config' )
				) }">${ escape( __( 'Open Brand settings', 'corex' ) ) }</a></p>`
			);
		}
		if ( key === 'kit' ) {
			return `<p>${ escape(
				__( 'Choose the starter kit for this site.', 'corex' )
			) }</p><div class="corex-setup__options">${ kitOptions() }</div>`;
		}
		if ( key === 'demo' ) {
			return `<p>${ escape(
				__( 'Choose how much demo content to seed.', 'corex' )
			) }</p><div class="corex-setup__options">${ levelOptions() }</div>`;
		}
		if ( key === 'plan' ) {
			if ( state.planError ) {
				return failure( state.planError );
			}
			const pages = state.plan ? state.plan.plan.pages.length : 0;
			return (
				`<p>${ escape(
					__(
						'Review what will be applied. Existing pages are never overwritten unless you choose Replace.',
						'corex'
					)
				) }</p>` +
				`<p class="corex-setup__muted">${ pages } ${ escape(
					__( 'pages will be created or adopted.', 'corex' )
				) }</p>` +
				`<div class="corex-setup__conflicts">${ conflictControls() }</div>`
			);
		}
		if ( key === 'backup' ) {
			return backupStep();
		}
		if ( key === 'apply' ) {
			if ( state.applied && ! state.applied.applied ) {
				// Some page could not be written: the kit is not recorded as applied (spec 118).
				return failure(
					__(
						'The plan was applied in part: some pages could not be written, so the kit is not marked applied. Check the pages, then apply again.',
						'corex'
					)
				);
			}
			if ( state.applied ) {
				return `<p class="corex-setup__ok">${ escape(
					__( 'Applied.', 'corex' )
				) } ${ escape( String( state.applied.pages ) ) } ${ escape(
					__( 'pages processed.', 'corex' )
				) }</p>`;
			}
			return (
				( state.applyError ? failure( state.applyError ) : '' ) +
				`<p>${ escape(
					__( 'Apply the plan now with your choices.', 'corex' )
				) }</p>` +
				`<p><button type="button" class="button button-primary" id="corex-setup-apply"${
					state.backupConfirmed ? '' : ' disabled'
				}>${ escape( __( 'Apply plan', 'corex' ) ) }</button></p>`
			);
		}
		if ( key === 'launch' ) {
			return launchStep();
		}
		return doneStep();
	}

	/**
	 * Why the launch just asked for did not happen (spec 124, FR-005). That one did happen is never
	 * read from the address: the step says it from the mode the site is in.
	 *
	 * @return {string} The alert's HTML, or '' when nothing was refused.
	 */
	function launchRefusal() {
		const { mode, goLive: form } = state.readiness;
		if ( mode.production ) {
			return '';
		}
		if ( state.launchStatus === 'failed' ) {
			return refusal(
				/* translators: %s: the name of the operations mode the site is in. */
				__(
					'The mode was not changed: the site is still in %s. Try again.',
					'corex'
				).replace( '%s', () => mode.label )
			);
		}
		if (
			! [ 'blocked', 'production_confirm', 'locked' ].includes(
				state.launchStatus
			)
		) {
			return '';
		}
		// A person or a site that cannot go live at all is never asked for a phrase.
		if ( form.unavailable ) {
			return refusal( form.unavailable );
		}
		const started = form.blockers
			.filter( ( { key } ) => state.launchStarted.includes( key ) )
			.map( ( { label } ) => label );
		if ( started.length > 0 ) {
			return refusal(
				/* translators: %s: the names of the checks. */
				_n(
					'The site did not go live, and the mode has not changed. A check started to block it since you opened this page: %s.',
					'The site did not go live, and the mode has not changed. These checks started to block it since you opened this page: %s.',
					started.length,
					'corex'
				).replace( '%s', () =>
					started.reduce( ( list, name ) =>
						/* translators: 1: the names so far, 2: the next name. */
						_x( '%1$s, %2$s', 'names in a list', 'corex' )
							.replace( '%1$s', () => list )
							.replace( '%2$s', () => name )
					)
				)
			);
		}
		if ( form.blockers.length > 0 ) {
			return refusal(
				/* translators: %s: the phrase PRODUCTION, in English. */
				__(
					'The site did not go live, and the mode has not changed. %s is enough only when nothing blocks.',
					'corex'
				).replace( '%s', 'PRODUCTION' )
			);
		}
		return refusal(
			/* translators: %s: the phrase to type, in English. */
			__(
				'The site did not go live, and the mode has not changed. Type %s to continue.',
				'corex'
			).replace( '%s', form.phrase )
		);
	}

	/**
	 * That the site is live, and what the launch went ahead over.
	 *
	 * @return {string} The sentence.
	 */
	function liveSentence() {
		const { overridden } = state.readiness.goLive;
		return overridden > 0
			? /* translators: %d: how many blocking checks were skipped. */
				_n(
					'The site is live. %d blocker was overridden.',
					'The site is live. %d blockers were overridden.',
					overridden,
					'corex'
				).replace( '%d', overridden )
			: __( 'The site is live.', 'corex' );
	}

	/**
	 * The launch step (spec 118, US-WIZ-06): the one launch checklist, in its two groups, each check
	 * in the same words as the Operations screen; and, while the site is not live, Go live through
	 * the Operations screen's own mode form, so it asks the same confirmation and writes the same
	 * history row.
	 *
	 * @return {string} The step's HTML.
	 */
	function launchStep() {
		if ( state.readiness === null ) {
			return `<p class="corex-setup__muted" role="status">${ escape(
				__( 'Reading the launch checklist…', 'corex' )
			) }</p>`;
		}
		if ( state.readiness === false ) {
			return (
				failure(
					__( 'The launch checklist could not be read.', 'corex' )
				) +
				`<p><button type="button" class="button" id="corex-setup-readiness-retry">${ escape(
					__( 'Retry', 'corex' )
				) }</button></p>`
			);
		}
		const list = state.readiness.checklist;
		const groups = ( list.groups || [] )
			.map(
				( group ) =>
					`<h3 class="corex-checklist__group-head"><span>${ escape(
						group.title
					) }</span><span class="corex-checklist__group-count">${ escape(
						group.count
					) }</span></h3>` +
					`<ul class="corex-checklist">${ group.rows
						.map( checklistRow )
						.join( '' ) }</ul>`
			)
			.join( '' );

		return (
			launchRefusal() +
			`<p class="corex-setup__summary"><strong>${ escape( list.count ) }</strong>${
				list.blocking > 0 ? '' : ` · ${ escape( list.blockingText ) }`
			}</p>` +
			groups +
			goLive()
		);
	}

	/**
	 * One check, as the server draws it on the Hardening tab.
	 *
	 * @param {Object} row A checklist row.
	 * @return {string} The row's HTML.
	 */
	function checklistRow( row ) {
		const label = row.href
			? `<a href="${ escape( row.href ) }">${ escape( row.label ) }</a>`
			: escape( row.label );
		return (
			`<li class="corex-checklist__row is-${ escape(
				row.chip
			) }" data-check="${ escape( row.key ) }">` +
			`<span class="corex-checklist__label">${ label }</span>` +
			`<span class="corex-state-chip is-${ escape(
				row.chip
			) }"><span class="corex-state-chip__icon" aria-hidden="true"></span>${ escape(
				row.word
			) }</span>` +
			`<span class="corex-checklist__note">${ escape( row.note ) }</span></li>`
		);
	}

	/**
	 * What still blocks going live, each linked to where it is fixed, in its box.
	 *
	 * @param {Object[]} blockers The checks that block.
	 * @param {string}   after    What to say below the list.
	 * @return {string} The HTML, or '' when nothing blocks.
	 */
	function blockerBox( blockers, after ) {
		const count = blockers.length;
		if ( count === 0 ) {
			return '';
		}
		const items = blockers
			.map(
				( { label, url } ) =>
					`<li>${
						url
							? `<a href="${ escape( url ) }">${ escape( label ) }</a>`
							: escape( label )
					}</li>`
			)
			.join( '' );
		return `<div class="corex-setup__launch-box"><p><strong>${ escape(
			/* translators: %d: how many checks block going live. */
			_n(
				'%d check still blocks going live',
				'%d checks still block going live',
				count,
				'corex'
			).replace( '%d', count )
		) }</strong></p><ul>${ items }</ul><p>${ escape( after ) }</p></div>`;
	}

	/**
	 * Go live: the Operations screen's mode form, proposing Production with the phrase that applies.
	 *
	 * @return {string} The form's HTML, a sentence once the site is live, or why it cannot go live.
	 */
	function goLive() {
		const { mode, goLive: form } = state.readiness;
		if ( mode.production ) {
			return `<p class="corex-setup__ok">${ escape( liveSentence() ) }</p>`;
		}
		const hidden = {
			action: form.action,
			[ form.nonceField ]: form.nonce,
			corex_mode: form.mode,
			corex_return: form.return,
			[ form.seenField ]: form.blockers
				.map( ( { key } ) => key )
				.join( ',' ),
		};
		const prompt =
			form.blockers.length > 0
				? /* translators: %s: the phrase to type, in English. */
					__( 'To go live anyway, type %s', 'corex' )
				: /* translators: %s: the phrase to type, in English. */
					__( 'To go live, type %s', 'corex' );
		if ( form.unavailable ) {
			return `<div class="corex-setup__golive">${
				blockerBox( form.blockers, form.unavailable ) ||
				`<p>${ escape( form.unavailable ) }</p>`
			}</div>`;
		}
		return (
			`<form class="corex-setup__golive" method="post" action="${ escape(
				form.url
			) }">` +
			Object.keys( hidden )
				.map(
					( name ) =>
						`<input type="hidden" name="${ escape(
							name
						) }" value="${ escape( hidden[ name ] ) }" />`
				)
				.join( '' ) +
			blockerBox(
				form.blockers,
				_n(
					'Fix it first, or go live anyway. Going live anyway is recorded in the history and the activity log with your name and what was skipped.',
					'Fix them first, or go live anyway. Going live anyway is recorded in the history and the activity log with your name and what was skipped.',
					form.blockers.length,
					'corex'
				)
			) +
			'<div class="corex-setup__phrase">' +
			`<label for="corex-setup-golive-phrase">${ escape( prompt ).replace(
				'%s',
				`<code dir="ltr" translate="no">${ escape( form.phrase ) }</code>`
			) }</label>` +
			`<input type="text" id="corex-setup-golive-phrase" name="corex_confirm_phrase" dir="ltr" autocomplete="off" spellcheck="false" value="${ escape(
				state.launchPhrase
			) }" /></div>` +
			`<div class="corex-setup__apply"><button type="submit" class="button button-primary" id="corex-setup-golive" aria-describedby="corex-setup-golive-reason">${ escape(
				__( 'Go live', 'corex' )
			) }</button><p class="corex-setup__muted" id="corex-setup-golive-reason"></p></div></form>`
		);
	}

	/**
	 * Go live waits for the phrase and says so, stays reachable (`aria-disabled`, not `disabled`),
	 * and is sent once.
	 *
	 * @param {HTMLFormElement} form The Go live form.
	 */
	function wireGoLive( form ) {
		const button = form.querySelector( '#corex-setup-golive' );
		const field = form.querySelector( '#corex-setup-golive-phrase' );
		const reason = form.querySelector( '#corex-setup-golive-reason' );
		const { phrase } = state.readiness.goLive;
		let isSending = false;
		const isTyped = () => field.value.trim() === phrase;
		const sync = () => {
			reason.textContent = isTyped()
				? ''
				: /* translators: %s: the phrase to type, in English. */
					__( 'Type %s to continue.', 'corex' ).replace(
						'%s',
						phrase
					);
			button.textContent = isSending
				? __( 'Going live…', 'corex' )
				: __( 'Go live', 'corex' );
			button.setAttribute(
				'aria-disabled',
				String( isSending || ! isTyped() )
			);
			button.setAttribute( 'aria-busy', String( isSending ) );
		};

		field.addEventListener( 'input', () => {
			state.launchPhrase = field.value;
			sync();
		} );
		form.addEventListener( 'submit', ( event ) => {
			if ( isSending || ! isTyped() ) {
				event.preventDefault();
				return;
			}
			isSending = true;
			sync();
		} );
		// Back from the browser's own cache: nothing is on its way any more.
		window.addEventListener( 'pageshow', () => {
			isSending = false;
			sync();
		} );
		sync();
	}

	/**
	 * The Done step says what is left, or that the site is live; never "ready" while a check
	 * blocks going live (spec 118, US-WIZ-06).
	 *
	 * @return {string} The step's HTML.
	 */
	function doneStep() {
		if ( ! state.readiness ) {
			return `<p class="corex-setup__muted" role="status">${ escape(
				state.readiness === null
					? __( 'Reading the launch checklist…', 'corex' )
					: __(
							'Setup is done. Open the launch checklist to see what is left before going live.',
							'corex'
						)
			) }</p>`;
		}
		const { checklist, mode } = state.readiness;
		const isDone = mode.production || checklist.blocking === 0;
		return (
			`<p class="${ isDone ? 'corex-setup__ok' : 'corex-setup__warn' }">${ escape(
				mode.production ? liveSentence() : checklist.blockingText
			) }</p>` +
			`<p><a class="button" href="${ escape(
				sectionUrl( 'corex-operations-security' )
			) }&amp;tab=environment">${ escape(
				__( 'Open Operations & Security', 'corex' )
			) }</a></p>`
		);
	}

	/** Takes the reader to why the launch did not happen, once: a step drawn again leaves them be. */
	function showRefusal() {
		const box = root.querySelector( '#corex-mode-refusal' );
		if ( box && ! state.isRefusalShown ) {
			state.isRefusalShown = true;
			box.focus();
		}
	}

	/** Reads the launch checklist, then draws the step again. */
	function loadReadiness() {
		state.readiness = null;
		return api.get( readinessUrl, { nonce } ).then( ( res ) => {
			state.readiness = res.envelope.ok ? res.envelope.data : false;
			render();
			showRefusal();
		} );
	}

	function render() {
		const key = STEPS[ state.index ];
		const canBack = state.index > 0;
		const canNext = state.index < STEPS.length - 1;
		root.innerHTML =
			stepper() +
			`<section class="corex-setup__panel corex-surface"><h2>${ escape(
				( state.progress.steps[ state.index ] || {} ).label || key
			) }</h2>` +
			stepBody() +
			`<footer class="corex-setup__nav">` +
			( canBack
				? `<button type="button" class="button" id="corex-setup-back">${ escape(
						__( 'Back', 'corex' )
					) }</button>`
				: '' ) +
			( canNext
				? `<button type="button" class="button button-primary" id="corex-setup-next">${ escape(
						__( 'Next', 'corex' )
					) }</button>`
				: '' ) +
			`</footer></section>`;
		wire();
	}

	function wire() {
		const back = root.querySelector( '#corex-setup-back' );
		const next = root.querySelector( '#corex-setup-next' );
		if ( back ) {
			back.addEventListener( 'click', () => go( state.index - 1, back ) );
		}
		if ( next ) {
			next.addEventListener( 'click', () => go( state.index + 1, next ) );
		}
		root.querySelectorAll( 'input[name="corex-kit"]' ).forEach( ( el ) =>
			el.addEventListener( 'change', ( e ) => {
				state.kit = e.target.value;
			} )
		);
		root.querySelectorAll( 'input[name="corex-level"]' ).forEach( ( el ) =>
			el.addEventListener( 'change', ( e ) => {
				state.level = e.target.value;
			} )
		);
		root.querySelectorAll( 'input[name^="conflict-"]' ).forEach( ( el ) =>
			el.addEventListener( 'change', ( e ) => {
				const slug = e.target.name.replace( 'conflict-', '' );
				state.choices[ slug ] = e.target.value;
			} )
		);
		const backup = root.querySelector( '#corex-setup-backup' );
		if ( backup ) {
			backup.addEventListener( 'change', ( e ) => {
				state.backupConfirmed = e.target.checked;
				render();
			} );
		}
		const apply = root.querySelector( '#corex-setup-apply' );
		if ( apply ) {
			apply.addEventListener( 'click', doApply );
		}
		const launch = root.querySelector( 'form.corex-setup__golive' );
		if ( launch ) {
			wireGoLive( launch );
		}
		const retry = root.querySelector( '#corex-setup-readiness-retry' );
		if ( retry ) {
			retry.addEventListener( 'click', () => {
				showWorking( retry );
				loadReadiness();
			} );
		}
	}

	/**
	 * The admin's one working state (spec 108), on a button this script drew: it cannot be
	 * pressed again, says it is busy, and the styles draw the loader over its label. The step
	 * is drawn again when the answer arrives, which is what ends it.
	 *
	 * @param {HTMLButtonElement|null} button The button that was pressed.
	 */
	function showWorking( button ) {
		if ( ! button ) {
			return;
		}
		root.querySelectorAll( '.corex-setup__nav button' ).forEach(
			( other ) => {
				other.disabled = true;
			}
		);
		button.disabled = true;
		button.setAttribute( 'aria-busy', 'true' );
		button.setAttribute( 'data-corex-working', 'true' );
	}

	async function go( index, pressed ) {
		// Fetch the plan preview when entering the plan step.
		if ( STEPS[ index ] === 'plan' && state.kit ) {
			// The step used to stay as it was, with nothing said, until the plan arrived, and
			// a second press asked for it again.
			showWorking( pressed );
			// On a site without pretty permalinks the route is itself a query
			// (`?rest_route=/corex/v1/setup/plan`), and a `?` written after it made the kit
			// part of the route. A `URL` adds to whatever query the address has. This script
			// has no build step, so it cannot use the admin's `withQuery()`.
			const plan = new URL( `${ restUrl }/plan`, window.location.href );
			plan.searchParams.set( 'kit', state.kit );
			plan.searchParams.set( 'level', state.level );
			const res = await api.get( plan.toString(), { nonce } );
			state.plan = res.envelope.ok ? res.envelope.data : null;
			state.planError = res.envelope.ok
				? ''
				: res.envelope.message ||
					__(
						'The plan could not be read. Go back and try again.',
						'corex'
					);
		}
		state.index = Math.max( 0, Math.min( STEPS.length - 1, index ) );
		render();
		if ( needsReadiness() ) {
			loadReadiness();
		}
	}

	/** The launch and Done steps read the checklist each time they are entered. */
	function needsReadiness() {
		return [ 'launch', 'done' ].includes( STEPS[ state.index ] );
	}

	function doApply() {
		showWorking( root.querySelector( '#corex-setup-apply' ) );
		api.post(
			`${ restUrl }/apply`,
			{
				kit: state.kit,
				level: state.level,
				choices: state.choices,
				confirm: true,
			},
			{ nonce }
		).then( ( res ) => {
			state.applied = res.envelope.ok ? res.envelope.data : null;
			state.applyError = res.envelope.ok
				? ''
				: res.envelope.message ||
					__( 'The plan could not be applied. Try again.', 'corex' );
			render();
		} );
	}

	/*
	 * Until the wizard's state has arrived (spec 108): the step that is coming, as a
	 * placeholder, where the form for a browser without scripts used to stand and then be
	 * swapped for the wizard. The admin's class names, written as markup: this screen is not
	 * React.
	 */
	const fallback = document.querySelector( '.corex-setup-fallback' );
	const bar = ( width ) =>
		`<span class="corex-admin-skeleton__bar corex-admin-skeleton__bar--${ width }"></span>`;

	if ( fallback ) {
		fallback.hidden = true;
	}
	root.setAttribute( 'data-corex-state', 'loading' );
	root.setAttribute( 'aria-busy', 'true' );
	root.innerHTML =
		`<section class="corex-setup__panel corex-surface corex-admin-skeleton" aria-hidden="true">` +
		`<h2>${ bar( 'medium' ) }</h2>` +
		`<p>${ bar( 'full' ) }</p><p>${ bar( 'long' ) }</p>` +
		`</section>`;

	api.get( `${ restUrl }/state`, { nonce } ).then( ( res ) => {
		root.removeAttribute( 'aria-busy' );
		if ( ! res.envelope.ok ) {
			// The wizard cannot be drawn. The form the server drew still works: it comes
			// back, where it used to be left on screen by a script that had given up
			// without a word.
			root.setAttribute( 'data-corex-state', 'error' );
			root.innerHTML = '';
			if ( fallback ) {
				fallback.hidden = false;
			}
			return;
		}
		root.setAttribute( 'data-corex-state', 'ready' );
		state.config = res.envelope.data.config;
		state.progress = res.envelope.data.progress;
		state.kit = ( state.config.kits[ 0 ] || {} ).name || '';
		// Back from the launch step's Go live: open on the step the mode form sent it to, with
		// what it answered (spec 118).
		const back = new URL( window.location.href ).searchParams;
		const step = STEPS.indexOf( back.get( 'corex_step' ) || '' );
		if ( step >= 0 ) {
			state.index = step;
			state.launchStatus = back.get( 'corex_status' ) || '';
			state.launchStarted = ( back.get( 'corex_started' ) || '' ).split(
				','
			);
		}
		render();
		if ( needsReadiness() ) {
			loadReadiness();
		}
	} );
} )( window.wp, window.corexSetup );
