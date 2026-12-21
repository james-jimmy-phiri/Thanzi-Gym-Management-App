<?php

use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GymSettingController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\MemberController;
use App\Http\Controllers\MessageController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProgressController;
use App\Http\Controllers\ProgressReportController;
use App\Http\Controllers\RatePlanController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\StaffController;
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

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/dashboard', DashboardController::class)->name('dashboard');

    Route::middleware('role:admin,owner,manager,reception')->group(function () {
        Route::get('/members/create', [MemberController::class, 'create'])->name('members.create');
        Route::get('/members/{member}/edit', [MemberController::class, 'edit'])->name('members.edit');
        Route::post('/members', [MemberController::class, 'store'])->name('members.store');
        Route::put('/members/{member}', [MemberController::class, 'update'])->name('members.update');
        Route::patch('/members/{member}', [MemberController::class, 'update']);
    });

    Route::middleware('role:admin,owner,manager,reception,auditor')->group(function () {
        Route::get('/members', [MemberController::class, 'index'])->name('members.index');
        Route::get('/members/{member}', [MemberController::class, 'show'])->name('members.show');
    });

    Route::middleware('role:admin,owner,manager,trainer')->group(function () {
        Route::get('/attendance', [AttendanceController::class, 'index'])->name('attendance.index');
        Route::post('/attendance/check-in', [AttendanceController::class, 'checkIn'])->name('attendance.check-in');
        Route::post('/attendance', [AttendanceController::class, 'store'])->name('attendance.store');
    });

    Route::middleware('role:admin,owner,manager')->group(function () {
        Route::get('/plans', [RatePlanController::class, 'index'])->name('plans.index');
        Route::post('/plans', [RatePlanController::class, 'store'])->name('plans.store');
        Route::put('/plans/{plan}', [RatePlanController::class, 'update'])->name('plans.update');
        Route::patch('/plans/{plan}', [RatePlanController::class, 'update']);

        Route::get('/staff', [StaffController::class, 'index'])->name('staff.index');
        Route::post('/staff', [StaffController::class, 'store'])->name('staff.store');
        Route::put('/staff/{staff}', [StaffController::class, 'update'])->name('staff.update');
        Route::patch('/staff/{staff}', [StaffController::class, 'update']);
    });

    Route::middleware('role:admin,owner,manager,reception')->group(function () {
        Route::get('/invoices/create', [InvoiceController::class, 'create'])->name('invoices.create');
        Route::post('/invoices', [InvoiceController::class, 'store'])->name('invoices.store');
        Route::post('/invoices/{invoice}/send', [InvoiceController::class, 'send'])->name('invoices.send');
        Route::get('/payments/create', [PaymentController::class, 'create'])->name('payments.create');
        Route::post('/payments', [PaymentController::class, 'store'])->name('payments.store');
    });

    Route::middleware('role:admin,owner,manager,reception,cashier,auditor')->group(function () {
        Route::get('/invoices', [InvoiceController::class, 'index'])->name('invoices.index');
        Route::get('/invoices/{invoice}', [InvoiceController::class, 'show'])->name('invoices.show');
        Route::get('/payments', [PaymentController::class, 'index'])->name('payments.index');
        Route::get('/members/{member}/statement', [MemberController::class, 'statement'])->name('members.statement');
    });

    Route::middleware('role:admin,owner,manager,reception,cashier')->group(function () {
        Route::post('/payments/{payment}/send', [PaymentController::class, 'send'])->name('payments.send');
    });

    Route::middleware('role:admin,owner,manager')->group(function () {
        Route::post('/payments/{payment}/reverse', [PaymentController::class, 'reverse'])->name('payments.reverse');
        Route::post('/invoices/{invoice}/cancel', [InvoiceController::class, 'cancel'])->name('invoices.cancel');
    });

    Route::middleware('role:admin,owner,manager,trainer')->group(function () {
        Route::get('/progress', [ProgressController::class, 'index'])->name('progress.index');
        Route::post('/progress/goals', [ProgressController::class, 'storeGoal'])->name('progress.goals.store');
        Route::post('/progress/entries', [ProgressController::class, 'storeEntry'])->name('progress.entries.store');
        Route::post('/progress/reports', [ProgressReportController::class, 'store'])->name('progress.reports.store');
        Route::post('/progress/reports/{report}/approve', [ProgressReportController::class, 'approve'])->name('progress.reports.approve');
        Route::post('/progress/reports/{report}/send', [ProgressReportController::class, 'send'])->name('progress.reports.send');
    });

    Route::middleware('role:admin,owner,manager,auditor')->group(function () {
        Route::get('/reports', [ReportController::class, 'index'])->name('reports.index');
        Route::get('/reports/export', [ReportController::class, 'export'])->name('reports.export');
    });

    Route::middleware('role:admin,owner,manager,reception,cashier,auditor')->group(function () {
        Route::get('/messages', [MessageController::class, 'index'])->name('messages.index');
    });

    Route::middleware('role:admin,owner,manager,reception,cashier')->group(function () {
        Route::post('/messages/{log}/retry', [MessageController::class, 'retry'])->name('messages.retry');
    });

    Route::middleware('role:admin,owner,manager')->group(function () {
        Route::get('/messages/templates', [MessageController::class, 'templates'])->name('messages.templates');
        Route::post('/messages/templates', [MessageController::class, 'storeTemplate'])->name('messages.templates.store');
        Route::put('/messages/templates/{template}', [MessageController::class, 'updateTemplate'])->name('messages.templates.update');
        Route::patch('/messages/templates/{template}', [MessageController::class, 'updateTemplate']);
    });

    Route::middleware('role:admin,owner')->group(function () {
        Route::get('/settings', [GymSettingController::class, 'edit'])->name('settings.edit');
        Route::put('/settings', [GymSettingController::class, 'update'])->name('settings.update');
        Route::patch('/settings', [GymSettingController::class, 'update']);
    });

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
