<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendance_sessions', function (Blueprint $table) {
            $table->string('dedupe_key', 120)->nullable()->unique()->after('id');
        });

        DB::table('attendance_sessions')->orderBy('id')->chunk(100, function ($sessions) {
            foreach ($sessions as $session) {
                DB::table('attendance_sessions')->where('id', $session->id)->update([
                    'dedupe_key' => implode('|', [
                        $session->session_date,
                        $session->name,
                        $session->trainer_id ?? 0,
                    ]),
                ]);
            }
        });
    }

    public function down(): void
    {
        Schema::table('attendance_sessions', function (Blueprint $table) {
            $table->dropUnique(['dedupe_key']);
            $table->dropColumn('dedupe_key');
        });
    }
};
