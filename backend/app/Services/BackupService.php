<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Symfony\Component\Process\Process;

class BackupService
{
    public function backupDirectory(): string
    {
        $dir = storage_path('app/backups');
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        return $dir;
    }

    /**
     * Locate the mysqldump/mysql client binaries. Checks an explicit env
     * override, PATH, then common Laragon install locations.
     */
    public function binary(string $name): ?string
    {
        $envKey = strtoupper($name).'_PATH';
        $override = env($envKey);
        if ($override && is_file($override)) {
            return $override;
        }

        $probe = PHP_OS_FAMILY === 'Windows' ? 'where' : 'which';
        $process = new Process([$probe, $name]);
        $process->run();
        if ($process->isSuccessful()) {
            $first = trim(explode("\n", trim($process->getOutput()))[0] ?? '');
            if ($first !== '' && is_file($first)) {
                return $first;
            }
        }

        $candidates = glob('C:\\laragon\\bin\\mysql\\*\\bin\\'.$name.'.exe')
            ?: glob('C:\\laragon\\bin\\mariadb\\*\\bin\\'.$name.'.exe')
            ?: [];

        foreach ($candidates as $candidate) {
            if (is_file($candidate)) {
                return $candidate;
            }
        }

        return null;
    }

    /** @return array{file: string, path: string, size: int, created_at: int} */
    public function createBackup(): array
    {
        $dump = $this->binary('mysqldump');
        abort_unless($dump, 500, 'mysqldump binary not found. Set MYSQLDUMP_PATH in .env.');

        $config = config('database.connections.mysql');
        abort_unless($config, 500, 'MySQL connection is not configured.');

        $file = sprintf('backup-%s.sql', now()->format('Ymd-His'));
        $path = $this->backupDirectory().DIRECTORY_SEPARATOR.$file;

        $command = [
            $dump,
            '--single-transaction',
            '--routines',
            '--triggers',
            '--hex-blob',
            '--default-character-set=utf8mb4',
            '-h', (string) ($config['host'] ?? '127.0.0.1'),
            '-P', (string) ($config['port'] ?? 3306),
            '-u', (string) ($config['username'] ?? 'root'),
        ];
        if (! empty($config['password'])) {
            $command[] = '-p'.(string) $config['password'];
        }
        $command[] = (string) $config['database'];

        $process = new Process($command);
        $process->setTimeout(300);
        $process->run();

        abort_unless($process->isSuccessful(), 500, 'Backup failed: '.$process->getErrorOutput());

        file_put_contents($path, $process->getOutput());
        clearstatcache();

        return [
            'file' => $file,
            'path' => $path,
            'size' => filesize($path) ?: 0,
            'created_at' => filemtime($path) ?: time(),
        ];
    }

    /** @return list<array{file: string, path: string, size: int, created_at: int}> */
    public function listBackups(): array
    {
        $files = glob($this->backupDirectory().DIRECTORY_SEPARATOR.'backup-*.sql') ?: [];
        usort($files, fn ($a, $b) => filemtime($b) <=> filemtime($a));

        return array_map(fn ($path) => [
            'file' => basename($path),
            'path' => $path,
            'size' => filesize($path) ?: 0,
            'created_at' => filemtime($path) ?: 0,
        ], $files);
    }

    public function backupPath(string $file): ?string
    {
        $name = basename($file);
        if (! preg_match('/^backup-\d{8}-\d{6}\.sql$/', $name)) {
            return null;
        }
        $path = $this->backupDirectory().DIRECTORY_SEPARATOR.$name;

        return is_file($path) ? $path : null;
    }

    public function deleteBackup(string $file): bool
    {
        $path = $this->backupPath($file);
        if (! $path) {
            return false;
        }
        unlink($path);

        return true;
    }

    /** Restore a .sql dump into the configured MySQL database. */
    public function restore(string $sqlPath): void
    {
        $client = $this->binary('mysql');
        abort_unless($client, 500, 'mysql client binary not found. Set MYSQL_PATH in .env.');

        $config = config('database.connections.mysql');
        abort_unless($config, 500, 'MySQL connection is not configured.');

        $env = [];
        if (! empty($config['password'])) {
            $env['MYSQL_PWD'] = (string) $config['password'];
        }

        $command = [
            $client,
            '-h', (string) ($config['host'] ?? '127.0.0.1'),
            '-P', (string) ($config['port'] ?? 3306),
            '-u', (string) ($config['username'] ?? 'root'),
            (string) $config['database'],
        ];

        $process = new Process($command, null, $env);
        $process->setTimeout(600);
        $process->setInput(file_get_contents($sqlPath));
        $process->run();

        abort_unless($process->isSuccessful(), 500, 'Restore failed: '.$process->getErrorOutput());

        DB::purge();
    }

    public function databaseSize(): ?int
    {
        try {
            $config = config('database.connections.mysql');
            $row = DB::selectOne(
                'SELECT SUM(data_length + index_length) AS size FROM information_schema.tables WHERE table_schema = ?',
                [$config['database'] ?? null]
            );

            return isset($row->size) ? (int) $row->size : null;
        } catch (\Throwable) {
            return null;
        }
    }
}
