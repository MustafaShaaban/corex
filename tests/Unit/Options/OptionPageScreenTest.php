<?php

/**
 * Unit tests for how a client's option page is drawn, saved and given its assets (spec 133, US5: SC-006).
 *
 * @package Corex\Tests\Unit\Options
 */

declare(strict_types=1);

use Brain\Monkey\Functions;
use Corex\Access\AccessUserDirectory;
use Corex\Activity\ActivityEvent;
use Corex\Activity\ActivityRepository;
use Corex\Activity\ActivityService;
use Corex\Admin\AdminPage;
use Corex\Config\Options\OptionPage;
use Corex\Config\Options\OptionPageRegistry;
use Corex\Config\Options\OptionPageScreen;
use Corex\Config\Settings\FieldAssets;
use Corex\Config\Settings\SettingsActivity;
use Corex\Config\Settings\SettingsFormFactory;
use Corex\Config\Settings\SettingsStore;
use Corex\Security\Admin\AdminGuard;

const OPTION_PAGE_SECRET = 'STORED-SECRET-9XZ';

beforeEach(function () {
    $this->stored  = new ArrayObject();
    $this->enqueued = new ArrayObject();
    $this->events   = Mockery::mock(ActivityRepository::class);
    $this->events->shouldReceive('append')->andReturnUsing(fn (ActivityEvent $event): ActivityEvent => $event)->byDefault();

    foreach (['__', '_x', 'esc_html', 'esc_attr', 'esc_html__', 'esc_attr__', 'esc_url', 'esc_url_raw', 'wp_unslash', 'sanitize_text_field', 'sanitize_key', 'sanitize_email', 'wp_strip_all_tags'] as $same) {
        Functions\when($same)->returnArg();
    }
    Functions\when('apply_filters')->returnArg(2);
    Functions\when('current_user_can')->justReturn(true);
    Functions\when('get_current_user_id')->justReturn(7);
    Functions\when('wp_verify_nonce')->alias(static fn (string $nonce): bool => $nonce === 'good');
    Functions\when('wp_nonce_field')->justReturn('<nonce>');
    Functions\when('admin_url')->alias(static fn (string $path = ''): string => 'https://site.test/wp-admin/' . $path);
    Functions\when('get_option')->alias(fn (string $name, $default = false) => $this->stored[$name] ?? $default);
    Functions\when('update_option')->alias(function (string $name, $value): bool {
        $this->stored[$name] = $value;

        return true;
    });
    Functions\when('delete_option')->alias(function (string $name): bool {
        unset($this->stored[$name]);

        return true;
    });
    Functions\when('plugins_url')->returnArg();
    Functions\when('wp_enqueue_media')->alias(fn () => $this->enqueued->append('media library'));
    Functions\when('wp_enqueue_style')->alias(fn (string $handle) => $this->enqueued->append($handle));
    Functions\when('wp_enqueue_script')->alias(fn (string $handle) => $this->enqueued->append($handle));
    Functions\when('add_submenu_page')->alias(static fn (string $parent, string $title, string $label, string $cap, string $slug): string => 'hook_' . $slug);
    Functions\when('add_query_arg')->alias(static fn (string $key, string $value, string $url): string => $url . '&' . $key . '=' . $value);
    Functions\when('wp_safe_redirect')->alias(static function (string $to): never {
        throw new RuntimeException($to);
    });
    $this->request = [$_GET, $_POST];
});

afterEach(function () {
    [$_GET, $_POST] = $this->request;
});

/** @param list<array{key:string,label:string,type:string}> $fields */
function optionPageScreen(ActivityRepository $events, array $fields, string $parent = 'corex-settings'): array
{
    $page     = new OptionPage('shop', 'Shop', 'Shop', 'manage_options', $parent, $fields);
    $registry = new OptionPageRegistry();
    $registry->register($page);
    $people = Mockery::mock(AccessUserDirectory::class);
    $people->shouldReceive('displayName')->andReturn('Mona');
    $screen = new OptionPageScreen(
        $registry,
        new SettingsStore(),
        new AdminGuard(),
        new AdminPage(),
        new SettingsFormFactory(),
        new FieldAssets(),
        new SettingsActivity(new ActivityService($events), $people),
    );

    return [$screen, $page];
}

function drawnOptionPage(OptionPageScreen $screen, OptionPage $page): string
{
    ob_start();
    $screen->render($page);

    return (string) ob_get_clean();
}

/** Where a save leads: the redirect ends the request, which the stub does by throwing. */
function optionPageSave(OptionPageScreen $screen, array $posted): string
{
    $_POST = ['corex_optionpage' => 'shop', 'corex_optionpage_nonce' => 'good', ...$posted];
    try {
        $screen->maybeSave();
    } catch (RuntimeException $redirect) {
        return $redirect->getMessage();
    }

    return '';
}

$text   = ['key' => 'acme.tax', 'label' => 'Tax ID', 'type' => 'text'];
$secret = ['key' => 'acme.key', 'label' => 'Service key', 'type' => 'password'];
$media  = ['key' => 'acme.logo', 'label' => 'Logo', 'type' => 'media'];

it('SC-006 says a password is saved and never draws its value', function () use ($secret) {
    [$screen, $page] = optionPageScreen($this->events, [$secret]);
    expect(drawnOptionPage($screen, $page))->toContain('No value saved')->not->toContain('corex_remove_secret');

    $this->stored['corex_acme_key'] = OPTION_PAGE_SECRET;

    expect(drawnOptionPage($screen, $page))
        ->toContain('A value is saved')
        ->toContain('name="corex_remove_secret[]" value="acme.key"')
        ->not->toContain(OPTION_PAGE_SECRET);
});

it('SC-006 offers the removal without an empty note where the field says nothing of its effect', function () use ($secret) {
    $this->stored['corex_acme_key'] = OPTION_PAGE_SECRET;
    [$screen, $page] = optionPageScreen($this->events, [$secret]);

    expect(drawnOptionPage($screen, $page))->not->toContain('remove-effect');
});

it('SC-006 draws one section without tabs, a repeated heading or a description', function () use ($text) {
    [$screen, $page] = optionPageScreen($this->events, [$text]);
    $html = drawnOptionPage($screen, $page);

    expect($html)->toContain('name="acme_tax"')
        ->not->toContain('role="tablist"')
        ->not->toContain('role="tabpanel"')
        ->not->toContain('aria-labelledby="corex-tab-')
        ->not->toContain('<h2>')
        ->not->toContain('Configure this CoreX application surface.');
});

it('SC-006 returns to the page itself after a save, under any parent', function () use ($text) {
    // WordPress answers this address escaped for HTML.
    Functions\when('menu_page_url')->alias(static fn (string $slug, bool $show): string => 'https://site.test/wp-admin/edit.php?post_type=stock&#038;page=' . $slug);
    [$screen] = optionPageScreen($this->events, [$text], 'edit.php?post_type=stock');

    expect(optionPageSave($screen, ['acme_tax' => '42']))
        ->toBe('https://site.test/wp-admin/edit.php?post_type=stock&page=corex-page-shop&updated=1')
        ->and($this->stored['corex_acme_tax'])->toBe('42');
});

it('SC-006 says the save happened, once and only on that visit', function () use ($text) {
    [$screen, $page] = optionPageScreen($this->events, [$text]);
    $screen->menu();
    $screen->enqueue('hook_corex-page-shop');
    expect(drawnOptionPage($screen, $page))->not->toContain('Settings saved.');

    $_GET['updated'] = '1';
    $screen->enqueue('another_screen');
    expect(drawnOptionPage($screen, $page))->not->toContain('Settings saved.')
        ->and($_GET)->toHaveKey('updated');

    $screen->enqueue('hook_corex-page-shop');
    expect(drawnOptionPage($screen, $page))->toMatch('/role="status".*Settings saved\./s')->not->toContain('<p></p>')
        // WordPress would add its own notice from it on a page under Settings.
        ->and($_GET)->not->toHaveKey('updated');
});

it('SC-006 removes a saved secret named for removal, and records it', function () use ($secret, $text) {
    Functions\when('menu_page_url')->justReturn('https://site.test/wp-admin/admin.php?page=corex-page-shop');
    $this->stored['corex_acme_key']  = OPTION_PAGE_SECRET;
    $this->stored['corex_acme_tax']  = '42';
    $this->stored['corex_other_key'] = 'another page';
    $this->events->shouldReceive('append')->once()
        ->with(Mockery::on(static fn (ActivityEvent $event): bool => $event->kind === 'settings.secret_removed' && $event->targetId === 'acme.key'))
        ->andReturnUsing(static fn (ActivityEvent $event): ActivityEvent => $event);
    [$screen] = optionPageScreen($this->events, [$secret, $text]);

    optionPageSave($screen, ['acme_key' => 'typed too', 'corex_remove_secret' => ['acme.key', 'acme.tax', 'other.key']]);

    expect((array) $this->stored)->toBe(['corex_acme_tax' => '42', 'corex_other_key' => 'another page']);
});

it('SC-006 changes nothing on a wrong nonce', function () use ($secret) {
    $this->stored['corex_acme_key'] = OPTION_PAGE_SECRET;
    [$screen] = optionPageScreen($this->events, [$secret]);

    expect(optionPageSave($screen, ['corex_optionpage_nonce' => 'bad', 'corex_remove_secret' => ['acme.key']]))->toBe('')
        ->and($this->stored['corex_acme_key'])->toBe(OPTION_PAGE_SECRET);
});

it('SC-006 says that a refused save changed nothing', function () use ($text) {
    [$screen, $page] = optionPageScreen($this->events, [$text]);

    optionPageSave($screen, ['corex_optionpage_nonce' => 'bad', 'acme_tax' => '42']);

    expect(drawnOptionPage($screen, $page))->toMatch('/role="alert".*This change could not be saved/s');
});

it('SC-006 calls an empty image field an image, not a logo', function () use ($media) {
    [$screen, $page] = optionPageScreen($this->events, [$media]);

    expect(drawnOptionPage($screen, $page))->toContain('No image selected')->not->toContain('No logo set');
});

it('SC-006 loads what a media field and a secret need, only on a page that has one', function () use ($text, $secret, $media) {
    $loads = function (array $field, string $hook = 'hook_corex-page-shop'): array {
        [$screen] = optionPageScreen($this->events, [$field]);
        $screen->menu();
        $this->enqueued->exchangeArray([]);
        $screen->enqueue($hook);

        return (array) $this->enqueued;
    };

    expect($loads($text))->toBe([])
        ->and($loads($secret))->toBe(['corex-fields'])
        ->and($loads($media))->toBe(['corex-fields', 'media library', 'corex-media-field'])
        ->and($loads($media, 'index.php'))->toBe([]);
});
