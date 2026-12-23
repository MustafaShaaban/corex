import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

const HELP_ID = 'corex-flow-validation-help';

/**
 * The rules a text says, one a line: blank lines and the spaces round a rule are not part of it.
 *
 * @param {string} text What the field holds, with any system's line ends.
 * @return {string[]} The rules, in order.
 */
function readRules( text ) {
	return text
		.split( /\r\n|\r|\n/ )
		.map( ( rule ) => rule.trim() )
		.filter( Boolean );
}

const says = ( text, rules ) =>
	JSON.stringify( readRules( text ) ) === JSON.stringify( rules );

/**
 * One field's rules, one a line, so a comma stays inside its rule (spec 138, FR-002).
 *
 * The text is kept as typed, or a new line would be gone before the rule after it is typed. When
 * the draft holds other rules than the text says, as after a save, the draft's are shown.
 *
 * @param {Object}   root0          Props.
 * @param {string}   root0.id       The field's id.
 * @param {string}   root0.label    The label of the form field the rules are for.
 * @param {string[]} root0.rules    The rules the draft holds.
 * @param {Function} root0.onChange Takes the new rules, only when they differ.
 */
function RuleLines( { id, label, rules, onChange } ) {
	const kept = rules.join( '\n' );
	const [ text, setText ] = useState( kept );
	const edit = ( typed ) => {
		setText( typed );
		if ( ! says( typed, rules ) ) {
			onChange( readRules( typed ) );
		}
	};

	return (
		<label htmlFor={ id }>
			{ label }
			<textarea
				id={ id }
				rows={ 3 }
				dir="ltr"
				spellCheck={ false }
				aria-describedby={ HELP_ID }
				value={ says( text, rules ) ? text : kept }
				onChange={ ( event ) => edit( event.target.value ) }
			/>
		</label>
	);
}

export function ValidationTab( { draft, rules, onChange } ) {
	const validation = draft.configuration.validation || {};

	return (
		<section className="corex-flow-editor__panel">
			<h2>{ __( 'Validation', 'corex' ) }</h2>
			<p>
				{ __(
					'Rules run in the listed order and stop at the first failure for each field.',
					'corex'
				) }
			</p>
			<p id={ HELP_ID } className="description">
				{ __(
					'Write one rule per line. A comma is part of its rule, so two rules on one line are read as one.',
					'corex'
				) }
			</p>
			{ rules.length > 0 ? (
				<p className="description">
					{ __( 'Rules you can use:', 'corex' ) }
					{ rules.map( ( rule ) => (
						<span key={ rule }>
							{ ' ' }
							<code dir="ltr">{ rule }</code>
						</span>
					) ) }
				</p>
			) : null }
			{ draft.configuration.schema.map( ( field ) => (
				<RuleLines
					key={ field.uuid }
					id={ `corex-validation-${ field.uuid }` }
					label={ field.label }
					rules={ validation[ field.key ] || [] }
					onChange={ ( changed ) =>
						onChange( { ...validation, [ field.key ]: changed } )
					}
				/>
			) ) }
		</section>
	);
}
