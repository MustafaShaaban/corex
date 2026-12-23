<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\AdminUi;

defined('ABSPATH') || exit;

use Corex\Config\Settings\SettingsStore;
use Corex\Database\Schema\DataMigrationStep;
use Corex\Support\Config\ConfigInterface;

/**
 * Makes a new install's admin dark, as it is drawn (spec 133, FR-020). An updated site is left as it
 * is, one that never saved an appearance included: it stays System, the default that is read.
 *
 * It runs with the schema's data steps, before the schema's version is stored for the first time: a
 * site with no version yet is one CoreX has never run on, or one that `wp corex reset` emptied. A
 * setting that .env or the network answers is left to them.
 */
final class NewInstallAppearance implements DataMigrationStep
{
    private const SETTING = 'brand.admin_appearance';

    public function __construct(
        private readonly SettingsStore $settings,
        private readonly ConfigInterface $config,
        private readonly string $versionOption,
    ) {
    }

    public function id(): string
    {
        return 'new-install-appearance';
    }

    public function run(): void
    {
        if (get_option($this->versionOption, '') !== '' || $this->config->has(self::SETTING)) {
            return;
        }

        $this->settings->save(self::SETTING, 'dark');
    }
}
