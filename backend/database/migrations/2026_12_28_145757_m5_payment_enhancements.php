<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            // Payments record date AND time (FR-M5-02).
            $table->dateTime('paid_on')->change();
            // Optional link to the subscription/package being paid for.
            $table->foreignId('membership_id')->nullable()->after('member_id')->constrained('memberships')->nullOnDelete();
            // Proof of payment (receipt screenshot / bank slip).
            $table->string('proof_path')->nullable()->after('notes');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('membership_id');
            $table->dropColumn('proof_path');
            $table->date('paid_on')->change();
        });
    }
};
