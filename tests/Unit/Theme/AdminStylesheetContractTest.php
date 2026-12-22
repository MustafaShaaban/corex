<?php

/**
 * What every CoreX admin stylesheet holds to (spec 133, FR-002, FR-004, FR-006).
 *
 * Brass is a ground, never an ink: on the light page it is 1.9:1, so a brass word or a brass line
 * passes in dark and disappears in light. The rules are read from the stylesheets themselves, so a
 * screen added later is held to them as well.
 *
 * @package Corex\Tests\Unit\Theme
 */

declare(strict_types=1);

use Corex\Tests\Support\ThemeContract;

/**
 * Every stylesheet that draws a CoreX admin screen, the shared ones first.
 *
 * @return list<string> paths from the repository root
 */
function admin_stylesheets(): array
{
    $root = ThemeContract::root() . '/';
    $found = [];

    foreach (['plugins/*/assets/*', 'plugins/*/assets/css/*', 'addons/*/assets/*', 'addons/*/assets/css/*'] as $pattern) {
        foreach (glob($root . $pattern) ?: [] as $file) {
            if (preg_match('/\.(css|scss)$/', $file) === 1 && str_contains((string) file_get_contents($file), '--corex-admin-')) {
                $found[] = substr($file, strlen($root));
            }
        }
    }

    return $found;
}

/**
 * The style rules of one stylesheet, those inside a media query included.
 *
 * @return list<array{selector: string, body: string}>
 */
function admin_rules(string $path): array
{
    $css = (string) preg_replace('#/\*.*?\*/#s', '', (string) file_get_contents(ThemeContract::root() . '/' . $path));
    preg_match_all('/([^{};]+)\{([^{}]*)\}/', $css, $matches, PREG_SET_ORDER);

    return array_map(static fn (array $match): array => [
        'selector' => trim((string) preg_replace('/\s+/', ' ', $match[1])),
        'body' => trim((string) preg_replace('/\s+/', ' ', $match[2])),
    ], $matches);
}

/**
 * The rules, across every admin stylesheet, that a test turns down.
 *
 * @param callable(string, string): bool $broken given the selector and the declarations
 * @param list<string>|null $paths
 * @return list<string> `file: selector`
 */
function admin_rules_where(callable $broken, ?array $paths = null): array
{
    $found = [];

    foreach ($paths ?? admin_stylesheets() as $path) {
        foreach (admin_rules($path) as $rule) {
            if ($broken($rule['selector'], $rule['body'])) {
                $found[] = $path . ': ' . $rule['selector'];
            }
        }
    }

    return $found;
}

it('reads the shared stylesheets and the ones of the screens (FR-002)', function () {
    expect(admin_stylesheets())->toContain(
        'plugins/corex-core/assets/css/corex-admin-shell.css',
        'plugins/corex-core/assets/css/corex-admin-login.css',
        'plugins/corex-core/assets/css/corex-admin-standalone.css',
        'plugins/corex-config/assets/control-panel.css',
        'plugins/corex-config/assets/forms-admin.scss',
        'addons/corex-guides/assets/guides.css',
        'addons/corex-kit-company/assets/setup-wizard.css',
    );
});

it('never writes a word in brass (FR-004)', function () {
    expect(admin_rules_where(
        static fn (string $selector, string $body): bool => preg_match('/(?<![a-z-])color:[^;]*--corex-admin-action(-hover)?\)/', $body) === 1,
    ))->toBe([]);
});

it('uses the chart colour as an ink on icons only, as it is no text colour (FR-004)', function () {
    expect(admin_rules_where(
        static fn (string $selector, string $body): bool => preg_match('/(?<![a-z-])color:[^;]*--corex-admin-chart\)/', $body) === 1
            && preg_match('/(icon|mark|svg|dashicons|loader)/', $selector) !== 1,
    ))->toBe([]);
});

it('draws a line in the action colour only around a brass ground (FR-004)', function () {
    expect(admin_rules_where(
        static fn (string $selector, string $body): bool => preg_match('/(border[a-z-]*|outline[a-z-]*|box-shadow):[^;]*--corex-admin-action(-hover)?\)/', $body) === 1
            && preg_match('/background(-color)?: var\(--corex-admin-action(-hover)?\)/', $body) !== 1,
    ))->toBe([]);
});

it('takes the outline off nothing that shows no ring of its own (FR-004)', function () {
    // Each of these hands the ring to what is around it, or takes the focus from a script alone.
    $handedOn = [
        // The editor's own frame has the ring (:focus-within).
        'plugins/corex-core/assets/css/corex-admin-shell.css: .corex-admin .corex-richtext__text:focus, .corex-admin .corex-richtext__text:focus-visible',
        // The whole row has the ring (:has).
        'plugins/corex-config/assets/submissions-admin.css: .corex-admin .corex-inbox__row-button:focus-visible',
        'plugins/corex-config/assets/submissions-admin.scss: .corex-admin .corex-inbox__row-button:focus-visible',
        // A heading a script moves the reader to: it is not in the tab order.
        'plugins/corex-config/assets/releases.css: .corex-admin .corex-releases__heading:focus',
    ];

    expect(array_values(array_diff(admin_rules_where(
        static fn (string $selector, string $body): bool => preg_match('/outline(-width|-style)?: (none|0)\b/', $body) === 1,
    ), $handedOn)))->toBe([]);
});

it('draws every field\'s edge in the field-edge colour (FR-002, FR-004)', function () {
    // A border colour that is no 3:1 against its ground is a line between things, not a field's edge.
    expect(admin_rules_where(
        static fn (string $selector, string $body): bool => preg_match('/(\binput\b|\btextarea\b|\bselect\b|corex-select__button|__search-input|__copy-value)(?!-|_)/', $selector) === 1
            && preg_match('/(file-selector-button|\.button|readonly|disabled)/', $selector) !== 1
            && preg_match('/border(-color)?:[^;]*--corex-admin-border(-strong|-soft)?\)/', $body) === 1,
    ))->toBe([]);
});

it('leaves fields and buttons to the shared stylesheet (FR-002)', function () {
    $sheets = [
        'plugins/corex-config/assets/forms-admin.css',
        'plugins/corex-config/assets/forms-admin.scss',
        'plugins/corex-config/assets/submissions-admin.css',
        'plugins/corex-config/assets/submissions-admin.scss',
        'plugins/corex-config/assets/email-studio.css',
        'plugins/corex-config/assets/email-studio.scss',
        'plugins/corex-config/assets/control-panel.css',
        'addons/corex-guides/assets/guides.css',
    ];

    // What a screen may still say of a field is where it goes and how wide it is.
    expect(admin_rules_where(
        static fn (string $selector, string $body): bool => preg_match('/(\binput\b|\btextarea\b|\bselect\b|\.button\b|\.components-button\b|__search-input)[^ ,]*(,|$)/', $selector) === 1
            && preg_match('/(checkbox"\]|radio"\])(,|$)/', $selector) !== 1
            && preg_match('/(?<![a-z-])(color|background|background-color|border|border-color|border-radius|box-shadow|outline|block-size|padding|padding-block|padding-inline|font|font-size):/', $body) === 1,
        $sheets,
    ))->toBe([]);
});

it('rounds nothing outside the shared radii and shadows only what floats (FR-002)', function () {
    // The cards of the page have a line. A menu, a dialog, a side panel and a bar above the page float.
    expect(admin_rules_where(
        static fn (string $selector, string $body): bool => str_contains($body, 'var(--corex-admin-shadow-sm)')
            && ! str_contains($body, '--corex-admin-shadow-sm:'),
        array_values(array_filter(
            admin_stylesheets(),
            static fn (string $path): bool => ! str_contains($path, 'standalone') && ! str_contains($path, 'login'),
        )),
    ))->toBe([]);
});
