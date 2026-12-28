import 'package:flutter/material.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/api/api_client.dart';
import 'package:thanzi_gym/services/auth_service.dart';
import 'package:thanzi_gym/ui/bookings_page.dart';
import 'package:thanzi_gym/ui/gym_settings_page.dart';
import 'package:thanzi_gym/ui/logs_page.dart';
import 'package:thanzi_gym/ui/system_page.dart';
import 'package:thanzi_gym/ui/trainers_page.dart';

class MorePage extends StatelessWidget {
  const MorePage({
    super.key,
    required this.apiClient,
    required this.session,
    this.embedded = false,
  });

  final ApiClient apiClient;
  final UserSession session;
  final bool embedded;

  @override
  Widget build(BuildContext context) {
    final canManageStaff = session.hasRole(const ['admin', 'owner', 'manager']);
    final canViewLogs = session.hasRole(const ['admin', 'owner', 'manager', 'auditor']);
    final canEditSettings = session.hasRole(const ['admin', 'owner']);

    final items = <_MoreItem>[
      _MoreItem(
        icon: Icons.event_note_outlined,
        title: 'Appointments & Bookings',
        subtitle: 'Group classes & private sessions',
        page: BookingsPage(
          apiClient: apiClient,
          isMember: false,
          canManage: session.hasRole(const ['admin', 'owner', 'manager', 'reception', 'trainer']),
        ),
      ),
      _MoreItem(
        icon: Icons.sports_martial_arts_outlined,
        title: 'Trainers',
        subtitle: 'Profiles, ratings & private booking',
        page: TrainersPage(apiClient: apiClient, isMember: false),
      ),
      if (canManageStaff)
        _MoreItem(
          icon: Icons.badge_outlined,
          title: 'Staff & Users',
          subtitle: 'Accounts, roles, create/edit/delete',
          page: SystemPage(
            apiClient: apiClient,
            canManageStaff: true,
            canViewLogs: canViewLogs,
            canEditSettings: canEditSettings,
          ),
        ),
      if (canViewLogs)
        _MoreItem(
          icon: Icons.history_outlined,
          title: 'Activity Logs',
          subtitle: 'Audit trail & 7-day trend chart',
          page: LogsPage(apiClient: apiClient),
        ),
      if (canEditSettings)
        _MoreItem(
          icon: Icons.settings_outlined,
          title: 'Settings',
          subtitle: 'Gym profile, prefixes & billing cutoff',
          page: GymSettingsPage(apiClient: apiClient),
        ),
      _MoreItem(
        icon: Icons.info_outline,
        title: 'About the app',
        subtitle: 'Version, gym contact & platform info',
        page: GymSettingsPage(apiClient: apiClient, aboutOnly: true),
      ),
    ];

    final list = ListView.separated(
      padding: EdgeInsets.fromLTRB(
        16,
        14,
        16,
        embedded ? kFloatingNavBottomClearance : 20,
      ),
      itemCount: items.length,
      separatorBuilder: (_, _) => const SizedBox(height: 8),
      itemBuilder: (context, i) {
        final item = items[i];
        return GlassCard(
          child: ListTile(
            leading: Icon(item.icon, color: Theme.of(context).colorScheme.primary),
            title: Text(item.title, style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text(item.subtitle, style: const TextStyle(fontSize: 12)),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => item.page),
            ),
          ),
        );
      },
    );

    if (embedded) return list;

    final t = LiquidGlassTheme.of(context);
    return Scaffold(
      backgroundColor: t.pageBg,
      appBar: AppBar(title: const Text('More')),
      body: AmbientBackground(theme: t, child: list),
    );
  }
}

class _MoreItem {
  const _MoreItem({required this.icon, required this.title, required this.subtitle, required this.page});
  final IconData icon;
  final String title;
  final String subtitle;
  final Widget page;
}
