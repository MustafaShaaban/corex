<?php

/**
 * @package Corex\Media
 */

declare(strict_types=1);

namespace Corex\Media;

defined('ABSPATH') || exit;

use Corex\Access\AbilityCheck;
use Corex\Activity\ActivityRepository;
use Corex\Activity\ActivityService;
use Corex\Container\ContainerInterface;
use Corex\Foundation\ServiceProvider;
use Corex\Jobs\JobRepository;
use Corex\Jobs\JobService;
use Corex\Media\Conversion\MediaConversionController;
use Corex\Media\Conversion\MediaConversionPanel;
use Corex\Media\Conversion\MediaConversionRuns;
use Corex\Media\Conversion\MediaConversionService;
use Corex\Support\Config\ConfigInterface;

/**
 * The optional Corex Media add-on (spec 048; settings + regeneration spec 061): converts uploads
 * to WebP when the server supports it (original preserved), exposes the {@see MediaImage} helper +
 * an advisory image-support probe, and registers the `wp corex media regenerate-webp` command. The
 * conversion respects {@see MediaSettings} (enable/quality/per-format) read from Config. Self-gating
 * (Principle IX) — with no GD/Imagick/WebP it adds no conversion and the helper degrades to `<img>`.
 */
final class MediaServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->container->singleton(PictureRenderer::class, static fn (): PictureRenderer => new PictureRenderer());
        $this->container->singleton(
            MediaImage::class,
            static fn (ContainerInterface $c): MediaImage => new MediaImage($c->make(PictureRenderer::class)),
        );
    }

    public function boot(): void
    {
        $capability = ImageCapability::detect();
        $settings   = MediaSettings::fromConfig($this->container->make(ConfigInterface::class));

        // Advisory image-support probe → Site Health + `wp corex doctor` (spec 036 seam).
        add_filter('corex_health_probes', static function (array $probes) use ($capability): array {
            $probes[] = new MediaImageProbe($capability);

            return $probes;
        });

        // Live server-support summary for the CoreX Media settings panel (decoupled seam — corex-config
        // reads this filter and never hard-depends on this add-on).
        add_filter('corex_media_support_summary', static fn (): string => (new MediaSupport($capability))->summary());
        add_filter('corex_media_can_write_webp', static fn (): bool => (new MediaSupport($capability))->canWriteWebp());

        // Frontend delivery seam (spec 061): any block holding an image URL can opt into optimized
        // <picture> output via this filter, without depending on corex-media. Returns the given
        // fallback markup unchanged when there is no WebP sibling.
        $mediaImage = $this->container->make(MediaImage::class);
        add_filter('corex_media_optimize_image', static function ($fallback, array $args = []) use ($mediaImage) {
            $url = (string) ($args['url'] ?? '');
            if ($url === '') {
                return $fallback;
            }

            // Printed from an attachment: that <img> has its sizes and its priority already (spec 136, FR-052).
            $attachment = (int) ($args['attachment'] ?? 0);
            if ($attachment > 0) {
                return $mediaImage->around((string) $fallback, $attachment, $url);
            }

            $opts = ['class' => (string) ($args['class'] ?? ''), 'lcp' => ! empty($args['lcp'])];
            if (isset($args['loading'])) {
                $opts['loading'] = (string) $args['loading'];
            }

            $html = $mediaImage->pictureForUrl($url, (string) ($args['alt'] ?? ''), $opts);

            return $html !== '' ? $html : $fallback;
        }, 10, 2);

        // CLI: backfill (regenerate-webp) + safe cleanup (reset-webp) for existing uploads (spec 061/062).
        // On `cli_init` — WP-CLI's hook for adding commands, fired on `init` and only under WP-CLI —
        // because the definitions translate their help text, and doing that here, on
        // `plugins_loaded`, loads the `corex` text domain too early (DECISIONS #235).
        add_action('cli_init', function () use ($capability, $settings): void {
            \WP_CLI::add_command(
                'corex media regenerate-webp',
                static function (array $args, array $assoc) use ($capability, $settings): void {
                    (new MediaCommand($capability, $settings))($args, $assoc);
                },
                $this->regenerateWebpCommandDefinition(),
            );
            \WP_CLI::add_command(
                'corex media reset-webp',
                static function (array $args, array $assoc): void {
                    (new WebpResetCommand())($args, $assoc);
                },
                $this->resetWebpCommandDefinition(),
            );
        });

        // Clean up tracked derivatives when an attachment is deleted (never touch untracked files).
        add_action('delete_attachment', static function ($attachmentId): void {
            (new WebpResetCommand())->forgetAttachment((int) $attachmentId);
        });

        $converter = new WebpConverter($settings->quality);
        $source    = new WpMediaRegenerationSource(
            new WebpRegenerator($capability, $settings),
            $converter,
            $capability,
            $settings,
        );
        $runs = new MediaConversionRuns(
            $this->container->has(ActivityRepository::class) ? $this->container->make(ActivityService::class) : null,
        );

        // "Convert existing library" on Settings > Media (spec 119, US-SET-06). Offered whether or
        // not conversion is on, so the page can say why it cannot run. The jobs store is bound by
        // corex-config; without it there is nothing to run the conversion with. (`has()` answers
        // true for any class, so the interface is what is asked about.)
        if ($this->container->has(JobRepository::class)) {
            $conversion = $this->container->instance(
                MediaConversionService::class,
                new MediaConversionService($this->container->make(JobService::class), $runs, $source, $capability, $settings),
            );
            (new MediaConversionController($conversion, $this->container->make(AbilityCheck::class)))->register();
            (new MediaConversionPanel($conversion))->register();
        }

        if (! $capability->canWebp() || ! $settings->enabled) {
            return; // graceful: nothing to do when the server can't, or the operator turned it off
        }

        // Register the bounded WebP-regeneration job so Settings > Media can backfill existing
        // uploads in resumable batches (spec 068 T200, spec 119).
        $this->container->make(\Corex\Jobs\JobHandlerRegistry::class)->register(new MediaRegenerationJob($source, $runs));

        add_filter('wp_generate_attachment_metadata', static function ($metadata, $attachmentId) use ($converter, $capability, $settings) {
            $id   = (int) $attachmentId;
            $file = (string) get_attached_file($id);
            $mime = (string) get_post_mime_type($id);
            $plan = ConversionPlan::for($file, $mime, $capability, $settings);

            if ($plan->convert && $converter->convert($plan, $mime)) {
                // Measure the derivative + apply the activation gate (spec 062), and track the result so
                // delivery can decide whether to serve it and reset-webp knows it is CoreX-generated.
                $meta = WebpMeta::measure($file, $plan->outputPath, $settings->quality, $settings->minSaving);
                // WordPress takes one level of slashes off a meta value on its way in, and each
                // separator of a path on a Windows host is one.
                update_post_meta($id, WebpMeta::META_KEY, wp_slash($meta->toArray()));
            }

            return $metadata; // unchanged — the WebP is a sibling; WP's own sizes are untouched
        }, 20, 2);
    }

    /**
     * @return array{shortdesc: string, synopsis: list<array{type: string, name: string, optional: bool, description: string}>}
     */
    private function regenerateWebpCommandDefinition(): array
    {
        return [
            'shortdesc' => __('Backfill WebP siblings for existing uploads.', 'corex'),
            'synopsis' => [
                $this->commandArg('flag', 'dry-run', __('Report what would be converted without writing anything.', 'corex')),
                $this->commandArg('assoc', 'limit', __('Process at most N attachments (0 = all). Default: 0.', 'corex')),
                $this->commandArg('assoc', 'attachment', __('Only this attachment ID.', 'corex')),
            ],
        ];
    }

    /**
     * @return array{shortdesc: string, synopsis: list<array{type: string, name: string, optional: bool, description: string}>}
     */
    private function resetWebpCommandDefinition(): array
    {
        return [
            'shortdesc' => __('Safely remove CoreX-generated WebP derivatives.', 'corex'),
            'synopsis' => [
                $this->commandArg('flag', 'dry-run', __('Report what would be deleted without removing anything.', 'corex')),
                $this->commandArg('flag', 'all', __('Process all attachments with a tracked derivative.', 'corex')),
                $this->commandArg('assoc', 'attachment', __('Only this attachment.', 'corex')),
                $this->commandArg('assoc', 'limit', __('Process at most N (0 = all). Default: 0.', 'corex')),
            ],
        ];
    }

    /**
     * Only the description is translatable. The name carries the literal flag syntax WP-CLI parses
     * into the synopsis, so translating it would break argument handling in every non-English locale.
     *
     * @return array{type: string, name: string, optional: bool, description: string}
     */
    private function commandArg(string $type, string $name, string $description): array
    {
        return [
            'type' => $type,
            'name' => $name,
            'optional' => true,
            'description' => $description,
        ];
    }
}
