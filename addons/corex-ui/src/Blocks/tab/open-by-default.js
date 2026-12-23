/**
 * "Open when the page loads" of a tab (spec 136 slice 11a, FR-045).
 *
 * One tab of a block opens with the page. So turning it on for a tab turns it off for the block's other
 * tabs, in one change of the store: one Undo takes all of it back. Tabs in another block, around this one
 * or inside a panel, are left alone. A copy of a set tab, or one moved here from another block, comes with
 * its setting; the page then opens the first, until it is turned off for one of them.
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useDispatch, useSelect } from '@wordpress/data';

/**
 * @param {string}                       clientId      The tab.
 * @param {(attributes: Object) => void} setAttributes Sets attributes of the tab, or of every tab selected with it.
 * @return {(isOn: boolean) => void} Turns the setting on or off for the tab.
 */
export function useOpenByDefault( clientId, setAttributes ) {
	const { getBlockRootClientId, getBlockOrder, getBlockAttributes } =
		useSelect( blockEditorStore );
	const { updateBlockAttributes } = useDispatch( blockEditorStore );

	return ( isOn ) => {
		if ( ! isOn ) {
			setAttributes( { openByDefault: false } );
			return;
		}
		// Not `setAttributes`: with several tabs selected it would turn it on for each.
		const ids = [
			clientId,
			...getBlockOrder( getBlockRootClientId( clientId ) ).filter(
				( id ) =>
					id !== clientId && getBlockAttributes( id )?.openByDefault
			),
		];
		updateBlockAttributes(
			ids,
			Object.fromEntries(
				ids.map( ( id ) => [ id, { openByDefault: id === clientId } ] )
			),
			{ uniqueByBlock: true }
		);
	};
}
