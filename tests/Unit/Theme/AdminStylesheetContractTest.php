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
        'plugins/corex-config/assets/settings.css',
        'plugins/corex-config/assets/fields.css',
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
        static fn (string $selector, string $body): bool => preg_match('/(\binput\b|\btextarea\b|\bselect\b|corex-select__button|__search-input|__copy-value|language-switcher-locales)(?!-|_)/', $selector) === 1
            && preg_match('/(file-selector-button|\.button|readonly|disabled)/', $selector) !== 1
            && preg_match('/border(-color)?:[^;]*--corex-admin-border(-strong|-soft)?\)/', $body) === 1,
    ))->toBe([]);
});

it('leaves fields and buttons to the shared stylesheet (FR-002)', function () {
    // The part itself, and the two pages that load no admin shell to take it from.
    $parts = ['corex-admin-shell.css', 'corex-admin-login.css', 'corex-admin-standalone.css', 'corex-visitor-page.css', 'coming-soon-bar.css'];
    $own = [
        // Addresses are read digit by digit, one a line: the one field drawn in the code face.
        'plugins/corex-config/assets/operations-security.css: .corex-admin .corex-login__field textarea',
    ];

    // What a screen may still say of a field is where it goes and how wide it is.
    expect(array_values(array_diff(admin_rules_where(
        static fn (string $selector, string $body): bool => preg_match('/(\binput\b|\btextarea\b|\bselect\b|\.button\b|\.components-button\b|__search-input)[^ ,]*(,|$)/', $selector) === 1
            && preg_match('/(checkbox"\]|radio"\])(,|$)/', $selector) !== 1
            && preg_match('/(?<![a-z-])(color|background|background-color|border|border-color|border-radius|box-shadow|outline|block-size|padding|padding-block|padding-inline|font|font-size):/', $body) === 1,
        array_values(array_filter(
            admin_stylesheets(),
            static fn (string $path): bool => ! in_array(basename($path), $parts, true),
        )),
    ), $own)))->toBe([]);
});

it('gives a link one colour whether it was opened before or not (FR-004)', function () {
    // No browser tells a script, or axe, that a `:visited` rule won: it can only be held here.
    expect(admin_rules_where(
        static fn (string $selector): bool => str_contains($selector, ':visited'),
    ))->toBe([]);
});

it('never takes a state\'s bar away with the border of the box (FR-002, FR-006)', function () {
    // `border` sets all four sides, so after `border-inline-start` it erases it.
    expect(admin_rules_where(
        static fn (string $selector, string $body): bool => preg_match('/border-inline-start(-color|-width|-style)?:[^;]*;.*(?<![a-z-])border(-color|-width|-style)?:/', $body) === 1,
    ))->toBe([]);
});

/**
 * Every class of the admin that is a chip: a word, or an icon and a word, in a pill.
 *
 * @return list<string>
 */
function admin_chips(): array
{
    return [
        '.corex-state-chip', '.corex-admin__chip', '.corex-badge', '.corex-export__tag', '.corex-notification__severity',
        '.corex-inbox__status', '.corex-inbox__row-button em', '.corex-addons__philosophy-tag', '.corex-addon-card__chips li',
        '.corex-access__chip', '.corex-access__window', '.corex-access__origin', '.corex-email-app__badge',
        '.corex-flow-list__state', '.corex-flow-list__source', '.corex-data-models__access',
        '.corex-data-models__capabilities span', '.corex-data__qb', '.corex-opsec__mode-pill', '.corex-mode__now', '.corex-security__count', '.corex-blog-pro__flag',
    ];
}

it('draws every chip as one part, in the shared stylesheet (FR-002)', function () {
    $shell = 'plugins/corex-core/assets/css/corex-admin-shell.css';
    $part = array_values(array_filter(
        admin_rules($shell),
        static fn (array $rule): bool => str_contains($rule['selector'], ' .corex-state-chip,') && str_contains($rule['body'], 'min-block-size'),
    ));

    expect($part)->toHaveCount(1);
    foreach (admin_chips() as $chip) {
        expect($part[0]['selector'])->toContain($chip);
    }
    expect($part[0]['body'])->toContain(
        'min-block-size: 1.5rem',
        'padding: 0 0.625rem',
        'border: var(--corex-admin-border-width) solid var(--corex-admin-field-edge)',
        'border-radius: var(--corex-admin-radius-pill)',
        'color: var(--corex-admin-text)',
        'font-family: var(--corex-admin-font-body)',
        'font-size: var(--corex-admin-font-xs)',
        'font-weight: 600',
        'text-transform: none',
        'letter-spacing: 0',
    );
});

it('leaves a chip\'s look to the shared stylesheet (FR-002)', function () {
    $chips = implode('|', array_map(static fn (string $chip): string => preg_quote($chip, '/'), admin_chips()));

    expect(admin_rules_where(
        static fn (string $selector, string $body): bool => preg_match('/(' . $chips . ')(?![\w-])(\.[\w-]+|:[\w-]+)*(,|$)/', $selector) === 1
            && preg_match('/(?<![a-z-])(color|background|background-color|border|border-color|border-radius|min-block-size|padding|padding-block|padding-inline|font|font-family|font-size|font-weight|text-transform|letter-spacing):/', $body) === 1,
        array_values(array_filter(
            admin_stylesheets(),
            static fn (string $path): bool => ! str_ends_with($path, 'corex-admin-shell.css'),
        )),
    ))->toBe([]);
});

it('says a notice\'s state by its bar and never by a toned ground, on every screen (FR-002)', function () {
    expect(admin_rules_where(
        static fn (string $selector, string $body): bool => preg_match('/background[a-z-]*: [^;]*--corex-admin-(success|info|warning|error)-soft/', $body) === 1,
        array_values(array_filter(
            admin_stylesheets(),
            static fn (string $path): bool => ! str_ends_with($path, 'corex-admin-shell.css'),
        )),
    ))->toBe([]);
});

it('draws every row of tabs as one part, in the shared stylesheet (FR-002)', function () {
    $tabs = [
        '.corex-admin__tab', '.corex-settings-tab', '.corex-email-app__tabs button', '.corex-data-models__tabs button',
        '.corex-notifications-screen__view', '.corex-flows-app__views button',
    ];
    $part = array_values(array_filter(
        admin_rules('plugins/corex-core/assets/css/corex-admin-shell.css'),
        static fn (array $rule): bool => str_contains($rule['selector'], '.corex-settings-tab') && str_contains($rule['body'], 'min-block-size'),
    ));

    expect($part)->toHaveCount(1);
    foreach ($tabs as $tab) {
        expect($part[0]['selector'])->toContain($tab);
    }
    expect($part[0]['body'])->toContain(
        'min-block-size: var(--corex-admin-touch-target)',
        'padding: 0 var(--corex-admin-space-sm)',
        'font-family: var(--corex-admin-font-display)',
        'font-size: var(--corex-admin-font-sm)',
        'font-weight: 600',
    );
});

it('marks a refused field on every screen, at rest, under the pointer and in focus (FR-002)', function () {
    $refused = array_values(array_filter(
        admin_rules('plugins/corex-core/assets/css/corex-admin-shell.css'),
        static fn (array $rule): bool => str_contains($rule['selector'], '[aria-invalid="true"]')
            && $rule['body'] === 'border-color: var(--corex-admin-error);',
    ));

    expect($refused)->toHaveCount(1)
        ->and($refused[0]['selector'])->toContain(':is(input, select, textarea)', ':hover', ':focus');
});

it('answers the greys and blues WordPress writes into the page (FR-002, FR-004)', function () {
    // Each is an ID or a tag and a class in WordPress's own sheets, so the general rule never reached it.
    $says = static fn (string $path, string $selector, string $declaration): array => array_filter(
        admin_rules($path),
        static fn (array $rule): bool => $rule['selector'] === $selector && str_contains($rule['body'], $declaration),
    );
    $shell = 'plugins/corex-core/assets/css/corex-admin-shell.css';
    $login = 'plugins/corex-core/assets/css/corex-admin-login.css';

    expect($says($shell, '.corex-admin p.description', 'color: var(--corex-admin-text-muted);'))->toHaveCount(1)
        ->and($says($login, 'body.login.corex-login :is(#nav, #backtoblog) a', 'color: var(--corex-admin-link);'))->toHaveCount(1)
        ->and($says($login, 'body.login.corex-login :is(#nav, #backtoblog) a:hover', 'color: var(--corex-admin-link-hover);'))->toHaveCount(1)
        ->and($says($login, 'body.login.corex-login .wp-tooltip__toggle', 'color: var(--corex-admin-text-muted);'))->toHaveCount(1);
});

it('writes a field at 16px on a phone, so an iPhone does not zoom into it (FR-002)', function () {
    $css = (string) file_get_contents(ThemeContract::root() . '/plugins/corex-core/assets/css/corex-admin-shell.css');
    $fields = array_values(array_filter(
        admin_rules('plugins/corex-core/assets/css/corex-admin-shell.css'),
        static fn (array $rule): bool => $rule['body'] === 'font-size: 1rem;' && str_contains($rule['selector'], 'textarea'),
    ));

    expect($fields)->toHaveCount(1)
        ->and($fields[0]['selector'])->toContain('input', 'select')
        // Twice, or WordPress's own field class (two classes, 13px from 600px up) wins on a phone held sideways.
        ->and($fields[0]['selector'])->toStartWith('.corex-admin.corex-admin ')
        ->and($css)->toMatch('/@media \(max-width: 782px\) \{[^@]*textarea[^{]*\{\s*font-size: 1rem;/');
});

it('gives a finger 44px on a choice of two or three views (FR-002)', function () {
    $css = (string) file_get_contents(ThemeContract::root() . '/plugins/corex-core/assets/css/corex-admin-shell.css');

    expect($css)->toMatch('/@media \(max-width: 782px\) \{\s*\.corex-admin \.corex-email-app__segmented button \{\s*min-block-size: var\(--corex-admin-touch-target\);/');
});

it('draws the Inbox views as the shared tabs, which are 44px and need no parts of their own (FR-002)', function () {
    $tabs = array_values(array_filter(
        admin_rules('plugins/corex-core/assets/css/corex-admin-shell.css'),
        static fn (array $rule): bool => str_contains($rule['selector'], '.corex-admin__tab,') && str_contains($rule['body'], 'min-block-size'),
    ));
    $screen = (string) file_get_contents(ThemeContract::root() . '/plugins/corex-config/src/Submissions/index.js');

    expect($tabs)->toHaveCount(1)
        ->and($tabs[0]['body'])->toContain('min-block-size: var(--corex-admin-touch-target)')
        ->and($screen)->toContain('className="corex-admin__tabs"')
        ->and(admin_rules_where(static fn (string $selector): bool => preg_match('/\.corex-inbox__views?\b/', $selector) === 1))->toBe([]);
});

it('tells the current tab from the others in forced colours, where every hidden line is drawn (FR-002)', function () {
    $css = (string) file_get_contents(ThemeContract::root() . '/plugins/corex-core/assets/css/corex-admin-shell.css');

    expect($css)->toMatch('/@media \(forced-colors: active\) \{\s*\.corex-admin :is\(\s*\.corex-admin__tab,[^{]*\{\s*border-block-end-color: Canvas;/')
        ->and($css)->toMatch('/\.corex-flows-app__views button\s*\)\.is-active \{\s*color: HighlightText;\s*forced-color-adjust: none;\s*background: Highlight;/');
});

it('keeps a removing button red while it waits (FR-002)', function () {
    $waiting = array_values(array_filter(
        admin_rules('plugins/corex-core/assets/css/corex-admin-shell.css'),
        static fn (array $rule): bool => str_contains($rule['selector'], '.button.corex-danger:is(:disabled, [aria-disabled="true"])')
            && str_contains($rule['selector'], '.button.corex-danger[data-corex-working]'),
    ));

    expect($waiting)->toHaveCount(1)
        ->and($waiting[0]['body'])->toContain(
            'color: var(--corex-admin-error) !important',
            'border-color: var(--corex-admin-error) !important',
        );
});

it('gives a select its own arrow back where the system takes the drawn one away (FR-002)', function (string $path, string $select) {
    $css = (string) file_get_contents(ThemeContract::root() . '/plugins/corex-core/assets/css/' . $path);

    expect($css)->toMatch('/@media \(forced-colors: active\) \{\s*' . preg_quote($select, '/') . ' \{\s*appearance: auto;/');
})->with([
    'the admin' => ['corex-admin-shell.css', '.corex-admin select'],
    'the sign-in page' => ['corex-admin-login.css', 'body.login.corex-login #language-switcher-locales'],
]);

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
