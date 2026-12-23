/**
 * Corex Projects: a records block (spec 136, FR-019). The projects it lists are not its own, so the
 * editor previews the server render (ProjectsRenderer) inside the block's wrapper, inert: a click in
 * the preview does nothing. While it loads, and when the server draws nothing, it says so in
 * WordPress's own Placeholder.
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
	label: __( 'Projects', 'corex' ),
	loading: __( 'Loading projects…', 'corex' ),
	empty: __( 'No projects to show.', 'corex' ),
} );

/** What the Query Loop in this block's place lists, and the classes its cards keep. */
const LIST = {
	name: 'corex-projects',
	postType: 'corex_project',
	count: metadata.attributes.count.default,
	most: 24,
	empty: __( 'No projects yet.', 'corex' ),
	thumbnail: 'medium',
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
				<PanelBody title={ __( 'Projects', 'corex' ) }>
					<RangeControl
						__nextHasNoMarginBottom
						label={ __( 'Number of projects', 'corex' ) }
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
