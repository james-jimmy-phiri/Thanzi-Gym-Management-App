<?php

use App\Http\Controllers\AccessController;
use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\AuditLogController;
use App\Http\Controllers\BookingController;
use App\Http\Controllers\ClassController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GymSettingController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\MemberController;
use App\Http\Controllers\MemberImportController;
use App\Http\Controllers\MemberInviteController;
use App\Http\Controllers\MemberPortalController;
use App\Http\Controllers\MessageController;
use App\Http\Controllers\MotivationalContentController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProgressController;
use App\Http\Controllers\ProgressReportController;
use App\Http\Controllers\RatePlanController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\RolePermissionController;
use App\Http\Controllers\StaffController;
use App\Http\Controllers\SubscriptionController;
use App\Http\Controllers\SystemController;
use App\Http\Controllers\TrainerController;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('Welcome', [
        'canLogin' => Route::has('login'),
        'canRegister' => Route::has('register'),
        'laravelVersion' => Application::VERSION,
        'phpVersion' => PHP_VERSION,
    ]);
});

Route::middleware(['auth', 'verified', 'password.changed'])->group(function () {
    Route::get('/dashboard', DashboardController::class)->name('dashboard');
    Route::middleware('perm:access.checkin')->group(function () {
        Route::post('/dashboard/check-in', [DashboardController::class, 'checkIn'])->name('dashboard.check-in');
        Route::get('/access/checkin', [AccessController::class, 'checkIn'])->name('access.checkin');
    });

    Route::middleware('perm:members.create')->group(function () {
        Route::get('/members/import', [MemberImportController::class, 'create'])->name('members.import.create');
        Route::get('/members/import/template', [MemberImportController::class, 'template'])->name('members.import.template');
        Route::post('/members/import', [MemberImportController::class, 'store'])->name('members.import.store');
        Route::get('/members/create', [MemberController::class, 'create'])->name('members.create');
        Route::get('/members/invite', [MemberInviteController::class, 'create'])->name('members.invite.create');
        Route::post('/members/invite', [MemberInviteController::class, 'store'])->name('members.invite.store');
        Route::post('/members/invite/{user}/resend', [MemberInviteController::class, 'resend'])->name('members.invite.resend');
        Route::post('/members/{member}/invite', [MemberController::class, 'invite'])->name('members.invite');
        Route::post('/members', [MemberController::class, 'store'])->name('members.store');
    });

    Route::middleware('perm:members.delete')->group(function () {
        Route::delete('/members/invite/{user}', [MemberInviteController::class, 'destroy'])->name('members.invite.destroy');
        Route::delete('/members/{member}', [MemberController::class, 'destroy'])->name('members.destroy');
    });

    Route::middleware('perm:billing.adjust')->group(function () {
        Route::get('/members/{member}/adjust', [MemberController::class, 'adjustCreate'])->name('members.adjust.create');
        Route::post('/members/{member}/adjustments', [MemberController::class, 'storeAdjustment'])->name('members.adjustments.store');
    });

    Route::middleware('perm:members.edit')->group(function () {
        Route::get('/members/{member}/edit', [MemberController::class, 'edit'])->name('members.edit');
        Route::put('/members/{member}', [MemberController::class, 'update'])->name('members.update');
        Route::patch('/members/{member}', [MemberController::class, 'update']);
    });

    Route::middleware('perm:members.view')->group(function () {
        Route::get('/members', [MemberController::class, 'index'])->name('members.index');
        Route::get('/members/{member}', [MemberController::class, 'show'])->name('members.show');
    });

    Route::middleware('perm:plans.view')->group(function () {
        Route::get('/plans', [RatePlanController::class, 'index'])->name('plans.index');
    });

    Route::middleware('perm:plans.manage')->group(function () {
        Route::post('/plans', [RatePlanController::class, 'store'])->name('plans.store');
        Route::put('/plans/{plan}', [RatePlanController::class, 'update'])->name('plans.update');
        Route::patch('/plans/{plan}', [RatePlanController::class, 'update']);
    });

    Route::middleware('perm:subscriptions.view')->group(function () {
        Route::get('/subscriptions', [SubscriptionController::class, 'index'])->name('subscriptions.index');
    });

    Route::middleware('perm:attendance.view')->group(function () {
        Route::get('/attendance', [AttendanceController::class, 'index'])->name('attendance.index');
        Route::get('/attendance/register', [AttendanceController::class, 'register'])->name('attendance.register');
    });

    Route::middleware('perm:access.checkin,attendance.manage')->group(function () {
        Route::post('/attendance/check-in', [AttendanceController::class, 'checkIn'])->name('attendance.check-in');
        Route::post('/attendance', [AttendanceController::class, 'store'])->name('attendance.store');
        Route::post('/attendance/bulk', [AttendanceController::class, 'bulk'])->name('attendance.bulk');
    });

    Route::middleware('perm:staff.view')->group(function () {
        Route::get('/staff', [StaffController::class, 'index'])->name('staff.index');
    });

    Route::middleware('perm:staff.manage')->group(function () {
        Route::post('/staff', [StaffController::class, 'store'])->name('staff.store');
        Route::put('/staff/{staff}', [StaffController::class, 'update'])->name('staff.update');
        Route::patch('/staff/{staff}', [StaffController::class, 'update']);
        Route::delete('/staff/{staff}', [StaffController::class, 'destroy'])->name('staff.destroy');
    });

    Route::middleware('perm:logs.view')->group(function () {
        Route::get('/logs', [AuditLogController::class, 'index'])->name('logs.index');
    });

    Route::get('/about', function () {
        return Inertia::render('About', [
            'gym' => \App\Models\GymProfile::first()?->only(['name', 'owner_name', 'email', 'phone', 'city', 'country']),
            'appVersion' => '1.0.0',
            'environment' => app()->environment(),
        ]);
    })->name('about');

    Route::middleware('perm:invoices.create')->group(function () {
        Route::get('/invoices/create', [InvoiceController::class, 'create'])->name('invoices.create');
        Route::post('/invoices', [InvoiceController::class, 'store'])->name('invoices.store');
        Route::post('/invoices/{invoice}/send', [InvoiceController::class, 'send'])->name('invoices.send');
    });

    Route::middleware('perm:payments.create')->group(function () {
        Route::get('/payments/create', [PaymentController::class, 'create'])->name('payments.create');
        Route::post('/payments', [PaymentController::class, 'store'])->name('payments.store');
    });

    Route::middleware('perm:invoices.view')->group(function () {
        Route::get('/invoices', [InvoiceController::class, 'index'])->name('invoices.index');
        Route::get('/invoices/{invoice}', [InvoiceController::class, 'show'])->name('invoices.show');
        Route::get('/invoices/{invoice}/pdf', [InvoiceController::class, 'pdf'])->name('invoices.pdf');
    });

    Route::middleware('perm:payments.view')->group(function () {
        Route::get('/payments', [PaymentController::class, 'index'])->name('payments.index');
        Route::get('/payments/{payment}/receipt.pdf', [PaymentController::class, 'receiptPdf'])->name('payments.receipt.pdf');
    });

    Route::middleware('perm:statements.view')->group(function () {
        Route::get('/members/{member}/statement', [MemberController::class, 'statement'])->name('members.statement');
        Route::get('/members/{member}/statement.pdf', [MemberController::class, 'statementPdf'])->name('members.statement.pdf');
    });

    Route::middleware('perm:payments.create')->group(function () {
        Route::post('/payments/{payment}/send', [PaymentController::class, 'send'])->name('payments.send');
    });

    Route::middleware('perm:payments.reverse')->group(function () {
        Route::post('/payments/{payment}/reverse', [PaymentController::class, 'reverse'])->name('payments.reverse');
    });

    Route::middleware('perm:invoices.void')->group(function () {
        Route::post('/invoices/{invoice}/cancel', [InvoiceController::class, 'cancel'])->name('invoices.cancel');
    });

    Route::middleware('perm:progress.view')->group(function () {
        Route::get('/progress', [ProgressController::class, 'index'])->name('progress.index');
    });

    Route::middleware('perm:progress.manage')->group(function () {
        Route::post('/progress/goals', [ProgressController::class, 'storeGoal'])->name('progress.goals.store');
        Route::post('/progress/entries', [ProgressController::class, 'storeEntry'])->name('progress.entries.store');
        Route::post('/progress/reports', [ProgressReportController::class, 'store'])->name('progress.reports.store');
        Route::post('/progress/reports/{report}/approve', [ProgressReportController::class, 'approve'])->name('progress.reports.approve');
        Route::post('/progress/reports/{report}/send', [ProgressReportController::class, 'send'])->name('progress.reports.send');
        Route::get('/progress/reports/{report}/pdf', [ProgressReportController::class, 'pdf'])->name('progress.reports.pdf');
    });

    // Classes & Trainers module — staff and members can browse/book; writes are permission-guarded.
    Route::middleware('perm:bookings.view')->group(function () {
        Route::get('/bookings', [BookingController::class, 'index'])->name('bookings.index');
    });

    Route::middleware('perm:bookings.manage')->group(function () {
        Route::post('/bookings', [BookingController::class, 'store'])->name('bookings.store');
        Route::patch('/bookings/{booking}/status', [BookingController::class, 'updateStatus'])->name('bookings.status');
    });

    Route::middleware('perm:classes.view')->group(function () {
        Route::get('/classes', [ClassController::class, 'index'])->name('classes.index');
        Route::get('/classes/aerobics', [ClassController::class, 'aerobics'])->name('classes.aerobics');
    });

    Route::middleware('perm:trainers.view')->group(function () {
        Route::get('/trainers', [TrainerController::class, 'index'])->name('trainers.index');
        Route::get('/trainers/{trainer}', [TrainerController::class, 'show'])->name('trainers.show');
    });

    Route::middleware('perm:trainers.rate')->group(function () {
        Route::post('/trainers/{trainer}/rate', [TrainerController::class, 'rate'])->name('trainers.rate');
    });

    Route::middleware('perm:classes.manage')->group(function () {
        Route::post('/classes', [ClassController::class, 'store'])->name('classes.store');
        Route::put('/classes/{class}', [ClassController::class, 'update'])->name('classes.update');
        Route::patch('/classes/{class}', [ClassController::class, 'update']);
        Route::delete('/classes/{class}', [ClassController::class, 'destroy'])->name('classes.destroy');
    });

    Route::middleware('perm:trainers.manage')->group(function () {
        Route::post('/trainers', [TrainerController::class, 'store'])->name('trainers.store');
        Route::put('/trainers/{trainer}', [TrainerController::class, 'update'])->name('trainers.update');
        Route::patch('/trainers/{trainer}', [TrainerController::class, 'update']);
    });

    Route::middleware('perm:reports.view')->group(function () {
        Route::get('/reports', [ReportController::class, 'index'])->name('reports.index');
    });

    Route::middleware('perm:reports.export')->group(function () {
        Route::get('/reports/export', [ReportController::class, 'export'])->name('reports.export');
    });

    Route::middleware('perm:messages.view')->group(function () {
        Route::get('/messages', [MessageController::class, 'index'])->name('messages.index');
    });

    Route::middleware('perm:messages.manage')->group(function () {
        Route::post('/messages/{log}/retry', [MessageController::class, 'retry'])->name('messages.retry');
    });

    Route::middleware('perm:messages.templates')->group(function () {
        Route::get('/messages/templates', [MessageController::class, 'templates'])->name('messages.templates');
        Route::post('/messages/templates', [MessageController::class, 'storeTemplate'])->name('messages.templates.store');
        Route::put('/messages/templates/{template}', [MessageController::class, 'updateTemplate'])->name('messages.templates.update');
        Route::patch('/messages/templates/{template}', [MessageController::class, 'updateTemplate']);

        Route::get('/messages/motivation', [MotivationalContentController::class, 'index'])->name('messages.motivation');
        Route::post('/messages/motivation', [MotivationalContentController::class, 'store'])->name('messages.motivation.store');
        Route::match(['put', 'post'], '/messages/motivation/{motivational}', [MotivationalContentController::class, 'update'])->name('messages.motivation.update');
        Route::delete('/messages/motivation/{motivational}', [MotivationalContentController::class, 'destroy'])->name('messages.motivation.destroy');
    });

    Route::middleware('perm:settings.manage')->group(function () {
        Route::get('/settings', [GymSettingController::class, 'edit'])->name('settings.edit');
        Route::put('/settings', [GymSettingController::class, 'update'])->name('settings.update');
        Route::patch('/settings', [GymSettingController::class, 'update']);
    });

    Route::middleware('perm:access.manage')->group(function () {
        Route::get('/access/roles', [RolePermissionController::class, 'index'])->name('access.roles');
        Route::put('/access/roles', [RolePermissionController::class, 'update'])->name('access.roles.update');
    });

    Route::middleware('perm:system.manage')->group(function () {
        Route::get('/system', [SystemController::class, 'index'])->name('system.index');
        Route::post('/system/backups', [SystemController::class, 'storeBackup'])->name('system.backups.store');
        Route::get('/system/backups/{file}/download', [SystemController::class, 'downloadBackup'])->name('system.backups.download');
        Route::delete('/system/backups/{file}', [SystemController::class, 'deleteBackup'])->name('system.backups.destroy');
        Route::post('/system/backups/restore', [SystemController::class, 'restoreBackup'])->name('system.backups.restore');
    });

    Route::get('/invite/complete', [MemberInviteController::class, 'complete'])->name('invite.complete');
    Route::post('/invite/complete', [MemberInviteController::class, 'storeComplete'])->name('invite.complete.store');
    Route::get('/me', [MemberPortalController::class, 'show'])->name('me.show');
    Route::put('/me', [MemberPortalController::class, 'update'])->name('me.update');

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
