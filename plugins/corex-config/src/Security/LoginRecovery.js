import { __, sprintf } from '@wordpress/i18n';
import CorexCopyField from '../admin/components/CorexCopyField.js';
import { withCode } from './loginText.js';

/** The line an owner adds to wp-config.php. Code: never translated. */
const RECOVERY_LINE = "define( 'COREX_LOGIN_UNGUARD', true );";

/** The comment WordPress writes in wp-config.php, quoted as it is in the file. */
const WP_CONFIG_STOP_LINE = "That's all, stop editing!";

const DEFAULT_COMMAND = 'wp corex security reset-login';

/**
 * Recovery is documentation, not a control.
 *
 * It exists for the case where the admin cannot be reached, so a button inside the admin could not
 * perform it even in principle. The panel gives the two ways that work from outside it (spec 112,
 * FR-020): a line added to wp-config.php through the host's file manager, for an owner with no
 * command line, and the CLI command.
 *
 * @param {Object} root0           Props.
 * @param {string} [root0.command] The recovery command for this site.
 */
export default function LoginRecovery( { command } ) {
	return (
		<section className="corex-surface corex-security__panel corex-security__recovery">
			<h2>{ __( 'Recovery', 'corex' ) }</h2>
			<p>
				{ __(
					'Lost the login address, or locked out? There are two ways back in. Your users and passwords are untouched by either.',
					'corex'
				) }
			</p>
			<h3>{ __( 'Without a command line', 'corex' ) }</h3>
			<ol>
				<li>
					{ withCode(
						__(
							'Open <code>wp-config.php</code> with your host’s file manager.',
							'corex'
						)
					) }
				</li>
				<li>
					{ withCode(
						sprintf(
							/* translators: %s: a line of wp-config.php, quoted as written in the file. */
							__(
								'Add this line above the line that says “<code>%s</code>”:',
								'corex'
							),
							WP_CONFIG_STOP_LINE
						)
					) }
					<CorexCopyField
						label={ __( 'Line to add', 'corex' ) }
						value={ RECOVERY_LINE }
					/>
				</li>
				<li>
					{ withCode(
						sprintf(
							/* translators: %s: the WordPress login address. */
							__( 'Sign in at <code>%s</code>.', 'corex' ),
							'/wp-login.php'
						)
					) }
				</li>
				<li>
					{ __(
						'Remove the line again once you are signed in.',
						'corex'
					) }
				</li>
			</ol>
			<p>
				{ withCode(
					__(
						'While the line is there, <code>wp-login.php</code> is open to everyone and the site’s own login address keeps working. It does not end a lockout: a lockout ends at its time, or when someone releases it above.',
						'corex'
					)
				) }
			</p>
			<h3>{ __( 'With a command line', 'corex' ) }</h3>
			<CorexCopyField
				label={ __( 'Command to run on the server', 'corex' ) }
				value={ command || DEFAULT_COMMAND }
			/>
			<p>
				{ __(
					'It turns login protection off, puts the default login address back and ends every lockout.',
					'corex'
				) }
			</p>
		</section>
	);
}
