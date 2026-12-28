<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\GymProfile;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class GymSettingController extends Controller
{
    public function edit(): Response
    {
        return Inertia::render('Settings/Index', [
            'gym' => GymProfile::current(),
            'paymentMethodOptions' => \App\Models\Payment::DEFAULT_METHODS,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $gym = GymProfile::current();
        $before = $gym->toArray();

        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'owner_name' => ['nullable', 'string', 'max:160'],
            'email' => ['nullable', 'email'],
            'phone' => ['nullable', 'string', 'max:32'],
            'whatsapp_number' => ['nullable', 'string', 'max:32'],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:120'],
            'country' => ['nullable', 'string', 'max:120'],
            'latitude' => ['nullable', 'numeric'],
            'longitude' => ['nullable', 'numeric'],
            'timezone' => ['required', 'string', 'max:64'],
            'currency' => ['required', 'string', 'max:8'],
            'invoice_prefix' => ['required', 'string', 'max:12'],
            'receipt_prefix' => ['required', 'string', 'max:12'],
            'member_prefix' => ['required', 'string', 'max:12'],
            'billing_cutoff_day' => ['required', 'integer', 'min:1', 'max:28'],
            'invoice_due_days' => ['required', 'integer', 'min:0', 'max:365'],
            'overdue_grace_days' => ['required', 'integer', 'min:0', 'max:90'],
            'billing_run_day' => ['required', 'integer', 'min:0', 'max:6'],
            'payment_methods' => ['nullable', 'array', 'min:1'],
            'payment_methods.*' => ['string', 'max:40', 'distinct'],
        ]);

        $settings = $gym->settings ?? [];
        if ($request->has('payment_methods')) {
            $settings['payment_methods'] = array_values($request->input('payment_methods', []));
        }
        $data['settings'] = $settings;

        $gym->update($data);
        AuditLog::record('gym.updated', GymProfile::class, $gym->id, $before, $gym->fresh()->toArray());

        return back()->with('success', 'Gym profile saved.');
    }
}
