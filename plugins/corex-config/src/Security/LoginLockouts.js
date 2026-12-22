import { forwardRef, useEffect, useRef, useState } from '@wordpress/element';
import { __, _n, _x, sprintf } from '@wordpress/i18n';
import CorexDialog from '../admin/components/CorexDialog.js';
import CorexTime from '../admin/components/CorexTime.js';
import { lockoutList } from './loginProtectionState.js';
import { LoginAlert } from './loginText.js';

/** Stands for every active lockout where a row's id stands for one. */
const ALL = 'all';

/**
 * Who is locked out, and the way to let them back in (spec 124, User Story 8, FR-017).
 *
 * @param {Object}   root0            Props.
 * @param {Object}   root0.headingRef Takes the heading, for the focus to go to.
 * @param {Object}   root0.lockouts   The rows, how many are active and whether there are more.
 * @param {boolean}  root0.isLimited  Whether failed sign-ins are limited, as saved.
 * @param {Function} root0.post       Posts to a path of the security API.
 * @param {Function} root0.onLockouts Takes the list as it is after an answer.
 * @param {Function} root0.onToast    Takes what to say, and its tone.
 */
export default function LoginLockouts( {
	headingRef,
	lockouts,
	isLimited,
	post,
	onLockouts,
	onToast,
} ) {
	const [ releasing, setReleasing ] = useState( '' );
	const [ failure, setFailure ] = useState( '' );
	const [ isAsking, setIsAsking ] = useState( false );
	const [ focusNext, setFocusNext ] = useState( null );
	const section = useRef( null );
	const releaseAllButton = useRef( null );
	// Nobody is blocked while nothing is limited, whatever the lockouts on record say.
	const isUnapplied = ! isLimited && lockouts.active > 0;

	// The button that was pressed is gone with the lockout it released, so the focus moves to the
	// words that say what became of it.
	useEffect( () => {
		if ( ! focusNext ) {
			return;
		}
		const state = [
			...section.current.querySelectorAll( '[data-lockout]' ),
		].find( ( cell ) => cell.dataset.lockout === focusNext.id );
		( state || headingRef.current ).focus();
	}, [ focusNext, headingRef ] );

	const release = async ( { id, path, pressed, unknownText } ) => {
		setReleasing( id );
		setFailure( '' );
		const { ok, status, envelope } = await post( path );
		setReleasing( '' );

		const answer = ok ? envelope.data : envelope.details;
		if ( ! Array.isArray( answer?.lockouts ) ) {
			// Status 0 is no answer at all: the release may have gone through.
			setFailure( ok || status === 0 ? unknownText : envelope.message );
			return;
		}

		const { activeElement, body } = pressed.ownerDocument;
		if ( activeElement === pressed || activeElement === body ) {
			setFocusNext( { id } );
		}
		onLockouts( lockoutList( answer ) );
		onToast( {
			tone: ok ? 'success' : 'warning',
			message: envelope.message,
		} );
	};

	const releaseOne = ( lockout, pressed ) =>
		release( {
			id: lockout.id,
			path: `lockouts/${ encodeURIComponent( lockout.id ) }/release`,
			pressed,
			unknownText: __(
				'The site did not answer, so it is not known whether the lockout was released. Reload the page to see.',
				'corex'
			),
		} );

	const releaseAll = () => {
		setIsAsking( false );
		release( {
			id: ALL,
			path: 'lockouts/release-all',
			pressed: releaseAllButton.current,
			unknownText: __(
				'The site did not answer, so it is not known whether the lockouts were released. Reload the page to see.',
				'corex'
			),
		} );
	};

	return (
		<section
			ref={ section }
			id="lockouts"
			className="corex-surface corex-security__panel"
		>
			<header className="corex-security__head">
				<div>
					<h2 ref={ headingRef } tabIndex={ -1 }>
						{ __( 'Lockouts', 'corex' ) }
					</h2>
					{ lockouts.rows.length > 0 && (
						<p className="corex-login__count">
							{ isUnapplied
								? __( 'None applied', 'corex' )
								: activeText( lockouts.active ) }
						</p>
					) }
				</div>
				{ isLimited && lockouts.active > 1 && (
					<ReleaseButton
						ref={ releaseAllButton }
						isReleasing={ releasing === ALL }
						isWaiting={ releasing !== '' }
						onPress={ () => setIsAsking( true ) }
					>
						{ __( 'Release all active lockouts', 'corex' ) }
					</ReleaseButton>
				) }
			</header>
			<p>
				{ __(
					'A lockout stops one username from one network, not the whole site. It ends by itself at the time shown. The codes tell usernames and networks apart without showing what was typed or the address it came from.',
					'corex'
				) }
			</p>
			{ failure && (
				<LoginAlert>
					<p>{ failure }</p>
				</LoginAlert>
			) }
			{ isUnapplied && (
				<p>
					{ __(
						'Failed sign-ins are not limited, so these lockouts are not applied. Those that have not ended apply again if you turn the limit on.',
						'corex'
					) }
				</p>
			) }
			{ lockouts.rows.length > 0 ? (
				<LockoutTable
					lockouts={ lockouts }
					isLimited={ isLimited }
					releasing={ releasing }
					onRelease={ releaseOne }
				/>
			) : (
				<NobodyLockedOut isLimited={ isLimited } />
			) }
			{ isAsking && (
				<ReleaseAllDialog
					active={ lockouts.active }
					onCancel={ () => setIsAsking( false ) }
					onConfirm={ releaseAll }
				/>
			) }
		</section>
	);
}

function activeText( active ) {
	if ( active === 0 ) {
		return __( 'None active', 'corex' );
	}

	return sprintf(
		/* translators: %s: a number of lockouts. */
		_n( '%s active', '%s active', active, 'corex' ),
		active.toLocaleString()
	);
}

/**
 * A button that keeps the focus while it works, so it is never `disabled`. While any release is on
 * its way the others wait: each answer replaces the whole list.
 */
const ReleaseButton = forwardRef(
	( { name, isReleasing, isWaiting, onPress, children }, ref ) => (
		<button
			ref={ ref }
			type="button"
			className="button"
			aria-label={ isReleasing ? undefined : name }
			aria-disabled={ isWaiting ? 'true' : undefined }
			aria-busy={ isReleasing ? 'true' : undefined }
			onClick={ ( event ) => {
				if ( ! isWaiting ) {
					onPress( event.currentTarget );
				}
			} }
		>
			{ isReleasing ? __( 'Releasing…', 'corex' ) : children }
		</button>
	)
);

function LockoutTable( { lockouts, isLimited, releasing, onRelease } ) {
	const canRelease = lockouts.rows.some( ( lockout ) => lockout.active );

	return (
		<>
			<div className="corex-data__table-scroll">
				<table
					className={ `widefat striped corex-data__table corex-login__table${
						canRelease ? '' : ' is-record'
					}` }
				>
					<thead>
						<tr>
							<th scope="col">{ __( 'Username', 'corex' ) }</th>
							<th scope="col">{ __( 'Network', 'corex' ) }</th>
							<th scope="col">{ __( 'Until', 'corex' ) }</th>
							<th scope="col">{ __( 'State', 'corex' ) }</th>
							{ canRelease && (
								<th scope="col">{ __( 'Action', 'corex' ) }</th>
							) }
						</tr>
					</thead>
					<tbody>
						{ lockouts.rows.map( ( lockout ) => (
							<LockoutRow
								key={ lockout.id }
								lockout={ lockout }
								isLimited={ isLimited }
								hasAction={ canRelease }
								releasing={ releasing }
								onRelease={ onRelease }
							/>
						) ) }
					</tbody>
				</table>
			</div>
			{ lockouts.hasMore && (
				<p className="corex-login__help">
					{ __( 'The 20 most recent lockouts are shown.', 'corex' ) }
				</p>
			) }
		</>
	);
}

function LockoutRow( { lockout, isLimited, hasAction, releasing, onRelease } ) {
	return (
		<tr className={ lockout.active ? undefined : 'is-ended' }>
			<td data-label={ __( 'Username', 'corex' ) }>
				{ lockout.account ? (
					<strong>{ lockout.account }</strong>
				) : (
					<span>
						{ __( 'Unknown username', 'corex' ) }{ ' ' }
						<code dir="ltr">{ lockout.identity }</code>
					</span>
				) }
			</td>
			<td data-label={ __( 'Network', 'corex' ) }>
				<code dir="ltr">{ lockout.network }</code>
			</td>
			<td data-label={ __( 'Until', 'corex' ) }>
				<CorexTime value={ lockout.locked_until } />
			</td>
			<td
				data-label={ __( 'State', 'corex' ) }
				data-lockout={ lockout.id }
				tabIndex={ -1 }
			>
				<LockoutState lockout={ lockout } isLimited={ isLimited } />
			</td>
			{ hasAction && (
				<td data-label={ __( 'Action', 'corex' ) }>
					{ lockout.active && (
						<ReleaseButton
							name={ sprintf(
								/* translators: %s: a username, or a code that stands for one. */
								__( 'Release: %s', 'corex' ),
								lockout.account || lockout.identity
							) }
							isReleasing={ [ lockout.id, ALL ].includes(
								releasing
							) }
							isWaiting={ releasing !== '' }
							onPress={ ( pressed ) =>
								onRelease( lockout, pressed )
							}
						>
							{ _x( 'Release', 'end a lockout', 'corex' ) }
						</ReleaseButton>
					) }
				</td>
			) }
		</tr>
	);
}

function LockoutState( { lockout, isLimited } ) {
	let kind = 'inapplicable';
	let word = __( 'Ended', 'corex' );
	if ( lockout.active && ! isLimited ) {
		word = __( 'Not applied', 'corex' );
	} else if ( lockout.active ) {
		kind = 'blocked';
		word = __( 'Locked out', 'corex' );
	} else if ( lockout.released ) {
		kind = 'done';
		word = __( 'Released', 'corex' );
	}

	return (
		<span className={ `corex-state-chip is-${ kind }` }>
			<span className="corex-state-chip__icon" aria-hidden="true" />
			{ word }
		</span>
	);
}

function NobodyLockedOut( { isLimited } ) {
	return (
		<div className="corex-state">
			<div>
				<h2>{ __( 'Nobody is locked out', 'corex' ) }</h2>
				<p>
					{ isLimited
						? __( 'No lockout is on record.', 'corex' )
						: __(
								'Failed sign-ins are not limited, so nobody will be locked out. Turn on “Limit failed sign-ins” above to change that.',
								'corex'
							) }
				</p>
			</div>
		</div>
	);
}

function ReleaseAllDialog( { active, onCancel, onConfirm } ) {
	return (
		<CorexDialog
			title={ sprintf(
				/* translators: %s: a number of lockouts. */
				_n(
					'Release %s active lockout?',
					'Release all %s active lockouts?',
					active,
					'corex'
				),
				active.toLocaleString()
			) }
			className="corex-login__dialog"
			onClose={ onCancel }
			footer={
				<>
					<button
						type="button"
						className="button"
						onClick={ onCancel }
					>
						{ __( 'Cancel', 'corex' ) }
					</button>
					<button
						type="button"
						className="button button-primary"
						onClick={ onConfirm }
					>
						{ __( 'Release all', 'corex' ) }
					</button>
				</>
			}
		>
			<p>
				{ __(
					'Every username in the list can sign in again straight away, from the network it was locked out of. If someone is guessing passwords right now, they can try again too, until the limit stops them.',
					'corex'
				) }
			</p>
		</CorexDialog>
	);
}
