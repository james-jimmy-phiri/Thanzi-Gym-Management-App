<?php

namespace App\Http\Middleware;

use App\Models\GymProfile;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $gym = Schema::hasTable('gym_profiles')
            ? GymProfile::query()->first()
            : null;

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user(),
            ],
            'gym' => $gym?->only([
                'name', 'logo_path', 'currency', 'timezone', 'invoice_prefix',
                'receipt_prefix', 'member_prefix', 'whatsapp_number',
            ]),
            'flash' => [
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
            ],
        ];
    }
}
