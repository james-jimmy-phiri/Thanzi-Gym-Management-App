<?php

namespace App\Http\Middleware;

use App\Models\GymProfile;
use App\Models\Invoice;
use App\Models\Member;
use App\Models\MessageLog;
use App\Models\ProgressReport;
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

        $notifications = $this->notifications($request);

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user(),
            ],
            'gym' => $gym?->only([
                'name', 'logo_path', 'currency', 'timezone', 'invoice_prefix',
                'receipt_prefix', 'member_prefix', 'whatsapp_number',
            ]),
            'notifications' => $notifications,
            'flash' => [
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
            ],
        ];
    }

    /**
     * Live operational alerts shown in the top-bar notification dropdown.
     *
     * @return array<int, array{icon: string, label: string, detail: string, href: string, tone: string}>
     */
    private function notifications(Request $request): array
    {
        $user = $request->user();

        if (! $user || $user->isMember() || ! Schema::hasTable('members')) {
            return [];
        }

        $items = [];

        if ($user->hasRole('admin', 'owner', 'manager', 'reception', 'auditor', 'trainer')) {
            $expiring = Member::query()
                ->whereHas('currentMembership', fn ($q) => $q
                    ->where('status', 'active')
                    ->whereNotNull('ends_on')
                    ->whereBetween('ends_on', [today(), today()->addDays(14)]))
                ->count();

            if ($expiring > 0) {
                $items[] = [
                    'icon' => 'event_busy',
                    'label' => $expiring.' membership'.($expiring > 1 ? 's' : '').' expiring in 14 days',
                    'detail' => 'Clients',
                    'href' => route('members.index'),
                    'tone' => 'amber',
                ];
            }
        }

        if ($user->canAccessFinance()) {
            $overdue = Invoice::query()->where('status', 'overdue')->count();
            if ($overdue > 0) {
                $items[] = [
                    'icon' => 'receipt_long',
                    'label' => $overdue.' overdue invoice'.($overdue > 1 ? 's' : ''),
                    'detail' => 'Invoices',
                    'href' => route('invoices.index'),
                    'tone' => 'red',
                ];
            }

            $failed = MessageLog::query()->where('status', 'failed')->count();
            if ($failed > 0) {
                $items[] = [
                    'icon' => 'mark_chat_unread',
                    'label' => $failed.' failed WhatsApp message'.($failed > 1 ? 's' : ''),
                    'detail' => 'Messages',
                    'href' => route('messages.index'),
                    'tone' => 'red',
                ];
            }
        }

        if ($user->hasRole('admin', 'owner', 'manager', 'trainer') && Schema::hasTable('progress_reports')) {
            $drafts = ProgressReport::query()->where('status', 'draft')->count();
            if ($drafts > 0) {
                $items[] = [
                    'icon' => 'rate_review',
                    'label' => $drafts.' progress report'.($drafts > 1 ? 's' : '').' awaiting approval',
                    'detail' => 'Progress',
                    'href' => route('progress.index'),
                    'tone' => 'violet',
                ];
            }
        }

        return $items;
    }
}
