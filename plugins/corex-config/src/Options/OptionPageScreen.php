<?php

/**
 * @package Corex\Config
 */

declare(strict_types=1);

namespace Corex\Config\Options;

defined('ABSPATH') || exit;

use Corex\Admin\AdminPage;
use Corex\Config\Settings\FieldAssets;
use Corex\Config\Settings\FieldState;
use Corex\Config\Settings\SettingsActivity;
use Corex\Config\Settings\SettingsFormFactory;
use Corex\Config\Settings\SettingsSaver;
use Corex\Config\Settings\SettingsStore;
use Corex\Security\Admin\AdminGuard;

/**
 * Renders + persists every registered {@see OptionPage}. For each page it adds the admin menu (top
 * level or a submenu of its parent), renders the form with the shared spec-032 `SettingsForm`
 * controls, and saves on submit — verifying the page's **capability** and a **per-page nonce**, and
 * sanitising each value by its field type (Principle VII). A thin boundary: the page metadata +
 * form rendering are the unit-tested pure pieces (spec 039).
 */
final class OptionPageScreen
{
    /** @var array<string,OptionPage> WordPress's hook for a page => the page */
    private array $hooks = [];

    private bool $justSaved = false;

    private bool $refused = false;

    public function __construct(
        private readonly OptionPageRegistry $registry,
        private readonly SettingsStore $store,
        private readonly AdminGuard $guard,
        private readonly AdminPage $page,
        private readonly SettingsFormFactory $forms,
        private readonly FieldAssets $assets,
        private readonly SettingsActivity $activity,
    ) {
    }

    public function register(): void
    {
        add_action('admin_menu', [$this, 'menu']);
        add_action('admin_init', [$this, 'maybeSave']);
        add_action('admin_enqueue_scripts', [$this, 'enqueue']);
    }

    public function menu(): void
    {
        foreach ($this->registry->all() as $page) {
            $slug     = $this->menuSlug($page);
            $callback = function () use ($page): void {
                $this->render($page);
            };

            if ($page->parent() === '') {
                $hook = add_menu_page($page->title(), $page->menuLabel(), $page->capability(), $slug, $callback);
            } else {
                $hook = add_submenu_page($page->parent(), $page->title(), $page->menuLabel(), $page->capability(), $slug, $callback);
            }

            // False for a person who may not open the page.
            if (is_string($hook)) {
                $this->hooks[$hook] = $page;
            }
        }
    }

    public function enqueue(string $hook): void
    {
        $page = $this->hooks[$hook] ?? null;
        if ($page === null) {
            return;
        }

        // Taken out of the request: on a page under Settings, WordPress would add its own notice from it.
        $this->justSaved = ($_GET['updated'] ?? '') === '1';
        unset($_GET['updated']);

        $types = array_column($this->fields($page), 'type');
        if (array_intersect(['media', 'password'], $types) !== []) {
            $this->assets->style();
        }
        if (in_array('media', $types, true)) {
            $this->assets->mediaPicker();
        }
    }

    public function render(OptionPage $page): void
    {
        if (! $this->guard->authorized($page->capability())) {
            echo $this->page->permissionDenied('option-page');

            return;
        }

        $nonce = wp_nonce_field('corex_optionpage_' . $page->slug(), 'corex_optionpage_nonce', true, false)
            . sprintf('<input type="hidden" name="corex_optionpage" value="%s" />', esc_attr($page->slug()));

        $fields = $this->fields($page);

        echo $this->page->open('option-page', $page->title())
            . $this->outcome()
            . $this->forms->make($page)->render(fn (string $key): FieldState => $this->state($key, $fields[$key]['type'] ?? 'text'), $nonce)
            . $this->page->close();
    }

    public function maybeSave(): void
    {
        if (empty($_POST['corex_optionpage'])) {
            return;
        }

        $slug = sanitize_key(wp_unslash($_POST['corex_optionpage']));
        $page = $this->registry->find($slug);

        if ($page === null) {
            return;
        }

        if (! $this->guard->verifiedPost(
            'corex_optionpage_nonce',
            'corex_optionpage_' . $slug,
            $page->capability(),
        )) {
            $this->refused = true;

            return;
        }

        $toRemove = array_map('strval', array_filter((array) wp_unslash($_POST[SettingsSaver::REMOVE] ?? []), 'is_scalar'));

        foreach ($this->fields($page) as $key => $field) {
            if ($field['type'] === 'password' && in_array($key, $toRemove, true)) {
                $this->removeSecret($key, $field['label']);

                continue;
            }

            $name = str_replace('.', '_', $key);

            if (! isset($_POST[$name])) {
                if ($field['type'] === 'checkbox') {
                    $this->store->save($key, '');
                }

                continue;
            }

            $sanitized = $this->sanitize($field['type'], wp_unslash($_POST[$name]));

            if ($field['type'] === 'password' && $sanitized === '') {
                continue;
            }

            $this->store->save($key, $sanitized);
        }

        wp_safe_redirect(add_query_arg('updated', '1', $this->address($page)));
        exit;
    }

    /** What became of the save this visit follows, if there was one. */
    private function outcome(): string
    {
        if ($this->refused) {
            return $this->page->state('error', __('This change could not be saved: the page was open too long, or you may not change these settings. Open the screen again and save from there.', 'corex'), '');
        }

        return $this->justSaved ? $this->page->state('success', __('Settings saved.', 'corex'), '') : '';
    }

    private function menuSlug(OptionPage $page): string
    {
        return 'corex-page-' . $page->slug();
    }

    /** Where the page is, under whatever parent; WordPress answers it escaped for HTML. */
    private function address(OptionPage $page): string
    {
        return html_entity_decode(menu_page_url($this->menuSlug($page), false), ENT_QUOTES) ?: admin_url();
    }

    /** @return array<string,array{label:string,type:string,options?:array<string,string>}> key => field */
    private function fields(OptionPage $page): array
    {
        return array_merge(...array_values(array_column($page->sections(), 'fields')));
    }

    /** What a field shows: its stored value, or for a password only whether one is stored. */
    private function state(string $key, string $type): FieldState
    {
        $stored = $this->store->get($key);

        return $type === 'password' ? new FieldState('', '', secretSaved: $stored !== '') : FieldState::plain($stored);
    }

    private function removeSecret(string $key, string $label): void
    {
        if ($this->store->get($key) === '') {
            return;
        }

        $this->store->delete($key);
        $this->activity->secretRemoved(get_current_user_id(), $key, $label);
    }

    /**
     * @param mixed $value
     */
    private function sanitize(string $type, $value): string
    {
        return match ($type) {
            'email'         => sanitize_email((string) $value),
            'url', 'media'  => esc_url_raw((string) $value),
            'checkbox'      => $value ? '1' : '',
            default         => sanitize_text_field((string) $value),
        };
    }
}
