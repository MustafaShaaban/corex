/**
 * "Checks and emails": what was checked and what was sent, in words, and only what was recorded
 * (spec 133, FR-024).
 */
import { checksOf } from '../detail/checks.js';

const lines = ( record ) => checksOf( record ).map( ( line ) => line.text );
const line = ( record, key ) =>
	checksOf( record ).find( ( item ) => item.key === key );
const flow = { id: 41, flow_version_id: 3, created_at: '2026-12-22 08:42:00' };

describe( 'FR-024 the spam check', () => {
	test( 'names what a submission passed', () => {
		const said = line(
			{ ...flow, spam: { honeypot: 'passed', captcha: 'passed' } },
			'spam'
		);

		expect( said.text ).toBe( 'Passed the spam check: honeypot, captcha.' );
		expect( said.tone ).toBe( 'success' );
	} );

	test( 'says when no captcha is set up', () => {
		expect(
			line(
				{
					...flow,
					spam: { honeypot: 'passed', captcha: 'not_configured' },
				},
				'spam'
			).text
		).toBe( 'Passed the spam check: honeypot. No captcha is set up.' );
	} );

	test( 'says what a submission failed, as a warning', () => {
		const said = line(
			{ ...flow, spam: { honeypot: 'passed', captcha: 'failed' } },
			'spam'
		);

		expect( said.text ).toBe( 'Did not pass the spam check: captcha.' );
		expect( said.tone ).toBe( 'warning' );
	} );

	test( 'says nothing where no check was recorded', () => {
		expect( line( { id: 1, flow_version_id: 0 }, 'spam' ) ).toBeUndefined();
		expect( line( flow, 'spam' ) ).toBeUndefined();
	} );

	test( 'says who marked it as spam', () => {
		const said = line(
			{
				...flow,
				status: 'spam',
				actors: { 7: 'Mona Adel' },
				timeline: [
					{
						stage: 'status',
						summary: { from: 'new', to: 'spam', actor_id: 7 },
						created_at: '2026-12-22 09:00:00',
					},
				],
			},
			'marked'
		);

		expect( said.text ).toBe( 'Marked as spam by Mona Adel' );
		expect( said.at ).toBe( '2026-12-22 09:00:00' );
	} );

	test( 'says nothing of a check an anonymized submission no longer holds', () => {
		expect(
			lines( { ...flow, retention_state: 'anonymized', spam: null } )
		).toEqual( [] );
	} );
} );

describe( 'FR-024 consent', () => {
	test( 'says what was agreed to, and when', () => {
		const said = line(
			{
				...flow,
				consent_snapshot: {
					terms: {
						label: 'Terms',
						value: '1',
						statement: 'I agree to be contacted.',
					},
				},
			},
			'consent:terms'
		);

		expect( said.text ).toBe( 'Agreed to: I agree to be contacted.' );
		expect( said.at ).toBe( '2026-12-22 08:42:00' );
		expect( said.tone ).toBe( 'success' );
	} );

	const asking = ( answers ) => ( {
		...flow,
		questions: [ { key: 'terms', label: 'Terms', type: 'consent' } ],
		values: answers,
	} );

	test.each( [ '1', 'on', 'yes', true ] )(
		'says %p stored for a consent question as agreed, with no snapshot',
		( value ) => {
			const said = line( asking( { terms: value } ), 'consent:terms' );

			expect( said.text ).toBe( 'Agreed to: Terms' );
			expect( said.at ).toBe( '2026-12-22 08:42:00' );
			expect( said.tone ).toBe( 'success' );
		}
	);

	test.each( [ '0', 'no', 'false', false ] )(
		'says %p as not agreed, and not as a warning',
		( value ) => {
			const said = line( asking( { terms: value } ), 'consent:terms' );

			expect( said.text ).toBe( 'Did not agree to: Terms' );
			expect( said.tone ).toBe( 'neutral' );
		}
	);

	test( 'says the same of a snapshot whose answer is no', () => {
		expect(
			line(
				{
					...flow,
					consent_snapshot: { terms: { label: 'Terms', value: '' } },
				},
				'consent:terms'
			).text
		).toBe( 'Did not agree to: Terms' );
	} );

	test( 'says nothing of a consent question with nothing stored', () => {
		for ( const answers of [ {}, { terms: '' }, { terms: null } ] ) {
			expect( line( asking( answers ), 'consent:terms' ) ).toBe(
				undefined
			);
		}
	} );

	test( 'says nothing where the form did not ask', () => {
		expect(
			checksOf( flow ).some( ( item ) =>
				item.key.startsWith( 'consent' )
			)
		).toBe( false );
	} );
} );

describe( 'FR-024 the emails', () => {
	const sent = ( event, email ) => ( {
		...flow,
		related_emails: { bindings: { [ event ]: email } },
	} );

	test( 'names who was told, where that was recorded', () => {
		const record = sent( 'team_notification', {
			kind: 'team_notification',
			state: 'sent',
			attempt_id: 'a1',
			recipients: [ 'a@x.test', 'b@x.test' ],
		} );

		expect( lines( record ) ).toContain(
			'Your team was told: a@x.test, b@x.test'
		);
	} );

	test( 'does not call an accepted message delivered', () => {
		expect(
			line(
				{ ...flow, delivery: { status: 'accepted' } },
				'team_notification'
			).text
		).toBe( 'Your team was told by email.' );
	} );

	test.each( [
		[
			'captured',
			'info',
			'The email to your team was kept on this site, not delivered.',
		],
		[ 'queued', 'info', 'The email to your team is waiting to be sent.' ],
		[ 'failed', 'warning', 'The email to your team was not sent.' ],
		[ 'rejected', 'warning', 'The email to your team was not sent.' ],
		[
			'bounced',
			'warning',
			'The email to your team was returned undelivered.',
		],
		[ 'not_attempted', 'neutral', 'No email was sent to your team.' ],
	] )( 'says a %s team email in words', ( status, tone, words ) => {
		const said = line(
			{ ...flow, delivery: { status, safe_reason: 'Why.' } },
			'team_notification'
		);

		expect( said.text ).toBe( words );
		expect( said.tone ).toBe( tone );
		expect( said.detail ).toBe( 'Why.' );
	} );

	test( 'says nobody was set to be told', () => {
		expect(
			lines(
				sent( 'team_notification', {
					kind: 'team_notification',
					state: 'no_recipient',
				} )
			)
		).toContain(
			'No email was sent to your team: nobody is set to receive it.'
		);
	} );

	test( 'reads a code-defined form’s notification from its history', () => {
		expect(
			lines( {
				id: 1,
				flow_version_id: 0,
				timeline: [
					{
						stage: 'notification',
						summary: { delivery_status: 'failed' },
					},
				],
			} )
		).toContain( 'The email to your team was not sent.' );
	} );

	test( 'says when no notification was recorded', () => {
		expect( lines( flow ) ).toContain(
			'No notification was recorded for this submission.'
		);
	} );

	test( 'gives the confirmation with the email to send again', () => {
		const email = {
			kind: 'confirmation',
			state: 'sent',
			attempt_id: 'c1',
			resendable: true,
			recipients: [ 'dalia@x.test' ],
		};
		const said = line(
			sent( 'submitter_confirmation', email ),
			'submitter_confirmation'
		);

		expect( said.text ).toBe( 'Confirmation sent to dalia@x.test' );
		expect( said.email ).toEqual( email );
	} );

	test( 'keeps an email with no attempt and no words out', () => {
		expect(
			line(
				sent( 'submitter_confirmation', { kind: 'confirmation' } ),
				'submitter_confirmation'
			)
		).toBeUndefined();
	} );
} );
