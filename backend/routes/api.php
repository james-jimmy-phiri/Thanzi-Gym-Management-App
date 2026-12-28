<?php

use App\Http\Controllers\Api\AttendanceApiController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ClientPortalController;
use App\Http\Controllers\Api\DashboardApiController;
use App\Http\Controllers\Api\TrainingApiController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::post('auth/login', [AuthController::class, 'login'])
        ->middleware('throttle:10,1')
        ->name('api.auth.login');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('auth/me', [AuthController::class, 'me'])->name('api.auth.me');
        Route::post('auth/logout', [AuthController::class, 'logout'])->name('api.auth.logout');

        Route::post('auth/change-password', [AuthController::class, 'changePassword'])
            ->name('api.auth.change-password');

        Route::get('account/profile', [AuthController::class, 'accountProfile'])
            ->name('api.account.profile');
        Route::put('account/profile', [AuthController::class, 'updateAccountProfile'])
            ->name('api.account.profile.update');
        Route::post('account/avatar', [AuthController::class, 'updateAvatar'])
            ->name('api.account.avatar');

        Route::get('dashboard', [DashboardApiController::class, 'index'])
            ->name('api.dashboard');

        Route::get('client/dashboard', [ClientPortalController::class, 'dashboard'])
            ->name('api.client.dashboard');
        Route::get('client/profile', [ClientPortalController::class, 'profile'])
            ->name('api.client.profile');
        Route::put('client/profile', [ClientPortalController::class, 'updateProfile'])
            ->name('api.client.profile.update');
        Route::put('client/onboarding', [ClientPortalController::class, 'onboarding'])
            ->name('api.client.onboarding');
        Route::get('client/notifications', [ClientPortalController::class, 'notifications'])
            ->name('api.client.notifications');
        Route::post('client/notifications/read-all', [ClientPortalController::class, 'readAllNotifications'])
            ->name('api.client.notifications.read-all');
        Route::post('client/notifications/{notification}/read', [ClientPortalController::class, 'readNotification'])
            ->name('api.client.notifications.read');
        Route::get('client/exercises', [ClientPortalController::class, 'exercises'])
            ->name('api.client.exercises');
        Route::post('client/progress', [ClientPortalController::class, 'storeProgress'])
            ->name('api.client.progress.store');
        Route::get('client/motivational', [ClientPortalController::class, 'motivational'])
            ->name('api.client.motivational');
        Route::get('client/invoices/{invoice}/pdf', [ClientPortalController::class, 'invoicePdf'])
            ->name('api.client.invoices.pdf');
        Route::get('client/payments/{payment}/receipt.pdf', [ClientPortalController::class, 'receiptPdf'])
            ->name('api.client.payments.receipt');

        Route::post('attendance/check-in', [AttendanceApiController::class, 'checkIn'])
            ->name('api.attendance.check-in');
        Route::get('attendance/roster', [AttendanceApiController::class, 'roster'])
            ->name('api.attendance.roster');
        Route::get('attendance/summary', [AttendanceApiController::class, 'summary'])
            ->name('api.attendance.summary');
        Route::post('attendance/mark', [AttendanceApiController::class, 'mark'])
            ->name('api.attendance.mark');
        Route::post('attendance/bulk', [AttendanceApiController::class, 'bulk'])
            ->name('api.attendance.bulk');

        // Members, plans & subscriptions (staff directory)
        Route::get('members', [TrainingApiController::class, 'members'])
            ->middleware('perm:members.view')
            ->name('api.members');
        Route::get('plans', [TrainingApiController::class, 'plans'])
            ->middleware('perm:plans.view')
            ->name('api.plans');
        Route::get('subscriptions', [TrainingApiController::class, 'subscriptions'])
            ->middleware('perm:subscriptions.view')
            ->name('api.subscriptions');

        // Classes, trainers & bookings (all authenticated roles)
        Route::get('classes', [TrainingApiController::class, 'classes'])->name('api.classes');
        Route::get('trainers', [TrainingApiController::class, 'trainers'])->name('api.trainers');
        Route::get('trainers/{trainer}', [TrainingApiController::class, 'trainerShow'])->name('api.trainers.show');
        Route::post('trainers/{trainer}/rate', [TrainingApiController::class, 'rateTrainer'])->name('api.trainers.rate');
        Route::get('bookings', [TrainingApiController::class, 'bookings'])->name('api.bookings');
        Route::post('bookings', [TrainingApiController::class, 'storeBooking'])->name('api.bookings.store');
        Route::patch('bookings/{booking}/status', [TrainingApiController::class, 'updateBookingStatus'])
            ->name('api.bookings.status');

        // Staff management, activity logs & settings/about
        Route::get('staff', [TrainingApiController::class, 'staff'])
            ->middleware('perm:staff.view')
            ->name('api.staff');
        Route::post('staff', [TrainingApiController::class, 'storeStaff'])
            ->middleware('perm:staff.manage')
            ->name('api.staff.store');
        Route::put('staff/{staff}', [TrainingApiController::class, 'updateStaff'])
            ->middleware('perm:staff.manage')
            ->name('api.staff.update');
        Route::delete('staff/{staff}', [TrainingApiController::class, 'destroyStaff'])
            ->middleware('perm:staff.manage')
            ->name('api.staff.destroy');

        Route::get('logs', [TrainingApiController::class, 'logs'])
            ->middleware('perm:logs.view')
            ->name('api.logs');

        Route::get('gym/info', [TrainingApiController::class, 'gymInfo'])->name('api.gym.info');
        Route::put('gym/info', [TrainingApiController::class, 'updateGymInfo'])
            ->middleware('perm:settings.manage')
            ->name('api.gym.update');
    });
});
