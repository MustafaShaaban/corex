<?php

/**
 * Removing what Email Studio keeps of one attempt, in WordPress (spec 105, FR-011).
 *
 * A record's payload is one serialized value, so an attempt is found by looking for its id
 * inside it. Against real WordPress because that search is the database's: it has to find the
 * attempt, the attempt made again from it and the captured copy, and nothing that merely
 * resembles them.
 *
 * @package Corex\Tests\Integration\Email
 */

declare(strict_types=1);

use Corex\Email\Capture\CapturedEmailRepository;
use Corex\Email\Delivery\DeliveryPolicy;
use Corex\Email\Delivery\EmailAttempt;
use Corex\Email\Delivery\EmailAttemptRepository;
use Corex\Email\Message\EmailMessage;
use Corex\Email\Driver\MailDriver;
use Corex\Email\Studio\EmailDeliveryContext;
use Corex\Email\Studio\EmailStudioService;
use Corex\Email\Studio\EmailTemplateService;
use Corex\Email\Studio\WpEmailStudioStore;
use Corex\Mail\MailResult;

beforeEach(function () {
    if (! class_exists(WpEmailStudioStore::class)) {
        $this->markTestSkipped('The email add-on is not installed.');
    }
    $this->store = new WpEmailStudioStore();
    if (! post_type_exists(WpEmailStudioStore::POST_TYPE)) {
        $this->store->registerPostType();
    }
    $this->made = [];
});

afterEach(function () {
    foreach ($this->made ?? [] as $id) {
        wp_delete_post($id, true);
    }
});

it('removes an attempt, the attempt made again from it and their captured copies, and nothing else', function () {
    $attempt = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    $again = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    $other = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    $record = fn (string $type, string $slug, array $payload): int => $this->made[] = $this->store->create($type, $slug, 'Re: your message', 0, $payload);

    $first = $record('email_attempt', $attempt, ['attempt_id' => $attempt, 'uuid' => $attempt, 'subject' => 'Re: your message']);
    $resent = $record('email_attempt', $again, ['attempt_id' => $again, 'uuid' => $again, 'parent_attempt_id' => $attempt]);
    $captured = $record('captured_email', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', ['attempt_id' => $attempt, 'to' => ['salma@example.com'], 'body' => 'Thank you, Salma.']);
    // Another submission's attempt, whose subject happens to quote the first one's id.
    $unrelated = $record('email_attempt', $other, ['attempt_id' => $other, 'uuid' => $other, 'subject' => 'About ' . $attempt]);
    // And a template, which is not about an attempt at all.
    $template = $record('template', 'welcome', ['html_body' => 'See ' . $attempt]);

    $removed = $this->store->forgetAttempt($attempt);

    expect($removed)->toBe(3)
        ->and(get_post($first))->toBeNull()
        ->and(get_post($resent))->toBeNull()
        ->and(get_post($captured))->toBeNull()
        ->and(get_post($unrelated))->not->toBeNull()
        ->and(get_post($template))->not->toBeNull()
        ->and($this->store->forgetAttempt($attempt))->toBe(0);
});

it('FR-011, FR-024b: removes the attempt of every person one email went to, and no other request', function () {
    $uuid = static fn (string $digit): string => sprintf('%1$s-%2$s-4%3$s-8%3$s-%4$s', str_repeat($digit, 8), str_repeat($digit, 4), str_repeat($digit, 3), str_repeat($digit, 12));
    $attempt = fn (string $id, string $request, array $more = []): int => $this->made[] = $this->store->create('email_attempt', $id, 'New enquiry', 0, [
        'attempt_id' => $id, 'uuid' => $id, 'request_id' => $request, ...$more,
    ]);
    $capture = fn (string $id, string $of): int => $this->made[] = $this->store->create('captured_email', $id, 'New enquiry', 0, [
        'capture_id' => $id, 'attempt_id' => $of, 'body' => 'What the person wrote.',
    ]);

    $gone = [
        $attempt($uuid('a'), $uuid('1')),
        $attempt($uuid('b'), $uuid('1')),
        $capture($uuid('c'), $uuid('a')),
        $capture($uuid('d'), $uuid('b')),
        // Sent again to the second person, under a request of its own.
        $attempt($uuid('e'), $uuid('2'), ['parent_attempt_id' => $uuid('b')]),
        $capture($uuid('f'), $uuid('e')),
    ];
    // Another request, whose subject quotes the first one's id, and its captured copy.
    $kept = [
        $attempt($uuid('8'), $uuid('3'), ['subject' => 'About ' . $uuid('1') . ' and ' . $uuid('a')]),
        $capture($uuid('9'), $uuid('8')),
    ];

    expect($this->store->forgetAttempt($uuid('a')))->toBe(6);
    foreach ($gone as $id) {
        expect(get_post($id))->toBeNull();
    }
    foreach ($kept as $id) {
        expect(get_post($id))->toBeInstanceOf(WP_Post::class);
    }
});

it('FR-011, FR-024b: removes a captured copy by its own id, which is all an email with no attempt has', function () {
    $captured = '12121212-1212-4212-8212-121212121212';
    $other = '34343434-3434-4434-8434-343434343434';
    $this->made[] = $first = $this->store->create('captured_email', $captured, 'New enquiry', 0, ['capture_id' => $captured, 'attempt_id' => wp_generate_uuid4()]);
    $this->made[] = $second = $this->store->create('captured_email', $other, 'New enquiry', 0, ['capture_id' => $other, 'attempt_id' => wp_generate_uuid4()]);

    expect($this->store->forgetAttempt($captured))->toBe(1)
        ->and(get_post($first))->toBeNull()
        ->and(get_post($second))->toBeInstanceOf(WP_Post::class);
});

/**
 * Email Studio's own service over real WordPress, with a provider that refuses every email: a
 * failed email is the one that can be sent again.
 *
 * @return array{0:EmailStudioService,1:EmailAttemptRepository}
 */
function studioWithRefusingProvider(WpEmailStudioStore $store): array
{
    $attempts = new EmailAttemptRepository($store);
    $refuses = new class implements MailDriver {
        public function send(EmailMessage $message): bool
        {
            return false;
        }
    };

    return [
        new EmailStudioService(new DeliveryPolicy(), new CapturedEmailRepository($store), $attempts, $refuses, new EmailTemplateService([]), 'postmark'),
        $attempts,
    ];
}

/** An enquiry's email to these people. */
function enquiryEmailTo(string ...$people): EmailMessage
{
    return new EmailMessage(array_values($people), [], [], 'reply@example.com', 'New enquiry', '<p>What Salma wrote.</p>');
}

/** Where it is sent from: a live site hands it to the provider, a development one captures it. */
function enquirySentFrom(string $environment): EmailDeliveryContext
{
    return new EmailDeliveryContext($environment, providerConfigured: true, liveDeliveryEnabled: true, requestId: wp_generate_uuid4());
}

/** @return list<int> The posts of every record that speaks of one of these attempts. */
function recordsOfAttempts(string ...$attemptIds): array
{
    global $wpdb;
    $found = [];
    foreach ($attemptIds as $id) {
        $found = [...$found, ...$wpdb->get_col($wpdb->prepare(
            "SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = '_corex_email_asset_payload' AND meta_value LIKE %s",
            '%' . $wpdb->esc_like($id) . '%',
        ))];
    }

    return array_values(array_unique(array_map('intval', $found)));
}

it('FR-011, FR-024b: removes an email sent again to the second person, and its captured copy, when the first two attempts are gone', function () {
    [$studio, $attempts] = studioWithRefusingProvider($this->store);
    $first = $studio->send(enquiryEmailTo('team@example.com', 'sales@example.com'), enquirySentFrom('production'));
    $second = array_values(array_filter($attempts->latest(2), static fn (EmailAttempt $a): bool => $a->attemptId !== $first->attemptId))[0];
    // Sent again to the second person, refused once more, and then again.
    $again = $studio->resend($second->attemptId, enquiryEmailTo('sales@example.com'), enquirySentFrom('production'));
    $last = $studio->resend($again->attemptId, enquiryEmailTo('sales@example.com'), enquirySentFrom('development'));
    $this->made = recordsOfAttempts($first->attemptId, $second->attemptId, $again->attemptId, $last->attemptId);

    // What the daily clean-up does to the first two when their 180 days are up.
    foreach ([$first->attemptId, $second->attemptId] as $pruned) {
        wp_delete_post((int) $attempts->findByAttemptId($pruned)?->id, true);
    }
    $before = $attempts->findByAttemptId($last->attemptId);

    // All the submission names is the first.
    $removed = $this->store->forgetAttempt($first->attemptId);

    expect($last->state)->toBe(MailResult::STATE_CAPTURED)
        ->and($before)->not->toBeNull()
        // The two sent again, and the last one's captured copy.
        ->and($removed)->toBe(3)
        ->and(recordsOfAttempts($again->attemptId, $last->attemptId))->toBe([]);
});

it('FR-011, FR-024b: an email sent before the first attempt was kept with each is led back to it when it is sent again', function () {
    [$studio, $attempts] = studioWithRefusingProvider($this->store);
    $request = wp_generate_uuid4();
    $old = [];
    foreach (['team@example.com', 'sales@example.com'] as $person) {
        $id = wp_generate_uuid4();
        $old[$id] = $attempts->record(new EmailAttempt(
            id: 0,
            attemptId: $id,
            requestId: $request,
            parentAttemptId: null,
            recipient: $person,
            subject: 'New enquiry',
            templateSlug: null,
            state: EmailAttempt::STATE_FAILED,
            provider: 'postmark',
            providerEvent: 'failed',
            retryable: true,
            occurredAt: new DateTimeImmutable('now'),
        ))->id;
    }
    [$first, $second] = array_keys($old);
    $again = $studio->resend($second, enquiryEmailTo('sales@example.com'), enquirySentFrom('development'));
    $this->made = recordsOfAttempts($first, $second, $again->attemptId);
    foreach ($old as $pruned) {
        wp_delete_post($pruned, true);
    }

    expect($this->store->forgetAttempt($first))->toBe(2)
        ->and(recordsOfAttempts($again->attemptId))->toBe([]);
});
