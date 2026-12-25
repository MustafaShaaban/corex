---
title: Custom option pages
description: Add a secured admin settings page with one declaration — fields, menu, and save handled for you.
---

Need your own admin settings page? Declare an **`OptionPage`** — a title, where it sits in the menu, who may
see it, and a list of fields — register it, and Corex renders a secured, token-styled form and persists the
values. You write no form HTML, no nonce handling, and no save loop (spec 039).

## Declare a page

```php
use Corex\Config\Options\OptionPage;

$page = new OptionPage(
    slug: 'billing',
    title: 'Billing',
    menuLabel: 'Billing',
    capability: 'manage_options',
    parent: 'corex-settings',          // '' for a top-level menu
    fields: [
        ['key' => 'billing.tax_id',       'label' => 'Tax ID',       'type' => 'text'],
        ['key' => 'billing.invoice_logo', 'label' => 'Invoice logo', 'type' => 'media'],
        ['key' => 'billing.mode',         'label' => 'Mode',         'type' => 'select',
            'options' => ['draft' => 'Draft', 'live' => 'Live']],
        ['key' => 'billing.enabled',      'label' => 'Enabled',      'type' => 'checkbox'],
    ],
);
```

## Register it

In a service provider's `boot()`:

```php
$container->make(Corex\Config\Options\OptionPageRegistry::class)->register($page);
```

That's it: the page appears in the admin under its parent (or as a top-level menu). Each field renders with the
same control as **CoreX, Settings**: text/email/url/password inputs, a **media picker**, selects, and
checkboxes. Saving verifies the page's **capability** and a **per-page nonce**, sanitises each value by its type,
stores it, and brings the person back to the same page with the notice "Settings saved."

The page is drawn in the frame of the CoreX screens: the list of screens, the bar with the search and the
notifications, and the page's title. The frame's styles and scripts come with it, in light and in dark. There is
nothing to enqueue, for the media picker either.

## Where a page stands in the CoreX menu

The CoreX screens show a list of screens at their side, in the groups Work, Insights, Site and Account (Overview
stands first, alone). A page you add under `corex-settings`, with an `OptionPage` or with `add_submenu_page()`,
appears there under **More**, with a neutral icon and its menu label. The filter `corex_admin_screens` places it
somewhere else.

The filter takes and returns a list keyed by page slug. Each entry has all three of:

| Key | Value |
|---|---|
| `group` | `work`, `insights`, `site`, `account` or `more` |
| `icon` | `overview`, `submissions`, `forms`, `mail`, `data`, `blog`, `assistant`, `insights`, `notifications`, `security`, `releases`, `setup`, `addons`, `access`, `settings`, `guides` or `option-page` (the neutral one) |
| `order` | A whole number (an `int`, not a string). CoreX's own screens use 10, 20, 30 and so on within each group. |

An entry with a missing or unknown value is treated as if it were not there: the page is under More.

A client's page, placed after CoreX's own screens in Work:

```php
add_action('admin_menu', static function (): void {
    add_submenu_page('corex-settings', 'Bookings', 'Bookings', 'manage_options', 'acme-bookings', 'acme_render_bookings');
}, 20);

add_filter('corex_admin_screens', static function (array $screens): array {
    $screens['acme-bookings'] = ['group' => 'work', 'icon' => 'data', 'order' => 70];

    return $screens;
});
```

The slug of an `OptionPage` in the menu is `corex-page-` followed by its own slug, so the `billing` page above is
`corex-page-billing`.

The filter only arranges. It cannot add a screen, and it cannot show one the person may not open: register the page
with WordPress, with the capability it needs, as usual. Overview cannot be moved. WordPress's own menu is not
regrouped by it.

The list is part of the frame CoreX draws round its screens, which an `OptionPage` has. A page you render yourself
is listed there too. It stays a plain WordPress page, with its help tabs, until it draws the frame.

## Draw a page of your own in the frame

Ask the container for `Corex\Admin\AdminPage`, print what `open()` returns, then your content, then what `close()`
returns. This is the callback of the Bookings page above:

```php
use Corex\Admin\AdminPage;
use Corex\Support\Facades\Corex;

function acme_render_bookings(): void
{
    $page = Corex::make(AdminPage::class);

    echo $page->open(
        section: 'acme-bookings',
        title: 'Bookings',
        description: 'What was booked, newest first.',
    );

    echo '<section class="corex-surface"><h2>This week</h2><p>Nothing is booked.</p></section>';

    echo $page->close();
}
```

`section` is the page's own slug, and `title` is its heading, so do not print an `<h1>` of your own. Both methods
return HTML that is ready to print: `open()` escapes the texts you give it. What you print between them is yours to
escape. Opening the frame loads its styles and scripts, whatever the page's slug and whatever menu it is under.

## Add results to the search

The search in the bar of every CoreX screen opens WordPress's command palette. The palette lists the pages of the
menu by itself, yours included. The filter `corex_admin_search_results` adds what is inside a page:

```php
add_filter('corex_admin_search_results', static function (array $found, string $query): array {
    if (! current_user_can('manage_options')) {
        return $found;
    }

    foreach (acme_bookings_named($query) as $booking) {
        $found[] = [
            'id'    => 'acme-booking-' . $booking->id,
            'label' => 'Bookings > ' . $booking->customer,
            'url'   => admin_url('admin.php?page=acme-bookings&booking=' . $booking->id),
        ];
    }

    return $found;
}, 10, 2);
```

`$query` is what was typed, two characters or more. An entry needs all three texts, or it is left out. CoreX shows what
the filter returns as it is, so check what the person may open, as above. Give each entry an `id` of its own.

## Read the values

Field keys are ordinary `Config` dot-keys, so anywhere in your app:

```php
$taxId = $config->get('billing.tax_id');
```

`password` fields are write-only in the UI: they save, but the page never shows the value again. It says that a
secret is saved. An empty field keeps the saved one, and the page has a control to remove it.

## Scaffold one from the CLI

```bash
wp corex make:option-page Billing
```

writes an `OptionPage` definition (`App\Options\Billing`) with an example field, ready to register and extend —
like the other `make:*` generators.

## How it's built

An `OptionPage` is a `FieldSections` — the same seam the built-in settings screen uses — so the one
`SettingsForm` (per-type controls) and the one save loop render and persist either, with **no duplicated form
code**. The page value + registry are pure and unit-tested; the screen + the WP-CLI command are thin boundaries
(cap + nonce + sanitise on save; output escaped per type).

## See also

- [Settings & feature flags](./configuration.md) — the built-in settings the same controls power.
- [The CLI](./cli.md) — the `make:*` generators.
