<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('memberships', function (Blueprint $table) {
            $table->boolean('auto_bill')->default(false)->after('status');
            $table->unsignedTinyInteger('auto_bill_days')->default(3)->after('auto_bill');
        });
    }

    public function down(): void
    {
        Schema::table('memberships', function (Blueprint $table) {
            $table->dropColumn(['auto_bill', 'auto_bill_days']);
        });
    }
};
