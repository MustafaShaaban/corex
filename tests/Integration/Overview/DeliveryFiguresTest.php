<?php

/**
 * The Overview's email counts, on real records of both kinds: Email Studio's attempts and the lines
 * of the mail log (spec 133, user story 2).
 *
 * What these tests store is dated in 2001, so no real email counts.
 *
 * @package Corex\Tests\Integration\Overview
 */

declare(strict_types=1);

use Corex\Email\Log\DeliveryFigures;
use Corex\Email\Log\EmailLog;
use Corex\Email\Studio\WpEmailStudioStore;

beforeEach(function () {
    global $wpdb;
    $this->figures = new DeliveryFigures();
    $this->stored = [];

    $this->keep = function (int $id, string $date) use ($wpdb): void {
        $this->stored[] = $id;
        $wpdb->update($wpdb->posts, ['post_date' => $date], ['ID' => $id]);
    };

    $this->attempt = function (string $state, string $date, string $address = 'a@example.com', string $subject = 'Hello'): void {
        // In the order EmailAttemptRepository stores them: the count depends on it.
        ($this->keep)((new WpEmailStudioStore())->create('email_attempt', wp_generate_uuid4(), 'Overview figures', 0, [
            'recipient'      => $address,
            'recipient_hash' => hash('sha256', $address),
            'subject'        => $subject,
            'state'          => $state,
        ]), $date);
    };

    $this->line = function (string $status, string $date, string $address = 'a@example.com'): void {
        ($this->keep)((int) wp_insert_post([
            'post_type'   => EmailLog::postType(),
            'post_status' => 'private',
            'post_title'  => 'Overview figures',
            'meta_input'  => ['corex_mail_status' => $status, 'corex_mail_to' => $address],
        ]), $date);
    };
});

afterEach(function () {
    foreach ($this->stored as $id) {
        wp_delete_post($id, true);
    }
    delete_option('corex_mail_queued_overview_figures');
});

it('stores the attempt in the order the count reads it', function () {
    $repository = (string) file_get_contents((string) (new ReflectionClass(\Corex\Email\Delivery\EmailAttemptRepository::class))->getFileName());

    expect(strpos($repository, "'recipient_hash'"))->toBeLessThan(strpos($repository, "'subject'"))
        ->and(strpos($repository, "'subject'"))->toBeLessThan(strpos($repository, "'state'"));
});

it('adds up both records of email by how each one ended', function () {
    ($this->attempt)('sent', '2001-03-01 00:00:00');
    ($this->attempt)('opened', '2001-03-02 10:00:00');
    ($this->attempt)('bounced', '2001-03-02 10:00:00');
    ($this->attempt)('captured', '2001-03-02 10:00:00');
    ($this->line)('sent', '2001-03-02 23:59:59');
    ($this->line)('failed', '2001-03-02 10:00:00');
    // Either side of the days asked for.
    ($this->attempt)('sent', '2001-02-28 23:59:59');
    ($this->line)('failed', '2001-03-03 00:00:00');

    expect($this->figures->between('2001-03-01', '2001-03-03'))->toBe(['sent' => 3, 'failed' => 2, 'captured' => 1])
        ->and($this->figures->between('2001-04-01', '2001-04-03'))->toBe(['sent' => 0, 'failed' => 0, 'captured' => 0]);
});

it('is not misled by a subject that looks like a record', function () {
    $subject = 's:5:"state";s:4:"sent"; s:14:"recipient_hash";s:64:"' . str_repeat('0', 64) . '"';
    ($this->attempt)('failed', '2001-03-01 10:00:00', 'a@example.com', $subject . '1');
    ($this->attempt)('failed', '2001-03-01 10:00:00', 'b@example.com', $subject . '2');

    expect($this->figures->between('2001-03-01', '2001-03-02')['failed'])->toBe(2)
        ->and($this->figures->failures('2001-03-01', '2001-03-02'))->toBe(['failed' => 2, 'addresses' => 2, 'unlisted' => 0]);
});

it('counts one address once, however its emails failed', function () {
    ($this->attempt)('failed', '2001-03-01 10:00:00');
    ($this->attempt)('bounced', '2001-03-01 11:00:00');
    ($this->attempt)('sent', '2001-03-01 12:00:00', 'b@example.com');

    expect($this->figures->failures('2001-03-01', '2001-03-02'))->toBe(['failed' => 2, 'addresses' => 1, 'unlisted' => 0]);
});

it('gives no number of addresses when they cannot be told apart', function () {
    ($this->line)('failed', '2001-03-01 10:00:00');
    ($this->line)('failed', '2001-03-05 10:00:00', 'a@example.com, b@example.com');
    ($this->attempt)('failed', '2001-03-09 10:00:00');
    ($this->line)('failed', '2001-03-09 10:00:00');

    expect($this->figures->failures('2001-03-01', '2001-03-02'))->toBe(['failed' => 1, 'addresses' => 1, 'unlisted' => 1])
        ->and($this->figures->failures('2001-03-05', '2001-03-06'))->toBe(['failed' => 1, 'addresses' => null, 'unlisted' => 1])
        ->and($this->figures->failures('2001-03-09', '2001-03-10'))->toBe(['failed' => 2, 'addresses' => null, 'unlisted' => 1])
        ->and($this->figures->failures('2001-04-01', '2001-04-02'))->toBe(['failed' => 0, 'addresses' => 0, 'unlisted' => 0]);
});

it('counts an email in the queue as waiting', function () {
    $before = $this->figures->waiting();
    add_option('corex_mail_queued_overview_figures', ['to' => 'a@example.com'], '', false);

    expect($this->figures->waiting())->toBe($before + 1);
});
