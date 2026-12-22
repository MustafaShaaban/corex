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

use Corex\Email\Studio\WpEmailStudioStore;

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
