/**
 * The drawer as it was saved before it held blocks (spec 136, FR-039, "Blocks that hold blocks"; DECISIONS
 * #675): its text in `content`, no inner blocks, nothing saved but the comment.
 */
import { isOldShape, migrateContent } from '../shared/dialog-content';

export const savedAsText = {
	// What block.json said then, written out: a later change of it must not lose an old text.
	attributes: {
		title: { type: 'string', default: '' },
		triggerLabel: { type: 'string', default: '' },
		content: { type: 'string', default: '' },
		side: { type: 'string', default: 'end' },
	},
	supports: {
		html: false,
		anchor: true,
		spacing: { margin: [ 'top', 'bottom' ] },
	},
	save: () => null,
	isEligible: isOldShape,
	migrate: migrateContent,
};
