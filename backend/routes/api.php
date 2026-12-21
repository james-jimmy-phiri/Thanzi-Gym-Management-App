<?php

use App\Http\Controllers\Api\AttendanceApiController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ClientPortalController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::post('auth/login', [AuthController::class, 'login'])
        ->middleware('throttle:10,1')
        ->name('api.auth.login');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('auth/me', [AuthController::class, 'me'])->name('api.auth.me');
        Route::post('auth/logout', [AuthController::class, 'logout'])->name('api.auth.logout');

        Route::get('client/dashboard', [ClientPortalController::class, 'dashboard'])
            ->name('api.client.dashboard');

        Route::post('attendance/check-in', [AttendanceApiController::class, 'checkIn'])
            ->name('api.attendance.check-in');
        Route::get('attendance/roster', [AttendanceApiController::class, 'roster'])
            ->name('api.attendance.roster');
        Route::post('attendance/mark', [AttendanceApiController::class, 'mark'])
            ->name('api.attendance.mark');
    });
});
