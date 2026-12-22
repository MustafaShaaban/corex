<?php

/**
 * WCAG contrast and focus-pair evidence contracts for Spec 057.
 *
 * @package Corex\Tests\Unit\Theme
 */

declare(strict_types=1);

use Corex\Tests\Support\ThemeContract;

it('defines unique light and dark evidence pairs with the required thresholds', function () {
    $pairs = ThemeContract::json(
        'tests/Fixtures/Theme/contrast-focus-matrix.json',
    )['pairs'];
    $ids = array_column($pairs, 'id');

    expect(array_values(array_unique($ids)))->toHaveCount(count($pairs));

    foreach ($pairs as $pair) {
        expect($pair)->toHaveKeys(['id', 'mode', 'foreground', 'background', 'kind', 'threshold'])
            ->and($pair['mode'])->toBeIn(['light', 'dark'])
            ->and($pair['kind'])->toBeIn(['normal-text', 'large-text', 'non-text', 'focus'])
            ->and((float) $pair['threshold'])->toBe(
                in_array($pair['kind'], ['normal-text'], true) ? 4.5 : 3.0,
            );
    }
});

// Spec 134, FR-006: the pairs the theme draws in graphite and brass, in both modes.
it('holds the brass button, both bands, selected text and the field edge, in both modes', function () {
    $pairs = ThemeContract::json('tests/Fixtures/Theme/contrast-focus-matrix.json')['pairs'];
    $held = array_map(
        static fn (array $pair): string => sprintf('%s %s on %s', $pair['mode'], $pair['foreground'], $pair['background']),
        $pairs,
    );
    $required = [
        'custom.onAccent on accent',                // the label on the brass button, text on the brass band
        'custom.onAccent on custom.accentHover',    // the label on the brass button, on hover
        'custom.bandInk on custom.band',            // text on the dark band
        'custom.bandInkSoft on custom.band',
        'custom.bandLink on custom.band',
        'custom.onAccent on custom.bandAccent',     // the brass button on the dark band
        'selection-text on selection',              // selected text
        'border on surface',                        // a field's edge
        'primary on surface-strong',                // the focus ring on the corporate header's top bar
        // Spec 134, FR-013, DECISIONS #642: the brass band's graphite button, at rest and on hover.
        'custom.onAccent on accent',
        'custom.bandInk on custom.onAccent',
        'custom.bandRaised on accent',
        'custom.bandInk on custom.bandRaised',
        'custom.band on custom.bandAccent',         // the dark band's button label, the band's own graphite
        'accent on custom.onAccent',                // selected text on the brass band
        'selection-text on custom.bandAccent',      // selected text on the dark band
        'custom.bandLink on custom.bandRaised',     // a link in a card on the dark band
    ];
    $missing = [];

    foreach (['light', 'dark'] as $mode) {
        foreach ($required as $pair) {
            if (! in_array($mode . ' ' . $pair, $held, true)) {
                $missing[] = $mode . ' ' . $pair;
            }
        }
    }

    expect($missing)->toBe([]);
});

it('meets every light and dark contrast and focus pairing', function () {
    // The palette and the custom colours (spec 134, FR-006): the brass button's label, the bands.
    $light = ThemeContract::colours(ThemeContract::json('theme/theme.json'));
    $dark = ThemeContract::colours(ThemeContract::json('theme/styles/dark.json'));
    $pairs = ThemeContract::json(
        'tests/Fixtures/Theme/contrast-focus-matrix.json',
    )['pairs'];
    $violations = [];

    foreach ($pairs as $pair) {
        $palette = $pair['mode'] === 'dark' ? $dark : $light;
        $foreground = $palette[$pair['foreground']] ?? null;
        $background = $palette[$pair['background']] ?? null;

        if ($foreground === null || $background === null) {
            $violations[] = sprintf(
                '%s missing %s',
                $pair['id'],
                implode(', ', array_filter([
                    $foreground === null ? $pair['foreground'] : null,
                    $background === null ? $pair['background'] : null,
                ])),
            );
            continue;
        }

        $ratio = ThemeContract::contrastRatio($foreground, $background);

        if ($ratio < (float) $pair['threshold']) {
            $violations[] = sprintf(
                '%s %.2f:1 < %.1f:1',
                $pair['id'],
                $ratio,
                $pair['threshold'],
            );
        }
    }

    expect($violations)->toBe([]);
});

/**
 * The admin's own tokens (spec 116, US-NFR-01): the pairs above are the front-end theme's, and
 * the admin paints every CoreX screen from a different set. A token change that breaks a pair
 * fails here, before any browser opens. A known failure is listed with the story that fixes it;
 * one that passes again fails too, so the list only shrinks.
 */
it('meets every admin token contrast and focus pairing, dark and light', function () {
    $matrix = ThemeContract::json('tests/Fixtures/Theme/admin-contrast-matrix.json');
    $palettes = ThemeContract::adminPalettes();
    $known = array_column($matrix['knownFailures'], null, 'id');
    $violations = [];
    $stale = [];

    foreach ($matrix['pairs'] as $pair) {
        $palette = $palettes[$pair['mode']];
        $foreground = $palette[$pair['foreground']] ?? null;
        $background = $palette[$pair['background']] ?? null;

        if ($foreground === null || $background === null) {
            $violations[] = sprintf('%s: a token is missing from the %s block', $pair['id'], $pair['mode']);
            continue;
        }

        $ratio = ThemeContract::contrastRatio($foreground, $background);
        $fails = $ratio < (float) $pair['threshold'];

        if ($fails && ! isset($known[$pair['id']])) {
            $violations[] = sprintf(
                '%s: %s on %s is %.2f:1, below %.1f:1',
                $pair['id'],
                $foreground,
                $background,
                $ratio,
                $pair['threshold'],
            );
        }

        if (! $fails && isset($known[$pair['id']])) {
            $stale[] = sprintf('%s now passes (%.2f:1): remove it from knownFailures', $pair['id'], $ratio);
        }
    }

    expect($violations)->toBe([])
        ->and($stale)->toBe([]);
});

// Spec 133, FR-004: the pairs the admin is drawn in, so none can leave the matrix unseen.
it('holds the field edge, the chart line, the link and the rail\'s own pairs, in both modes', function () {
    $held = array_map(
        static fn (array $pair): string => sprintf('%s %s on %s', $pair['mode'], $pair['foreground'], $pair['background']),
        ThemeContract::json('tests/Fixtures/Theme/admin-contrast-matrix.json')['pairs'],
    );
    $required = [
        'action-ink on action',         // a primary button's label, at rest and on hover
        'action-ink on action-hover',
        'link on canvas',               // what a brass word became, on the page and on a card
        'link on surface-raised',
        'link-hover on surface-raised',
        'field-edge on canvas',         // a field on the page and in a card
        'field-edge on surface-raised',
        'field-edge on surface-alt',    // a locked field's own ground
        'chart on canvas',              // the line under a current tab
        'chart on surface-raised',
        'chart on track',               // a bar on its track
        'focus on canvas',
        'focus on surface-raised',
        'rail-text on rail',            // the rail is dark in both modes: it has a focus of its own
        'rail-label on rail',
        'rail-strong on rail-on',
        'rail-focus on rail',
        'rail-focus on rail-on',
    ];
    $missing = [];

    foreach (['dark', 'light'] as $mode) {
        foreach ($required as $pair) {
            if (! in_array($mode . ' ' . $pair, $held, true)) {
                $missing[] = $mode . ' ' . $pair;
            }
        }
    }

    expect($missing)->toBe([]);
});

it('knows why brass is no ink and the page\'s focus is no focus for the rail (FR-004)', function () {
    $light = ThemeContract::adminPalettes()['light'];
    $under = static fn (string $foreground, string $background): bool
        => ThemeContract::contrastRatio($light[$foreground], $light[$background]) < 3.0;

    // Each is what a screen did before: a brass word on the light page, a brass bar on the light
    // track, the light page's focus ring on the dark rail, and a plain line as a field's edge.
    expect($under('action', 'canvas'))->toBeTrue()
        ->and($under('action', 'surface-raised'))->toBeTrue()
        ->and($under('action', 'track'))->toBeTrue()
        ->and($under('focus', 'rail'))->toBeTrue()
        ->and($under('border-strong', 'canvas'))->toBeTrue();
});

it('lists each known admin contrast failure with its date and story', function () {
    $matrix = ThemeContract::json('tests/Fixtures/Theme/admin-contrast-matrix.json');
    $ids = array_column($matrix['pairs'], 'id');

    expect($matrix['knownFailures'])->toBeArray();

    foreach ($matrix['knownFailures'] as $entry) {
        expect($entry)->toHaveKeys(['id', 'since', 'story', 'note'])
            ->and($ids)->toContain($entry['id'])
            ->and($entry['since'])->toMatch('/^\d{4}-\d{2}-\d{2}$/')
            ->and($entry['story'])->toMatch('/^US-[A-Z]+-\d+$/');
    }
});

it('gives the system appearance and a pinned light appearance the same light colours', function () {
    $palettes = ThemeContract::adminPalettes();
    $differ = [];

    foreach ($palettes['light'] as $token => $value) {
        if (($palettes['light-pinned'][$token] ?? null) !== $value) {
            $differ[] = sprintf('%s: %s by the system, %s pinned', $token, $value, $palettes['light-pinned'][$token] ?? 'missing');
        }
    }

    expect($palettes['light'])->not->toBe([])
        ->and($differ)->toBe([]);
});
