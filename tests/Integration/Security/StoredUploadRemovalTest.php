<?php

/**
 * Integration test: a stored upload counts as removed when its file is gone from disk, on real
 * ./wp (spec 105, FR-016 and FR-024c).
 *
 * WordPress's own removal takes the attachment's record away and answers yes whether or not the
 * file went. The record is the only thing that says where the file is, so CoreX removes the file
 * first and keeps the record while any part of it is still there.
 *
 * `wp_delete_file` is WordPress's seam for keeping a file: an empty path is not deleted.
 *
 * @package Corex\Tests\Integration\Security
 */

declare(strict_types=1);

use Corex\Config\Data\WpSubmissionsReader;
use Corex\Config\Submissions\WpSubmissionTrashStore;
use Corex\Security\Upload\AttachmentStore;
use Corex\Security\Upload\ProtectedUploads;
use Corex\Security\Upload\StoredUpload;
use Corex\Security\Upload\UploadValidator;
use Corex\Tests\Support\CreatedPosts;
use Corex\Tests\Support\LockedUpload;

beforeEach(function () {
    $this->attachments = CreatedPosts::watch('attachment');
    $this->files       = [];
    $this->keptNames   = [];
    $this->keep        = fn (string $path): string => in_array(basename($path), $this->keptNames, true) ? '' : $path;
    add_filter('wp_delete_file', $this->keep);
});

afterEach(function () {
    remove_filter('wp_delete_file', $this->keep);
    $this->attachments->delete();
    foreach ($this->files as $file) {
        if (is_file($file)) {
            wp_delete_file($file);
        }
    }
});

/**
 * An upload as the store leaves it, with a generated size when one is asked for.
 *
 * @return array{id:int,files:list<string>}
 */
function storedUploadOnDisk(bool $withASize = false): array
{
    $name  = 'corex-removal-' . strtolower(wp_generate_password(8, false));
    $path  = ProtectedUploads::ensure() . '/' . $name . '.jpg';
    $files = [$path];
    file_put_contents($path, 'the file a person uploaded');

    $id = (int) wp_insert_attachment(['post_title' => $name, 'post_status' => 'private', 'post_mime_type' => 'image/jpeg'], $path);
    if ($withASize) {
        $size = ProtectedUploads::ensure() . '/' . $name . '-150x150.jpg';
        file_put_contents($size, 'a smaller copy of it');
        $files[] = $size;
        wp_update_attachment_metadata($id, [
            'file'  => _wp_relative_upload_path($path),
            'sizes' => ['thumbnail' => ['file' => basename($size), 'width' => 150, 'height' => 150, 'mime-type' => 'image/jpeg']],
        ]);
    }
    update_post_meta($id, StoredUpload::MARKER, '1');
    update_post_meta($id, StoredUpload::CONTEXT, 'form-cv');

    return ['id' => $id, 'files' => $files];
}

/** The two callers that remove a stored upload. */
dataset('a caller that removes an upload', [
    'the upload store' => [static fn (int $id): bool
        => (new AttachmentStore(new UploadValidator(['image/jpeg' => ['jpg']], 1_000_000)))->forget($id)],
    'the submissions trash' => [static fn (int $id): bool
        => (new WpSubmissionTrashStore(new WpSubmissionsReader()))->forgetUpload($id)],
]);

it('FR-016, FR-024c: does not report an upload as removed while its file is on disk, and keeps its record', function (Closure $forget) {
    $upload = storedUploadOnDisk();
    $this->files = $upload['files'];
    $this->keptNames = [basename($upload['files'][0])];

    expect($forget($upload['id']))->toBeFalse()
        ->and($upload['files'][0])->toBeFile()
        ->and(get_post($upload['id']))->toBeInstanceOf(WP_Post::class)
        ->and(StoredUpload::contextOf($upload['id']))->toBe('form-cv')
        ->and(get_attached_file($upload['id']))->toBe($upload['files'][0]);

    // The record still says where it is, so the next run finishes the removal.
    $this->keptNames = [];

    expect($forget($upload['id']))->toBeTrue()
        ->and($upload['files'][0])->not->toBeFile()
        ->and(get_post($upload['id']))->toBeNull();
})->with('a caller that removes an upload');

it('FR-024c: does not report an image as removed while a generated size of it is on disk', function (Closure $forget) {
    $upload = storedUploadOnDisk(withASize: true);
    $this->files = $upload['files'];
    $this->keptNames = [basename($upload['files'][1])];

    // The size is asked first: while anything stays, what the person sent does too.
    expect($forget($upload['id']))->toBeFalse()
        ->and($upload['files'][1])->toBeFile()
        ->and($upload['files'][0])->toBeFile()
        ->and(get_post($upload['id']))->toBeInstanceOf(WP_Post::class);

    $this->keptNames = [];

    expect($forget($upload['id']))->toBeTrue()
        ->and($upload['files'][0])->not->toBeFile()
        ->and($upload['files'][1])->not->toBeFile()
        ->and(get_post($upload['id']))->toBeNull();
})->with('a caller that removes an upload');

it('FR-024c: removes the record of an upload whose file is already gone', function (Closure $forget) {
    $upload = storedUploadOnDisk();
    wp_delete_file($upload['files'][0]);

    expect($forget($upload['id']))->toBeTrue()
        ->and(get_post($upload['id']))->toBeNull();
})->with('a caller that removes an upload');

it('leaves an attachment the store did not make, with its file', function () {
    $upload = storedUploadOnDisk();
    $this->files = $upload['files'];
    delete_post_meta($upload['id'], StoredUpload::MARKER);

    expect(StoredUpload::remove($upload['id']))->toBeFalse()
        ->and($upload['files'][0])->toBeFile()
        ->and(get_post($upload['id']))->toBeInstanceOf(WP_Post::class);
});

it('FR-024c: says beforehand whether an upload can be removed, as far as PHP can tell', function () {
    $free = storedUploadOnDisk(withASize: true);
    $gone = storedUploadOnDisk();
    $held = storedUploadOnDisk();
    $this->files = $free['files'];
    wp_delete_file($gone['files'][0]);
    $locked = LockedUpload::of($held['id']);
    if ($locked === null) {
        $this->markTestSkipped('This user may remove any file, so none can be locked.');
    }

    try {
        $whileLocked = StoredUpload::isRemovable($held['id']);
        $locked->unlock();
        $unlocked = StoredUpload::isRemovable($held['id']);
    } finally {
        $locked->remove();
    }

    expect($whileLocked)->toBeFalse()
        ->and($unlocked)->toBeTrue()
        ->and(StoredUpload::isRemovable($free['id']))->toBeTrue()
        ->and(StoredUpload::isRemovable($gone['id']))->toBeTrue()
        // Asking removes nothing.
        ->and($free['files'][0])->toBeFile()
        ->and($free['files'][1])->toBeFile();
});

it('FR-024c: keeps the record while a video WordPress made of an animated image is on disk', function () {
    $upload = storedUploadOnDisk();
    $base = substr($upload['files'][0], 0, -4);
    $this->files = [...$upload['files'], $video = $base . '.mp4', $poster = $base . '-poster.jpg'];
    file_put_contents($video, 'the animation as a video');
    file_put_contents($poster, 'its first frame');
    wp_update_attachment_metadata($upload['id'], ['animated_video' => basename($video), 'animated_video_poster' => basename($poster)]);
    $this->keptNames = [basename($poster)];

    expect(StoredUpload::remove($upload['id']))->toBeFalse()
        ->and(get_post($upload['id']))->toBeInstanceOf(WP_Post::class);

    $this->keptNames = [];

    expect(StoredUpload::remove($upload['id']))->toBeTrue()
        ->and($video)->not->toBeFile()
        ->and($poster)->not->toBeFile()
        ->and($upload['files'][0])->not->toBeFile();
});
