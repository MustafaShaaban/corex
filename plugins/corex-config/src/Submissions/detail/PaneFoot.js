/**
 * The foot of the submission panel: how long the submission is kept, and what ends it (spec 133,
 * FR-030). It stays in view under what scrolls.
 */
import { Button } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { workingProps } from '../../admin/components/working.js';
import { exportedWords, keptWords } from './detailState.js';

/**
 * @param {Object}   props
 * @param {Object}   props.record      The open submission.
 * @param {Object}   props.inbox       The inbox's requests.
 * @param {Object}   props.work        The pane's `{ pending, during }`.
 * @param {boolean}  props.mayDelete   Whether this person may remove a submission for good.
 * @param {Function} props.onTrash     Asks to move it to the trash.
 * @param {Function} props.onAnonymize Asks to remove who sent it and what they said.
 * @param {Function} props.onDelete    Asks to delete it for good.
 * @return {import('react').ReactElement} The foot.
 */
export default function PaneFoot( {
	record,
	inbox,
	work,
	mayDelete,
	onTrash,
	onAnonymize,
	onDelete,
} ) {
	const busy = work.pending !== '';

	return (
		<div className="corex-pane__foot">
			<p className="corex-pane__kept">
				{ [ keptWords( record ), exportedWords( record ) ]
					.filter( Boolean )
					.map( ( words ) => (
						<span key={ words }>{ words }</span>
					) ) }
			</p>
			<div className="corex-pane__foot-actions">
				{ record.trashed ? (
					<>
						<Button
							variant="primary"
							disabled={ busy && work.pending !== 'restore' }
							onClick={ () =>
								work.during( 'restore', () =>
									inbox.restore( [ record.id ] )
								)
							}
							{ ...workingProps( work.pending === 'restore' ) }
						>
							{ __( 'Restore', 'corex' ) }
						</Button>
						{ mayDelete && (
							<Button
								variant="secondary"
								isDestructive
								disabled={ busy }
								onClick={ onDelete }
							>
								{ __( 'Delete permanently', 'corex' ) }
							</Button>
						) }
					</>
				) : (
					<>
						{ mayDelete &&
							record.retention_state !== 'anonymized' && (
								<Button
									variant="secondary"
									disabled={ busy }
									onClick={ onAnonymize }
								>
									{ __( 'Anonymize', 'corex' ) }
								</Button>
							) }
						<Button
							variant="secondary"
							isDestructive
							disabled={ busy }
							onClick={ onTrash }
						>
							{ __( 'Move to trash', 'corex' ) }
						</Button>
					</>
				) }
			</div>
		</div>
	);
}
