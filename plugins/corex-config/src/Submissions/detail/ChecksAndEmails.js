/**
 * What was checked and what was sent, one line each (spec 133, FR-024). An email that has a
 * record can be sent again and its record opened, on its own line (DECISIONS #794).
 */
import { useState } from '@wordpress/element';
import { Button } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import CorexTime from '../../admin/components/CorexTime.js';
import { workingProps } from '../../admin/components/working.js';
import Section from './Section.js';
import { checksOf } from './checks.js';
import { hasNoRecord, relatedEmailName } from './replyState.js';

/**
 * @param {Object} props
 * @param {Object} props.record The open submission.
 * @param {Object} props.inbox  The inbox's requests.
 * @param {Object} props.work   The pane's `{ pending, during }`.
 * @return {import('react').ReactElement|null} The section, or nothing when there is nothing to say.
 */
export default function ChecksAndEmails( { record, inbox, work } ) {
	const [ log, setLog ] = useState( null );
	const lines = checksOf( record );
	if ( lines.length === 0 ) {
		return null;
	}
	const openLog = ( email ) =>
		work.during( `log:${ email.attempt_id }`, async () => {
			const result = await inbox.log( record.id, email.attempt_id );
			if ( result.envelope.ok ) {
				setLog( result.envelope.data.log );
			}
		} );

	return (
		<Section title={ __( 'Checks and emails', 'corex' ) }>
			<ul className="corex-pane__checks">
				{ lines.map( ( line ) => (
					<li key={ line.key } data-check={ line.key }>
						<span
							className={ `corex-pane__check-icon is-${ line.tone } dashicons dashicons-${ line.icon }` }
							aria-hidden="true"
						/>
						<div>
							<span>
								<bdi>{ line.text }</bdi>
								{ line.at && (
									<>
										{ ' ' }
										<small>
											<CorexTime value={ line.at } />
										</small>
									</>
								) }
							</span>{ ' ' }
							{ line.email && (
								<EmailActions
									email={ line.email }
									record={ record }
									inbox={ inbox }
									work={ work }
									onLog={ openLog }
								/>
							) }
							{ line.detail && (
								<small className="corex-pane__muted">
									{ line.detail }
								</small>
							) }
						</div>
					</li>
				) ) }
			</ul>
			{ log && (
				<pre className="corex-pane__log">
					{ JSON.stringify( log, null, 2 ) }
				</pre>
			) }
		</Section>
	);
}

function EmailActions( { email, record, inbox, work, onLog } ) {
	if ( hasNoRecord( email ) ) {
		return null;
	}
	const attempt = email.attempt_id;
	const named = (
		<span className="screen-reader-text">
			{ ' ' }
			{ relatedEmailName( email ) }
		</span>
	);

	return (
		<span className="corex-pane__check-actions">
			{ ! record.trashed && ( email.resendable ?? email.retryable ) && (
				<Button
					variant="link"
					disabled={ work.pending !== '' }
					onClick={ () =>
						work.during( `resend:${ attempt }`, () =>
							inbox.resend( record.id, attempt )
						)
					}
					{ ...workingProps(
						work.pending === `resend:${ attempt }`
					) }
				>
					{ __( 'Send again', 'corex' ) }
					{ named }
				</Button>
			) }
			<Button
				variant="link"
				disabled={ work.pending !== '' }
				onClick={ () => onLog( email ) }
				{ ...workingProps( work.pending === `log:${ attempt }` ) }
			>
				{ __( 'Open log', 'corex' ) }
				{ named }
			</Button>
		</span>
	);
}
