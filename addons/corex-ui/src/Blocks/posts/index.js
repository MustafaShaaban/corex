/**
 * Corex Posts: a records block (spec 136, FR-019). The posts it lists are not its own, so the
 * editor previews the server render (PostsRenderer) inside the block's wrapper, inert: a click in
 * the preview does nothing. While it loads, and when the server draws nothing, it says so in
 * WordPress's own Placeholder. Registering the type here is what stops the editor reporting
 * "your site doesn't include support for this block".
 *
 * Retired (spec 149, FR-007; DECISIONS #722): it is out of the inserter, a page saved with it prints
 * what it printed, and its toolbar offers to replace it with a Query Loop.
 */
import './style.scss';

import { registerBlockType } from '@wordpress/blocks';
import { useBlockProps, InspectorControls } from '@wordpress/block-editor';
import { Disabled, PanelBody, RangeControl } from '@wordpress/components';
import ServerSideRender from '@wordpress/server-side-render';
import { __ } from '@wordpress/i18n';
import metadata from './block.json';
import { recordsStates } from '../shared/records-states';
import {
	ReplaceWithQueryLoop,
	toQueryLoop,
} from '../shared/replace-with-query-loop';

const STATES = recordsStates( {
	label: __( 'Posts', 'corex' ),
	loading: __( 'Loading posts…', 'corex' ),
	empty: __( 'No posts to show.', 'corex' ),
} );

/** What the Query Loop in this block's place lists, and the classes its cards keep. */
const LIST = {
	name: 'corex-posts',
	postType: 'post',
	count: metadata.attributes.count.default,
	most: 12,
	empty: __( 'No posts yet.', 'corex' ),
};

function Edit( { attributes, clientId, setAttributes } ) {
	const blockProps = useBlockProps();

	return (
		<div { ...blockProps }>
			<ReplaceWithQueryLoop
				clientId={ clientId }
				list={ LIST }
				attributes={ attributes }
			/>
			<InspectorControls>
				<PanelBody title={ __( 'Posts', 'corex' ) }>
					<RangeControl
						__nextHasNoMarginBottom
						label={ __( 'Number of posts', 'corex' ) }
						min={ 1 }
						max={ LIST.most }
						value={ attributes.count }
						onChange={ ( count ) => setAttributes( { count } ) }
					/>
				</PanelBody>
			</InspectorControls>
			<Disabled>
				<ServerSideRender
					block={ metadata.name }
					attributes={ attributes }
					{ ...STATES }
				/>
			</Disabled>
		</div>
	);
}

registerBlockType( metadata.name, {
	edit: Edit,
	transforms: toQueryLoop( LIST ),
	save: () => null,
} );
