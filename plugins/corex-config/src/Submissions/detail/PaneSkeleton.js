/**
 * The placeholder for an open submission, while it is read (spec 108, slice 6; spec 133, FR-036).
 *
 * Drawn in the pane's own parts, so each placeholder has the place and the gaps of what replaces
 * it: who, status and owner, answers, checks. How many answers a form asks for is part of what is
 * being read: four stand in for them.
 */
import CorexSkeleton, {
	SkeletonBar,
} from '../../admin/components/CorexSkeleton.js';

/** The width of each answer's bar, so the four are not a block. */
const ANSWERS = [ 'medium', 'long', 'medium', 'full' ];

function PlaceholderSection( { children } ) {
	return (
		<div className="corex-pane__section">
			<h3>
				<SkeletonBar width="short" />
			</h3>
			{ children }
		</div>
	);
}

export default function PaneSkeleton() {
	return (
		<CorexSkeleton>
			<div className="corex-pane__coming">
				<div className="corex-pane__header">
					<SkeletonBar width="long" />
					<SkeletonBar width="medium" />
				</div>
				<div className="corex-pane__triage">
					{ [ 'status', 'owner' ].map( ( field ) => (
						<div key={ field } className="corex-field">
							<SkeletonBar width="short" />
							<SkeletonBar width="full" />
						</div>
					) ) }
				</div>
				<PlaceholderSection>
					<dl className="corex-pane__fields">
						{ ANSWERS.map( ( width, answer ) => (
							<div key={ answer }>
								<dt>
									<SkeletonBar width="short" />
								</dt>
								<dd>
									<SkeletonBar width={ width } />
								</dd>
							</div>
						) ) }
					</dl>
				</PlaceholderSection>
				<PlaceholderSection>
					<SkeletonBar width="long" />
				</PlaceholderSection>
			</div>
		</CorexSkeleton>
	);
}
