import { createInterpolateElement, useState } from '@wordpress/element';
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
 * The rule a line seems to hold beside its first: a name the site has, alone or with its colon,
 * after a comma and a space. It may as well be a value (`required_if:type, email`), so the line
 * is neither split nor refused.
 *
 * @param {string}   line  One rule as typed.
 * @param {string[]} known The names of the rules the site has.
 * @return {string|undefined} The name, or nothing.
 */
function secondRule( line, known ) {
	return line
		.split( /,\s+/ )
		.slice( 1 )
		.map( ( part ) => part.split( /[:,]/ )[ 0 ] )
		.find( ( name ) => known.includes( name ) );
}

/**
 * Says which lines may hold two rules, which are read as one. No live region: it changes while a
 * person types, and the field names it as its description.
 *
 * @param {Object}   root0       Props.
 * @param {string}   root0.id    The hint's id.
 * @param {Object[]} root0.lines Each `{ line, rule }`: the line, and the rule named in it.
 */
function OneRuleHint( { id, lines } ) {
	return (
		<div id={ id } className="corex-flow-editor__rule-hint">
			{ lines.map( ( { line, rule }, index ) => (
				<p key={ index } className="description">
					{ createInterpolateElement(
						/* translators: <line/> is what the person typed, <rule/> the name of a rule. Keep both as they are. */
						__(
							'“<line/>” is read as one rule. If “<rule/>” is a rule of its own, write it on its own line.',
							'corex'
						),
						{
							line: <code dir="ltr">{ line }</code>,
							rule: <code dir="ltr">{ rule }</code>,
						}
					) }
				</p>
			) ) }
		</div>
	);
}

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
 * @param {string[]} root0.known    The names of the rules the site has.
 * @param {Function} root0.onChange Takes the new rules, only when they differ.
 */
function RuleLines( { id, label, rules, known, onChange } ) {
	const kept = rules.join( '\n' );
	const [ text, setText ] = useState( kept );
	const doubled = rules
		.map( ( line ) => ( { line, rule: secondRule( line, known ) } ) )
		.filter( ( { rule } ) => rule );
	const hintId = `${ id }-hint`;
	const edit = ( typed ) => {
		setText( typed );
		if ( ! says( typed, rules ) ) {
			onChange( readRules( typed ) );
		}
	};

	return (
		<div>
			<label htmlFor={ id }>
				{ label }
				<textarea
					id={ id }
					rows={ 3 }
					dir="ltr"
					spellCheck={ false }
					aria-describedby={
						doubled.length > 0
							? `${ HELP_ID } ${ hintId }`
							: HELP_ID
					}
					value={ says( text, rules ) ? text : kept }
					onChange={ ( event ) => edit( event.target.value ) }
				/>
			</label>
			{ doubled.length > 0 ? (
				<OneRuleHint id={ hintId } lines={ doubled } />
			) : null }
		</div>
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
					known={ rules }
					onChange={ ( changed ) =>
						onChange( { ...validation, [ field.key ]: changed } )
					}
				/>
			) ) }
		</section>
	);
}
