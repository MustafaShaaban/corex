/**
 * The placeholder for the inbox's table, before a view's first answer (spec 108, slice 6).
 *
 * Drawn in the table's own markup, with the row's own button (a button, for the font a button has),
 * so a placeholder row has the columns, the padding and the two lines of the row that replaces it,
 * from the same rules. The trash has as many columns, so one placeholder stands for either.
 */
import CorexSkeleton, {
	SkeletonBar,
	SkeletonBox,
} from '../admin/components/CorexSkeleton.js';

const ROWS = 8;

/** One width per column after the message: status, owner, received. */
const LAST_COLUMNS = [
	[ 'status', 'medium' ],
	[ 'owner', 'medium' ],
	[ 'received', 'medium' ],
];

export default function InboxSkeleton() {
	return (
		<CorexSkeleton>
			<div className="corex-inbox__table-wrap">
				<table className="corex-inbox__table">
					<thead>
						<tr>
							<th className="corex-inbox__select-cell">
								<span className="corex-inbox__select">
									<SkeletonBox />
								</span>
							</th>
							<th className="is-from">
								<SkeletonBar width="short" />
							</th>
							<th className="is-message">
								<SkeletonBar width="short" />
							</th>
							{ LAST_COLUMNS.map( ( [ key ] ) => (
								<th key={ key } className={ `is-${ key }` }>
									<SkeletonBar width="medium" />
								</th>
							) ) }
						</tr>
					</thead>
					<tbody>
						{ Array.from( { length: ROWS }, ( _, row ) => (
							<tr key={ row }>
								<td className="corex-inbox__select-cell">
									<span className="corex-inbox__select">
										<SkeletonBox />
									</span>
								</td>
								<td className="is-from">
									<button
										type="button"
										className="corex-inbox__row-button"
										disabled
									>
										<strong>
											<SkeletonBar width="medium" />
										</strong>
										<small>
											<SkeletonBar width="long" />
										</small>
									</button>
								</td>
								<td className="is-message">
									<span className="corex-inbox__form-line">
										<span className="corex-inbox__form">
											<SkeletonBar width="short" />
										</span>
									</span>
									<span className="corex-inbox__message">
										<SkeletonBar width="long" />
									</span>
								</td>
								{ LAST_COLUMNS.map( ( [ key, width ] ) => (
									<td key={ key } className={ `is-${ key }` }>
										<SkeletonBar width={ width } />
									</td>
								) ) }
							</tr>
						) ) }
					</tbody>
				</table>
			</div>
		</CorexSkeleton>
	);
}
