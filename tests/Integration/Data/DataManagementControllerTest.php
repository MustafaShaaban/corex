<?php

/**
 * Data and Data Models REST contracts (spec 068 T125 / FR-059–FR-070).
 *
 * @package Corex\Tests\Integration\Data
 */

declare(strict_types=1);

use Corex\Access\CorexAbility;
use Corex\Boot;
use Corex\Config\Activity\ActivityTable;
use Corex\Config\Data\CapabilityAwareDataSource;
use Corex\Config\Data\DataManagementController;
use Corex\Config\Data\DataQuery;
use Corex\Config\Data\DataRegistry;
use Corex\Config\Data\DataSource;
use Corex\Config\Data\DataSourceService;
use Corex\Config\Data\ExportableDataSource;
use Corex\Config\Data\WritableDataSource;
use Corex\Config\DataModels\DataImportRequest;
use Corex\Config\DataModels\MigrationAwareDataSource;
use Corex\Config\DataModels\MigrationDefinition;
use Corex\Config\DataModels\MigrationProvider;
use Corex\Config\DataModels\WpDataExportStore;
use Corex\Config\DataModels\WpDataImportStore;
use Corex\Config\DataModels\WpMigrationRunStore;
use Corex\Data\DataField;
use Corex\Data\DataSourceCapabilities;
use Corex\Data\DataWriteAdapter;
use Corex\Security\Upload\ProtectedUploads;
use Corex\Database\Schema\Migrator;
use Corex\Operations\OperationResult;
use Corex\Tests\Support\CreatedPosts;
use Corex\Tests\Support\WatchedTransients;

it('provides the consolidated Data management REST boundary', function () {
    expect(class_exists(Corex\Config\Data\DataManagementController::class))->toBeTrue()
        ->and(class_exists(Corex\Config\Data\DataManagementServices::class))->toBeTrue()
        ->and(class_exists(Corex\Config\Data\DataRestGateway::class))->toBeTrue();
});

it('answers submissions that could not be read as the inbox does', function () {
    $answer = Boot::app()->container()->make(Corex\Config\Data\DataRestGateway::class)->read(
        dataManagementRequest('GET', '/corex/v1/data'),
        static fn () => throw new Corex\Config\Submissions\SubmissionsNotRead('CoreX could not read the submissions.'),
    );

    expect($answer->get_status())->toBe(500)
        ->and(wp_json_encode($answer->get_data()))->toContain('The submissions could not be read. Try again in a moment.');
});

function dataManagementRequest(string $method, string $route, array $payload = []): WP_REST_Request
{
    $request = new WP_REST_Request($method, $route);
    $request->set_header('X-WP-Nonce', wp_create_nonce('wp_rest'));
    $method === 'GET' ? $request->set_query_params($payload) : $request->set_body_params($payload);

    return $request;
}

beforeEach(function () {
    $admins = get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ID']);
    wp_set_current_user((int) ($admins[0] ?? 0));
    $container = Boot::app()->container();
    foreach ([WpDataImportStore::class, WpDataExportStore::class, WpMigrationRunStore::class] as $store) {
        $container->make($store)->registerPostType();
    }
    // The runs these tests create, remembered as they are inserted. This replaced comparing the
    // newest 500 ids of each type before and after, which could not see a run dated before the
    // 500th and deleted any run another process created in the meantime.
    $this->runs = CreatedPosts::watch(
        WpDataImportStore::POST_TYPE,
        WpDataExportStore::POST_TYPE,
        WpMigrationRunStore::POST_TYPE,
    );
    // A migration preview is kept in a transient until it is applied, and these tests preview
    // without applying.
    $this->transients = WatchedTransients::watch('corex_migration_preview_');

    $adapter = new class implements DataWriteAdapter {
        public array $records = [
            1 => ['id' => 1, 'name' => 'Ada', 'email' => 'ada@example.com', 'status' => 'active'],
            2 => ['id' => 2, 'name' => 'Grace', 'email' => 'grace@example.com', 'status' => 'inactive'],
        ];
        public function create(array $values): OperationResult { $id = count($this->records) + 1; $this->records[$id] = ['id' => $id, ...$values]; return dataOperation([$id]); }
        public function update(array $recordIds, array $values): OperationResult { foreach ($recordIds as $id) $this->records[(int) $id] = [...$this->records[(int) $id], ...$values]; return dataOperation($recordIds); }
        public function delete(array $recordIds): OperationResult { foreach ($recordIds as $id) unset($this->records[(int) $id]); return dataOperation($recordIds); }
    };
    $migration = new class implements MigrationProvider {
        public array $calls = [];
        public function definitions(): array { return [new MigrationDefinition('contacts-v2', '2.0.0', 'Add state index.', ['Create index'], true, true)]; }
        public function snapshot(MigrationDefinition $definition): string { $this->calls[] = 'snapshot'; return 'snapshot-rest'; }
        public function execute(MigrationDefinition $definition, string $snapshotId, bool $rollback): OperationResult { $this->calls[] = $rollback ? 'rollback' : 'apply'; return dataOperation([]); }
    };
    $source = new class($adapter, $migration) implements DataSource, ExportableDataSource, CapabilityAwareDataSource, WritableDataSource, MigrationAwareDataSource {
        public function __construct(private DataWriteAdapter $adapter, private MigrationProvider $migration) {}
        public function key(): string { return 'rest-contacts'; }
        public function label(): string { return 'REST Contacts'; }
        public function columns(): array { return [['id' => 'name', 'label' => 'Name'], ['id' => 'email', 'label' => 'Email'], ['id' => 'status', 'label' => 'Status']]; }
        public function rows(int $page, int $perPage): array { return array_slice(array_values($this->adapter->records), ($page - 1) * $perPage, $perPage); }
        public function total(): int { return count($this->adapter->records); }
        public function delete(int $id): bool { return false; }
        public function query(DataQuery $query): array { return $this->rows($query->page, $query->perPage); }
        public function count(DataQuery $query): int { return $this->total(); }
        public function record(int $id): ?array { return $this->adapter->records[$id] ?? null; }
        public function exportRows(DataQuery $query): array { return $this->query($query); }
        public function exportRowsOf(array $ids): array { return array_values(array_intersect_key($this->adapter->records, array_flip($ids))); }
        public function writeAdapter(): DataWriteAdapter { return $this->adapter; }
        public function migrationProvider(): MigrationProvider { return $this->migration; }
        public function fields(): array { return [
            new DataField('name', 'Name', DataField::TYPE_TEXT, true, false, false, ['contains'], true, DataField::PERSONAL_IDENTITY, [], ['full_name']),
            new DataField('email', 'Email', DataField::TYPE_EMAIL, true, false, false, ['equals'], true, DataField::PERSONAL_CONTACT, [], []),
            new DataField('status', 'Status', DataField::TYPE_SELECT, false, true, false, ['equals'], true, DataField::PERSONAL_NONE, ['options' => ['active', 'inactive']], []),
        ]; }
        public function capabilities(): DataSourceCapabilities { return new DataSourceCapabilities(
            sourceKey: 'rest-contacts', read: true, query: true, schema: true, detail: true,
            create: true, update: true, delete: true, bulkUpdate: true, bulkDelete: true,
            importDryRun: true, importCommit: true, exportCsv: true, exportXlsx: true,
            migrations: true, rollback: true, maxPageSize: 100,
            permissionMap: array_fill_keys(['read','query','schema','detail','create','update','delete','bulk_update','bulk_delete','import_dry_run','import_commit','export_csv','export_xlsx','migrations','rollback'], 'corex_manage_data'),
        ); }
    };
    $container->make(DataRegistry::class)->register($source);
    $this->dataAdapter = $adapter;
    $this->migrationProvider = $migration;
    $this->controller = $container->make(DataManagementController::class);
});

afterEach(function () {
    global $wpdb;
    $activity = (new Migrator())->fullName(ActivityTable::NAME);

    // Validating an import is audited against the run, and the event outlived it. Post ids are
    // unique across types, so asking for every run's id matches the imports' events and no others.
    foreach ($this->runs->ids() as $id) {
        $wpdb->delete($activity, ['target_type' => 'data_import', 'target_id' => (string) $id]);
    }
    $this->runs->delete();
    $this->transients->restore();

    // So is an applied mutation, against the source. `rest-contacts` exists only in this file, so
    // every event against it is one of these tests' — including any an earlier run left behind.
    $wpdb->delete($activity, ['target_type' => 'data_source', 'target_id' => 'rest-contacts']);
});

function dataOperation(array $ids): OperationResult
{
    $now = new DateTimeImmutable('2026-07-04T14:00:00+00:00');
    return new OperationResult('123e4567-e89b-42d3-a456-426614174000', OperationResult::STATE_COMPLETED, 'Completed.', [], $ids, $now, $now);
}

it('registers every source mutation import export and migration route', function () {
    add_action('rest_api_init', [$this->controller, 'register']);
    do_action('rest_api_init', rest_get_server());

    expect(rest_get_server()->get_routes())->toHaveKeys([
        '/corex/v1/data/sources', '/corex/v1/data/(?P<source>[\w-]+)', '/corex/v1/data/(?P<source>[\w-]+)/(?P<id>\d+)',
        '/corex/v1/data/(?P<source>[\w-]+)/mutations/preview', '/corex/v1/data/(?P<source>[\w-]+)/mutations/apply',
        '/corex/v1/data/(?P<source>[\w-]+)/imports', '/corex/v1/data/(?P<source>[\w-]+)/imports/(?P<id>\d+)',
        '/corex/v1/data/(?P<source>[\w-]+)/imports/(?P<id>\d+)/dry-run', '/corex/v1/data/(?P<source>[\w-]+)/imports/(?P<id>\d+)/commit',
        '/corex/v1/data/(?P<source>[\w-]+)/imports/(?P<id>\d+)/report', '/corex/v1/data/(?P<source>[\w-]+)/exports',
        '/corex/v1/data/(?P<source>[\w-]+)/exports/(?P<id>\d+)/download', '/corex/v1/data/migrations',
        '/corex/v1/data/migrations/preview', '/corex/v1/data/migrations/apply', '/corex/v1/data/migrations/(?P<run>\d+)/rollback',
    ]);
});

it('queries catalogs details and applies only a nonce-backed mutation preview', function () {
    $sources = $this->controller->sources(dataManagementRequest('GET', '/corex/v1/data/sources'));
    $index = dataManagementRequest('GET', '/corex/v1/data/rest-contacts'); $index->set_param('source', 'rest-contacts');
    $detail = dataManagementRequest('GET', '/corex/v1/data/rest-contacts/1'); $detail->set_param('source', 'rest-contacts'); $detail->set_url_params(['id' => 1]);
    $previewRequest = dataManagementRequest('POST', '/corex/v1/data/rest-contacts/mutations/preview', [
        'operation' => 'update', 'record_ids' => [1], 'values' => ['status' => 'inactive'],
    ]); $previewRequest->set_param('source', 'rest-contacts');
    $preview = $this->controller->mutationPreview($previewRequest);
    $token = $preview->get_data()['data']['preview']['token'];
    $apply = dataManagementRequest('POST', '/corex/v1/data/rest-contacts/mutations/apply', ['token' => $token]);
    $apply->set_param('source', 'rest-contacts');
    $applied = $this->controller->mutationApply($apply);

    $wrongRoutePreviewRequest = dataManagementRequest('POST', '/corex/v1/data/rest-contacts/mutations/preview', [
        'operation' => 'update', 'record_ids' => [2], 'values' => ['status' => 'active'],
    ]);
    $wrongRoutePreviewRequest->set_param('source', 'rest-contacts');
    $wrongRoutePreview = $this->controller->mutationPreview($wrongRoutePreviewRequest);
    $wrongRouteApply = dataManagementRequest('POST', '/corex/v1/data/other-source/mutations/apply', [
        'token' => $wrongRoutePreview->get_data()['data']['preview']['token'],
    ]);
    $wrongRouteApply->set_param('source', 'other-source');
    $wrongRouteDenied = $this->controller->mutationApply($wrongRouteApply);

    $bad = dataManagementRequest('POST', '/corex/v1/data/rest-contacts/mutations/preview', ['operation' => 'delete', 'record_ids' => [2]]);
    $bad->set_param('source', 'rest-contacts'); $bad->set_header('X-WP-Nonce', 'invalid');
    $denied = $this->controller->mutationPreview($bad);

    expect($sources->get_status())->toBe(200)
        ->and($sources->get_data()['data']['sources'])->not->toBeEmpty()
        ->and($this->controller->index($index)->get_data()['data']['total'])->toBe(2)
        ->and($this->controller->show($detail)->get_data()['data']['record']['name'])->toBe('Ada')
        ->and($applied->get_data()['data']['result']['state'])->toBe('completed')
        ->and($this->dataAdapter->records[1]['status'])->toBe('inactive')
        ->and($wrongRouteDenied->get_status())->toBe(422)
        ->and($this->dataAdapter->records[2]['status'])->toBe('inactive')
        ->and($denied->get_status())->toBe(403)
        ->and($this->dataAdapter->records)->toHaveKey(2);
});

it('creates and remaps an import report and previews migrations without applying them', function () {
    $create = dataManagementRequest('POST', '/corex/v1/data/rest-contacts/imports', [
        'header' => ['full_name', 'email', 'extra'], 'rows' => [['Ada', 'ada@example.com', '=cmd']],
        'mapping' => [], 'unknown_policy' => 'reject', 'file_name' => 'contacts.csv',
    ]); $create->set_param('source', 'rest-contacts');
    $created = $this->controller->createImport($create);
    $run = $created->get_data()['data']['import'];
    $remap = dataManagementRequest('PATCH', '/corex/v1/data/rest-contacts/imports/' . $run['id'], [
        'mapping' => ['extra' => ''], 'unknown_policy' => 'ignore',
    ]); $remap->set_param('source', 'rest-contacts'); $remap->set_url_params(['id' => $run['id']]);
    $remapped = $this->controller->remapImport($remap)->get_data()['data']['import'];
    $report = dataManagementRequest('GET', '/corex/v1/data/rest-contacts/imports/' . $run['id'] . '/report');
    $report->set_param('source', 'rest-contacts'); $report->set_url_params(['id' => $run['id']]);

    $migration = dataManagementRequest('POST', '/corex/v1/data/migrations/preview', [
        'source' => 'rest-contacts', 'definition' => 'contacts-v2', 'action' => 'apply',
    ]);
    $migrationPreview = $this->controller->migrationPreview($migration);

    expect($run['state'])->toBe('invalid')
        ->and($remapped['state'])->toBe('valid')
        ->and($this->controller->importReport($report)->get_data()['data']['content'])->toContain('Unknown column')
        ->and($migrationPreview->get_data()['data']['preview']['definition']['key'])->toBe('contacts-v2')
        ->and($migrationPreview->get_data()['data']['preview']['production_warning'])->toBeTrue()
        ->and($this->migrationProvider->calls)->toBe([]);
});

it('accepts a bounded CSV upload and parses it server-side before the dry run', function () {
    $path = tempnam(sys_get_temp_dir(), 'corex-import-rest-');
    file_put_contents($path, "full_name,email,status\nAda,ada@example.com,active\n");
    $request = dataManagementRequest('POST', '/corex/v1/data/rest-contacts/imports', [
        'mapping' => [], 'unknown_policy' => 'reject',
    ]);
    $request->set_param('source', 'rest-contacts');
    $request->set_file_params(['file' => [
        'name' => 'contacts.csv', 'tmp_name' => $path, 'error' => UPLOAD_ERR_OK,
        'size' => filesize($path), 'type' => 'text/csv',
    ]]);

    $response = $this->controller->createImport($request);
    unlink($path);

    expect($response->get_status())->toBe(200)
        ->and($response->get_data()['data']['import']['state'])->toBe('valid')
        ->and($response->get_data()['data']['import']['accepted_rows'][0]['name'])->toBe('Ada');
});

/**
 * The file an import reads is the one the request carried as a file part. What a request's text
 * says under `file` is not a file, and the path it names is not opened (2026-10-13).
 */
it('reads no file that a request names in its text', function (bool $asJson) {
    $path = tempnam(sys_get_temp_dir(), 'corex-import-named-');
    file_put_contents($path, "full_name,email,status\nAda,ada@example.com,active\n");
    $payload = ['mapping' => [], 'unknown_policy' => 'reject', 'file' => [
        'name' => 'contacts.csv', 'tmp_name' => $path, 'error' => UPLOAD_ERR_OK,
        'size' => filesize($path), 'type' => 'text/csv',
    ]];
    $request = new WP_REST_Request('POST', '/corex/v1/data/rest-contacts/imports');
    $request->set_header('X-WP-Nonce', wp_create_nonce('wp_rest'));
    $request->set_url_params(['source' => 'rest-contacts']);
    if ($asJson) {
        $request->set_header('Content-Type', 'application/json');
        $request->set_body((string) wp_json_encode($payload));
    } else {
        $request->set_body_params($payload);
    }

    $response = $this->controller->createImport($request);
    unlink($path);

    expect((string) wp_json_encode($response->get_data()))->not->toContain('ada@example.com')
        ->and($response->get_data()['data']['import']['accepted_rows'] ?? [])->toBe([]);
})->with(['as JSON' => [true], 'in a form body' => [false]]);

/**
 * The Data export, through the routes its screen uses (spec 103, US10).
 *
 * It queued a job and told the person to refresh. These ask how much each choice would export,
 * take the export's steps on request, and read back a file that is on disk and named for what it
 * holds.
 */
function dataExportRoute(string $method, string $path, array $payload = [], array $params = []): WP_REST_Request
{
    $request = dataManagementRequest($method, '/corex/v1/data/rest-contacts/' . $path, $payload);
    $request->set_url_params(['source' => 'rest-contacts'] + $params);

    return $request;
}

it('says how many records each choice would export, before anything is exported', function () {
    $answer = $this->controller->previewExport(dataExportRoute('POST', 'exports/preview', [
        'selected_ids' => [1, 99],
        'query' => [],
    ]))->get_data();

    expect($answer['ok'])->toBeTrue()
        ->and($answer['data']['counts'])->toBe(['selected' => 1, 'filtered' => 2, 'all' => 2]);
});

it('writes no file for an export of nothing, and says so', function () {
    $this->dataAdapter->records = [];

    $answer = $this->controller->createExport(dataExportRoute('POST', 'exports', [
        'scope' => 'all', 'selected_ids' => [], 'query' => [],
        'columns' => ['status'], 'format' => 'csv',
    ]));

    expect($answer->get_status())->toBe(422)
        ->and($answer->get_data()['message'])->toBe('There is nothing to export.')
        ->and($this->runs->ids())->toBe([]);
});

it('exports on request: a step taken now, a workbook on disk, named for the site and the source', function () {
    global $wpdb;

    $export = $this->controller->createExport(dataExportRoute('POST', 'exports', [
        'scope' => 'all', 'selected_ids' => [], 'query' => [],
        'columns' => ['name', 'status'], 'format' => 'xlsx',
        'personal_data_acknowledged' => true,
    ]))->get_data()['data']['export'];
    $id = (int) $export['id'];

    // What the screen does while a person waits: no scheduler ran.
    $progress = $this->controller->advanceExport(
        dataExportRoute('POST', "exports/$id/advance", [], ['id' => $id])
    )->get_data()['data']['progress'];
    $stored = Boot::app()->container()->make(WpDataExportStore::class)->file($id);
    $artifact = $this->controller->downloadExport(
        dataExportRoute('GET', "exports/$id/download", [], ['id' => $id])
    )->get_data()['data']['artifact'];
    $workbook = base64_decode($artifact['content'], true);

    $archive = new ZipArchive();
    $archive->open((string) $stored['path']);
    $sheet = (string) $archive->getFromName('xl/worksheets/sheet1.xml');
    $archive->close();

    unlink((string) $stored['path']);
    $wpdb->delete($wpdb->prefix . 'corex_bounded_jobs', ['id' => (int) $export['job_id']]);
    $wpdb->delete((new Migrator())->fullName(ActivityTable::NAME), ['target_type' => 'data_export', 'target_id' => (string) $id]);

    expect($progress)->toMatchArray(['state' => 'completed', 'processed' => 2, 'total' => 2])
        ->and(str_replace('\\', '/', (string) $stored['path']))->toContain('/' . ProtectedUploads::DIRECTORY . '/exports/')
        ->and($artifact['filename'])->toBe(sanitize_file_name(
            sanitize_title(get_bloginfo('name')) . '-rest-contacts-' . gmdate('Y-m-d') . '.xlsx'
        ))
        ->and($artifact['mime'])->toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        ->and(substr((string) $workbook, 0, 2))->toBe('PK')
        ->and($sheet)->toContain('>Name<')
        ->and($sheet)->toContain('>Grace<')
        ->and($sheet)->not->toContain('example.com');
});

it('offers Excel for the submissions source CoreX ships, to the people who may export it as CSV', function () {
    // What the screen is told about the source: whether each format is there to offer.
    $actions = Boot::app()->container()->make(DataSourceService::class)
        ->describe(get_current_user_id(), 'submissions')['actions'];

    expect($actions['export_csv']['visible'])->toBeTrue()
        ->and($actions['export_xlsx'])->toBe($actions['export_csv']);
});

// Spec 109, slice 1 (FR-016 to FR-020): personal data is marked on what CoreX ships, and one
// right is asked for a personal column wherever it leaves.

const DATA_PERSONAL_TEST_LOGIN = 'corex-data-personal-test';

/**
 * Signs in a person who manages data and is not an administrator, for the rest of a test.
 * No role: a role is a door, and the install may have granted a role any ability.
 *
 * @return int The account's id, for the test to remove.
 */
function signInAsDataManager(): int
{
    // A run that died before its clean-up leaves the account; take it over.
    $leftover = get_user_by('login', DATA_PERSONAL_TEST_LOGIN);
    $id = $leftover instanceof WP_User ? (int) $leftover->ID : (int) wp_insert_user([
        'user_login' => DATA_PERSONAL_TEST_LOGIN,
        'user_pass'  => wp_generate_password(20, true, true),
        'user_email' => DATA_PERSONAL_TEST_LOGIN . '@example.com',
        'role'       => '',
    ]);
    wp_set_current_user($id);
    wp_get_current_user()->add_cap(CorexAbility::MANAGE_DATA);

    return $id;
}

function removeDataManager(int $id): void
{
    wp_set_current_user(0);
    require_once ABSPATH . 'wp-admin/includes/user.php';
    wp_delete_user($id);
}

it('refuses a personal column to a person who manages data and was not given the right, and makes no export', function () {
    $manager = signInAsDataManager();

    try {
        $refused = $this->controller->createExport(dataExportRoute('POST', 'exports', [
            'scope' => 'all', 'selected_ids' => [], 'query' => [],
            'columns' => ['email', 'status'], 'format' => 'csv',
            'personal_data_acknowledged' => true,
        ]));
        $allowed = $this->controller->createExport(dataExportRoute('POST', 'exports', [
            'scope' => 'all', 'selected_ids' => [], 'query' => [],
            'columns' => ['status'], 'format' => 'csv',
        ]));

        expect($refused->get_status())->toBe(403)
            ->and($refused->get_data()['ok'])->toBeFalse()
            ->and($refused->get_data()['message'])->toContain('personal data')
            // The one export made is the one without a personal column.
            ->and($allowed->get_data()['ok'])->toBeTrue()
            ->and($allowed->get_data()['data']['export']['columns'])->toBe(['status'])
            ->and($this->runs->ids())->toHaveCount(1);
    } finally {
        removeDataManager($manager);
    }
});

it('exports a personal column for that person once they are given the right, and still asks them to confirm', function () {
    $manager = signInAsDataManager();
    wp_get_current_user()->add_cap(CorexAbility::EXPORT_PERSONAL_DATA);
    $request = [
        'scope' => 'all', 'selected_ids' => [], 'query' => [],
        'columns' => ['email'], 'format' => 'csv',
    ];

    try {
        $unconfirmed = $this->controller->createExport(dataExportRoute('POST', 'exports', $request));
        $confirmed = $this->controller->createExport(
            dataExportRoute('POST', 'exports', $request + ['personal_data_acknowledged' => true])
        );

        expect($unconfirmed->get_status())->toBe(422)
            ->and($confirmed->get_data()['ok'])->toBeTrue()
            ->and($confirmed->get_data()['data']['export']['personal_data_classes'])->toBe(['contact']);
    } finally {
        removeDataManager($manager);
    }
});

it('tells the screen whether the person may take personal data out, and still what each field holds', function () {
    $catalog = static function (): array {
        $sources = Boot::app()->container()->make(DataSourceService::class)->catalog(get_current_user_id());

        return array_column($sources, null, 'key')['rest-contacts'];
    };
    $asAdministrator = $catalog();
    $manager = signInAsDataManager();

    try {
        $asManager = $catalog();
    } finally {
        removeDataManager($manager);
    }

    expect($asAdministrator['permissions'])->toBe(['personal_data' => true])
        ->and($asManager['permissions'])->toBe(['personal_data' => false])
        ->and(array_column($asManager['fields'], 'personal_data_class', 'key'))
        ->toBe(['name' => 'identity', 'email' => 'contact', 'status' => 'none']);
});

it('marks what CoreX ships: an activity event names a person, a job does not, and a submission answer always does', function () {
    $fields = static function (string $source): array {
        $described = Boot::app()->container()->make(DataSourceService::class)->describe(get_current_user_id(), $source);

        return array_column($described['fields'], 'personal_data_class', 'key');
    };

    expect($fields('table-activity-events')['actor_label'])->toBe('identity')
        ->and($fields('table-activity-events')['outcome'])->toBe('none')
        ->and(array_unique(array_values($fields('table-bounded-jobs'))))->toBe(['none'])
        ->and($fields('submissions')['summary'])->toBe('content')
        ->and($fields('submissions'))->not->toContain('undeclared');
});
