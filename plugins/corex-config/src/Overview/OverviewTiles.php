<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Overview;

defined('ABSPATH') || exit;

use Corex\Config\Operations\OperationsMode;
use Corex\Config\Security\LoginProtection\LoginProtectionSummary;

/**
 * The Overview's first row (spec 118, US-OVR-04, OVR-D2; spec 133): four tiles that say the site's
 * state. Site health, Mode, Login protection and Add-ons, each with a state word, a tone, an icon
 * and one short line, and the screen it opens. A fact that could not be read arrives as null and
 * its tile says "Could not check". Pure, so it is unit-testable.
 */
final class OverviewTiles
{
    /**
     * @param array{
     *   health: array{issues:list<string>,fatal:array{date:string,source:string}|null}|null,
     *   environment: array{mode:string,label:string,standing:string,wpType:string,differs:bool}|null,
     *   login: LoginProtectionSummary,
     *   addons: array{active:int,total:int}|null
     * } $facts
     *
     * @return list<array{key:string,label:string,value:string,tone:string,icon:string,detail:string,href:string}>
     */
    public function build(array $facts): array
    {
        return [
            $this->health($facts['health']),
            $this->mode($facts['environment']),
            $this->login($facts['login']),
            $this->addons($facts['addons']),
        ];
    }

    /**
     * @param array{issues:list<string>,fatal:array{date:string,source:string}|null}|null $health
     *
     * @return array<string,string>
     */
    private function health(?array $health): array
    {
        $tile = $this->tile('health', __('Site health', 'corex'), 'site-health.php');
        if ($health === null) {
            return $tile;
        }

        $problems = $health['issues'];
        if ($health['fatal'] !== null) {
            $problems[] = $this->fatal($health['fatal']);
        }

        return $problems === []
            ? [
                ...$tile,
                'value'  => __('Healthy', 'corex'),
                'tone'   => 'success',
                'icon'   => 'check',
                'detail' => __('No fatal errors in 7 days', 'corex'),
            ]
            : [...$tile, 'value' => __('Needs attention', 'corex'), 'detail' => implode(' ', $problems)];
    }

    /** @param array{date:string,source:string} $fatal */
    private function fatal(array $fatal): string
    {
        return $fatal['source'] === ''
            ? sprintf(
                /* translators: %s: the date of the last PHP fatal error. */
                __('Last PHP fatal error: %s', 'corex'),
                $fatal['date'],
            )
            : sprintf(
                /* translators: 1: the date of the last PHP fatal error, 2: the plugin or theme it came from. */
                __('Last PHP fatal error: %1$s, in %2$s', 'corex'),
                $fatal['date'],
                $fatal['source'],
            );
    }

    /**
     * The mode in the Operations screen's words, and the WordPress environment when the two differ.
     *
     * @param array{mode:string,label:string,standing:string,wpType:string,differs:bool}|null $environment
     *
     * @return array<string,string>
     */
    private function mode(?array $environment): array
    {
        $tile = $this->tile('environment', __('Mode', 'corex'), 'admin.php?page=corex-operations-security&tab=environment');
        if ($environment === null) {
            return $tile;
        }

        $tile = [...$tile, 'value' => $environment['label']];
        if ($environment['differs']) {
            return [...$tile, 'detail' => sprintf(
                /* translators: %s: the WordPress environment type, e.g. production. */
                __('WordPress environment: %s', 'corex'),
                $environment['wpType'],
            )];
        }

        $open = $environment['mode'] === OperationsMode::PRODUCTION;

        return [
            ...$tile,
            'tone'   => $open ? 'success' : 'info',
            'icon'   => 'dot',
            // "Live" says it beside the other modes; here nothing is beside it.
            'detail' => $open ? __('Open to visitors', 'corex') : $environment['standing'],
        ];
    }

    /**
     * @return array<string,string>
     */
    private function login(LoginProtectionSummary $login): array
    {
        return [
            ...$this->tile('login', __('Login protection', 'corex'), 'admin.php?page=corex-operations-security&tab=login'),
            'value'  => $login->word,
            'tone'   => $login->tone,
            'icon'   => $login->tone === 'success' ? 'shield' : 'warning',
            'detail' => $login->detail,
        ];
    }

    /**
     * @param array{active:int,total:int}|null $addons
     *
     * @return array<string,string>
     */
    private function addons(?array $addons): array
    {
        $tile = $this->tile('addons', _x('Add-ons', 'CoreX menu', 'corex'), 'admin.php?page=corex-addons');
        if ($addons === null) {
            return $tile;
        }

        return [
            ...$tile,
            'value'  => sprintf(
                /* translators: %s: how many CoreX add-ons are active. */
                _nx('%s active', '%s active', $addons['active'], 'add-ons', 'corex'),
                number_format_i18n($addons['active']),
            ),
            'tone'   => 'neutral',
            'icon'   => 'addons',
            'detail' => sprintf(
                /* translators: %s: how many CoreX add-ons are installed. */
                _n('of %s installed', 'of %s installed', $addons['total'], 'corex'),
                number_format_i18n($addons['total']),
            ),
        ];
    }

    /**
     * A tile as it is until its fact is read.
     *
     * @return array{key:string,label:string,value:string,tone:string,icon:string,detail:string,href:string}
     */
    private function tile(string $key, string $label, string $href): array
    {
        return [
            'key'    => $key,
            'label'  => $label,
            'value'  => __('Could not check', 'corex'),
            'tone'   => 'warning',
            'icon'   => 'warning',
            'detail' => '',
            'href'   => $href,
        ];
    }
}
