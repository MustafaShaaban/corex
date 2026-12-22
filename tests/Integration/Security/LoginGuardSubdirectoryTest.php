<?php

/**
 * The login guard on a WordPress that lives under a path, such as https://example.test/blog/.
 *
 * The guard compared the whole request path with the login address, so it never recognised
 * /blog/team-door/ as its own: with wp-login.php hidden, both addresses answered "not found" and
 * nobody could sign in until recovery (found in the review of spec 124 slice 10, 2026-12-22). Every
 * site of a subdirectory network is such a site.
 *
 * @package Corex\Tests\Integration\Security
 */

declare(strict_types=1);

use Corex\Config\Security\LoginProtection\LoginProtectionSettings;
use Corex\Config\Security\LoginProtection\LoginRouteGuard;
use Corex\Config\Security\LoginProtection\LoginSwitches;
use Corex\Config\Security\LoginProtection\LoginUrl;

function corexSubdirectorySettings(): LoginProtectionSettings
{
    return LoginProtectionSettings::of(new LoginSwitches(true, true, true), customSlug: 'team-door');
}

/** @return 'served'|'hidden'|'left alone' what the guard makes of a request for `$uri` */
function corexCaptured(string $uri): string
{
    global $pagenow;

    $pagenow = 'index.php';
    $_SERVER['REQUEST_URI'] = $uri;
    (new LoginRouteGuard(corexSubdirectorySettings()))->captureRequest();

    return match (true) {
        $pagenow === 'wp-login.php'      => 'served',
        $_SERVER['REQUEST_URI'] !== $uri => 'hidden',
        default                          => 'left alone',
    };
}

beforeEach(function () {
    global $pagenow;

    $this->server = $_SERVER;
    $this->pagenow = $pagenow;
    $this->home = static fn (): string => 'https://example.test/blog';
    $this->permalinks = static fn (): string => '/%postname%/';
    add_filter('pre_option_home', $this->home);
    add_filter('pre_option_permalink_structure', $this->permalinks);
});

afterEach(function () {
    global $pagenow;

    remove_filter('pre_option_home', $this->home);
    remove_filter('pre_option_permalink_structure', $this->permalinks);
    $_SERVER = $this->server;
    $pagenow = $this->pagenow;
});

it('serves the login at the address the screen tells the owner to use', function () {
    $address = LoginUrl::forSettings(corexSubdirectorySettings());

    expect($address)->toStartWith('https://example.test/blog/')
        ->and(corexCaptured((string) parse_url($address, PHP_URL_PATH)))->toBe('served');
});

it('treats the other addresses under the path as it does at the root', function (string $uri, string $expected) {
    expect(corexCaptured($uri))->toBe($expected);
})->with([
    'the login file'            => ['/blog/wp-login.php', 'hidden'],
    'its name with no ending'   => ['/blog/wp-login/', 'hidden'],
    'the front page'            => ['/blog/', 'left alone'],
    'the path without a slash'  => ['/blog', 'left alone'],
    'a page under another page' => ['/blog/news/team-door/', 'left alone'],
    'a name the path begins'    => ['/blogteam-door/', 'left alone'],
]);
