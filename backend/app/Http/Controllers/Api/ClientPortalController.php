<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\GymProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClientPortalController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isMember() && $user->member, 403, 'Client profile not linked.');

        $member = $user->member()->with([
            'currentMembership.ratePlan',
            'attendanceRecords' => fn ($q) => $q->with('session')->latest('marked_at')->limit(30),
            'invoices' => fn ($q) => $q->latest()->limit(12),
            'payments' => fn ($q) => $q->latest()->limit(12),
            'progressEntries' => fn ($q) => $q->latest('measured_on')->limit(12),
            'progressGoals',
        ])->first();

        return response()->json([
            'gym' => GymProfile::current()->only(['name', 'currency', 'whatsapp_number']),
            'member' => [
                'id' => $member->id,
                'member_number' => $member->member_number,
                'name' => $member->full_name,
                'phone' => $member->phone,
                'email' => $member->email,
                'status' => $member->status,
                'joined_on' => $member->joined_on?->toDateString(),
                'qr_token' => $member->qr_token,
                'qr_payload' => 'thanzi:member:'.$member->qr_token,
                'balance' => $member->outstandingBalance(),
                'plan' => $member->currentMembership?->ratePlan?->only(['name', 'amount', 'frequency']),
            ],
            'attendance' => $member->attendanceRecords,
            'invoices' => $member->invoices,
            'payments' => $member->payments,
            'goals' => $member->progressGoals,
            'progress' => $member->progressEntries,
        ]);
    }
}
