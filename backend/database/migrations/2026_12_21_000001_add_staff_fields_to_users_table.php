<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('phone')->nullable()->unique()->after('email');
            $table->string('role', 32)->default('manager')->index()->after('phone');
            $table->string('status', 32)->default('active')->after('role');
            $table->timestamp('last_login_at')->nullable()->after('remember_token');
            $table->foreignId('member_id')->nullable()->after('last_login_at');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['phone', 'role', 'status', 'last_login_at', 'member_id']);
        });
    }
};
