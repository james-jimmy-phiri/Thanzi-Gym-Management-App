<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rate_plans', function (Blueprint $table) {
            $table->string('category')->nullable()->after('conditions')->index();
        });

        Schema::table('members', function (Blueprint $table) {
            $table->string('membership_category')->nullable()->after('status')->index();
        });

        Schema::table('gym_profiles', function (Blueprint $table) {
            $table->unsignedSmallInteger('invoice_due_days')->default(0)->after('billing_cutoff_day');
            $table->unsignedSmallInteger('overdue_grace_days')->default(0)->after('invoice_due_days');
        });
    }

    public function down(): void
    {
        Schema::table('gym_profiles', function (Blueprint $table) {
            $table->dropColumn(['invoice_due_days', 'overdue_grace_days']);
        });
        Schema::table('members', function (Blueprint $table) {
            $table->dropColumn('membership_category');
        });
        Schema::table('rate_plans', function (Blueprint $table) {
            $table->dropColumn('category');
        });
    }
};
