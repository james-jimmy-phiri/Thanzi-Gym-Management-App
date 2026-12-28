<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\Payment;
use App\Models\User;
use App\Services\BackupService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class SystemController extends Controller
{
    public function index(BackupService $backups): Response
    {
        $dbOk = true;
        $dbError = null;
        try {
            DB::select('select 1');
        } catch (\Throwable $e) {
            $dbOk = false;
            $dbError = $e->getMessage();
        }

        $storagePath = storage_path();
        $publicDisk = \Illuminate\Support\Facades\Storage::disk('public');

        return Inertia::render('System/Index', [
            'health' => [
                'app_name' => config('app.name'),
                'environment' => app()->environment(),
                'debug' => config('app.debug'),
                'php_version' => PHP_VERSION,
                'laravel_version' => \Illuminate\Foundation\Application::VERSION,
                'db_driver' => config('database.default'),
                'db_connected' => $dbOk,
                'db_error' => $dbError,
                'db_size' => $backups->databaseSize(),
                'storage_used' => is_dir($storagePath) ? $this->dirSize($storagePath) : null,
                'public_disk' => $publicDisk->exists('') ? 'public' : 'public',
                'queue_connection' => config('queue.default'),
                'failed_jobs' => DB::table('failed_jobs')->count(),
                'pending_jobs' => DB::table('jobs')->count(),
                'session_driver' => config('session.driver'),
                'cache_store' => config('cache.default'),
            ],
            'counts' => [
                'users' => User::count(),
                'members' => Member::count(),
                'invoices' => Invoice::count(),
                'payments' => Payment::count(),
                'audit_logs' => AuditLog::count(),
                'audit_logs_today' => AuditLog::whereDate('created_at', today())->count(),
            ],
            'backups' => collect($backups->listBackups())->map(fn ($b) => [
                'file' => $b['file'],
                'size' => $b['size'],
                'size_label' => $this->humanSize($b['size']),
                'created_at' => date('Y-m-d H:i:s', $b['created_at']),
            ])->values(),
            'mysqldump_available' => $backups->binary('mysqldump') !== null,
        ]);
    }

    public function storeBackup(BackupService $backups): RedirectResponse
    {
        try {
            $backup = $backups->createBackup();
        } catch (\Throwable $e) {
            return back()->with('error', 'Backup failed: '.$e->getMessage());
        }

        AuditLog::record('backup.created', 'backup', null, null, ['file' => $backup['file'], 'size' => $backup['size']]);

        return back()->with('success', 'Backup created: '.$backup['file']);
    }

    public function downloadBackup(BackupService $backups, string $file): BinaryFileResponse
    {
        $path = $backups->backupPath($file);
        abort_unless($path, 404);

        return response()->download($path, $file);
    }

    public function deleteBackup(BackupService $backups, string $file): RedirectResponse
    {
        abort_unless($backups->backupPath($file), 404);
        $backups->deleteBackup($file);

        AuditLog::record('backup.deleted', 'backup', null, null, ['file' => $file]);

        return back()->with('success', 'Backup deleted.');
    }

    public function restoreBackup(Request $request, BackupService $backups): RedirectResponse
    {
        $data = $request->validate([
            'backup_file' => ['nullable', 'string'],
            'sql_file' => ['nullable', 'file', 'mimes:sql,txt', 'max:512000'],
            'confirm' => ['accepted'],
        ]);

        $sqlPath = null;
        $label = null;

        if (! empty($data['backup_file'])) {
            $sqlPath = $backups->backupPath($data['backup_file']);
            abort_unless($sqlPath, 404, 'Backup file not found.');
            $label = basename($sqlPath);
        } elseif ($request->hasFile('sql_file')) {
            $sqlPath = $request->file('sql_file')->getRealPath();
            $label = $request->file('sql_file')->getClientOriginalName();
        }

        abort_unless($sqlPath, 422, 'Choose a stored backup or upload a .sql dump.');

        try {
            $backups->restore($sqlPath);
        } catch (\Throwable $e) {
            return back()->with('error', 'Restore failed: '.$e->getMessage());
        }

        AuditLog::record('backup.restored', 'backup', null, null, ['file' => $label]);

        return back()->with('success', "Database restored from {$label}. You may need to log in again.");
    }

    private function dirSize(string $path): int
    {
        $size = 0;
        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($path, \FilesystemIterator::SKIP_DOTS)) as $file) {
            $size += $file->getSize();
        }

        return $size;
    }

    private function humanSize(int $bytes): string
    {
        $units = ['B', 'KB', 'MB', 'GB'];
        $i = 0;
        $size = (float) $bytes;
        while ($size >= 1024 && $i < count($units) - 1) {
            $size /= 1024;
            $i++;
        }

        return round($size, 1).' '.$units[$i];
    }
}
