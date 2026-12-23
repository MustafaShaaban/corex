<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview\Facts;

defined('ABSPATH') || exit;

use Corex\Access\CorexAbility;
use Corex\Config\Operations\OperationsMode;
use Corex\Config\Operations\OperationsModeStore;
use Corex\Config\Releases\ReleaseRestGateway;
use Corex\Config\Security\LoginProtection\LoginProtectionSettingsStore;
use Corex\Update\UpdateService;
use Corex\Multisite\PluginActivationInspector;
use Corex\Support\Config\ConfigInterface;
use RuntimeException;

/**
 * What of the site's own set-up {@see NeedsYou} asks about: a CoreX update, the captcha's keys and
 * the login protection. Each says first whether this person may open the screen that settles it.
 */
final class SetupFacts
{
    public const CAPTCHA_PLUGIN = 'corex-captcha/corex-captcha.php';

    /** The captcha services that need keys; the others have none to miss. */
    private const KEYED_CAPTCHAS = ['recaptcha', 'turnstile', 'hcaptcha'];

    public function __construct(
        private readonly ConfigInterface $config,
        private readonly PluginActivationInspector $plugins,
        private readonly ReleaseRestGateway $releases,
        private readonly OperationsModeStore $modes,
        private readonly LoginProtectionSettingsStore $loginSettings,
    ) {
    }

    /** A site told of no update source has nothing to check: its releases are uploaded. */
    public function seesUpdates(): bool
    {
        return $this->releases->mayManage() && $this->filled('updates.endpoint');
    }

    /**
     * The newer CoreX WordPress has already found, null when there is none. It reads what WordPress
     * keeps and never asks the update source, which would hold the screen up.
     *
     * @return array{version:string|null}
     */
    public function update(): array
    {
        $found = get_site_transient('update_plugins');
        if (! is_object($found) || ! empty($found->{UpdateService::FAILED})) {
            throw new RuntimeException('CoreX updates have not been looked for, or their source gave no answer.');
        }

        $version = (string) ($found->response[plugin_basename(COREX_CORE_FILE)]->new_version ?? '');

        return ['version' => version_compare($version, COREX_CORE_VERSION, '>') ? $version : null];
    }

    public function seesCaptcha(): bool
    {
        return current_user_can(CorexAbility::MANAGE_SETTINGS)
            && $this->plugins->isActive(self::CAPTCHA_PLUGIN);
    }

    /** @return array{missing:list<string>} `site_key`, `secret`, both or neither */
    public function captcha(): array
    {
        $driver = trim((string) $this->config->get('captcha.driver', 'none'));
        if (! in_array($driver, self::KEYED_CAPTCHAS, true)) {
            return ['missing' => []];
        }

        return ['missing' => array_values(array_filter(
            ['site_key', 'secret'],
            fn (string $key): bool => ! $this->filled('captcha.' . $key),
        ))];
    }

    public function seesMailFrom(): bool
    {
        return current_user_can(CorexAbility::MANAGE_SETTINGS)
            && $this->plugins->isActive(EmailFacts::EMAIL_PLUGIN);
    }

    /** @return array{set:bool} whether email says who it is from, or is left to WordPress's own address */
    public function mailFrom(): array
    {
        return ['set' => $this->filled('mail.from.address')];
    }

    public function seesLogin(): bool
    {
        return current_user_can(CorexAbility::MANAGE_OPERATIONS);
    }

    /** @return array{off:bool} off only counts on a live site: before that, few can reach it */
    public function login(): array
    {
        return ['off' => $this->modes->current() === OperationsMode::PRODUCTION
            && ! $this->loginSettings->current()->switches()->any()];
    }

    private function filled(string $key): bool
    {
        $value = $this->config->get($key, '');

        return is_scalar($value) && trim((string) $value) !== '';
    }
}
