<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('memberships', function (Blueprint $table) {
            $table->dateTime('starts_on')->nullable()->change();
            $table->dateTime('ends_on')->nullable()->change();
            $table->string('payment_terms', 16)->default('prepaid')->after('status');
            $table->decimal('discount_percent', 5, 2)->nullable()->after('payment_terms');
        });

        Schema::table('rate_plans', function (Blueprint $table) {
            $table->decimal('discount_percent', 5, 2)->default(0)->after('is_active');
        });

        Schema::table('account_adjustments', function (Blueprint $table) {
            $table->foreignId('invoice_id')->nullable()->after('member_id')->constrained('invoices')->nullOnDelete();
        });

        Schema::table('gym_profiles', function (Blueprint $table) {
            $table->unsignedTinyInteger('billing_run_day')->default(3)->after('overdue_grace_days');
        });

        Schema::create('member_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained()->cascadeOnDelete();
            $table->string('type', 40)->default('general');
            $table->string('title');
            $table->text('body')->nullable();
            $table->json('data')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            $table->index(['member_id', 'read_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('member_notifications');

        Schema::table('gym_profiles', function (Blueprint $table) {
            $table->dropColumn('billing_run_day');
        });

        Schema::table('account_adjustments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('invoice_id');
        });

        Schema::table('rate_plans', function (Blueprint $table) {
            $table->dropColumn('discount_percent');
        });

        Schema::table('memberships', function (Blueprint $table) {
            $table->dropColumn(['payment_terms', 'discount_percent']);
            $table->date('starts_on')->nullable()->change();
            $table->date('ends_on')->nullable()->change();
        });
    }
};
