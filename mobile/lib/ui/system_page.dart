import 'package:flutter/material.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/api/api_client.dart';
import 'package:thanzi_gym/ui/gym_settings_page.dart';
import 'package:thanzi_gym/ui/logs_page.dart';

class SystemPage extends StatelessWidget {
  const SystemPage({
    super.key,
    required this.apiClient,
    required this.canManageStaff,
    this.canViewLogs = true,
    this.canEditSettings = false,
    this.initialIndex = 0,
  });

  final ApiClient apiClient;
  final bool canManageStaff;
  final bool canViewLogs;
  final bool canEditSettings;
  final int initialIndex;

  @override
  Widget build(BuildContext context) {
    final tabs = <Tab>[
      if (canManageStaff) const Tab(text: 'Staff'),
      if (canViewLogs) const Tab(text: 'Activity'),
      if (canEditSettings) const Tab(text: 'Settings'),
      const Tab(text: 'About'),
    ];
    final views = <Widget>[
      if (canManageStaff) _StaffTab(apiClient: apiClient),
      if (canViewLogs) LogsList(apiClient: apiClient),
      if (canEditSettings) GymSettingsPage(apiClient: apiClient, embedded: true),
      GymSettingsPage(apiClient: apiClient, aboutOnly: true, embedded: true),
    ];

    final t = LiquidGlassTheme.of(context);
    return DefaultTabController(
      length: tabs.length,
      initialIndex: initialIndex.clamp(0, tabs.length - 1),
      child: Scaffold(
        backgroundColor: t.pageBg,
        appBar: AppBar(
          title: const Text('System'),
          bottom: TabBar(
            isScrollable: tabs.length > 3,
            tabs: tabs,
          ),
        ),
        body: AmbientBackground(
          theme: t,
          child: TabBarView(children: views),
        ),
      ),
    );
  }
}

class _StaffTab extends StatefulWidget {
  const _StaffTab({required this.apiClient});
  final ApiClient apiClient;

  @override
  State<_StaffTab> createState() => _StaffTabState();
}

class _StaffTabState extends State<_StaffTab> {
  List<dynamic> _staff = [];
  List<String> _roles = const ['admin', 'owner', 'manager', 'reception', 'cashier', 'trainer', 'auditor'];
  Map<String, dynamic> _stats = {};
  String _q = '';
  String _roleFilter = '';
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final params = <String, String>{};
      if (_q.isNotEmpty) params['q'] = _q;
      if (_roleFilter.isNotEmpty) params['role'] = _roleFilter;
      final query = params.entries.map((e) => '${e.key}=${Uri.encodeComponent(e.value)}').join('&');
      final data = await widget.apiClient.get('/staff${query.isEmpty ? '' : '?$query'}');
      if (!mounted) return;
      setState(() {
        _staff = data['staff'] as List? ?? [];
        _stats = data['stats'] as Map<String, dynamic>? ?? {};
        final roles = (data['roles'] as List?)?.cast<String>();
        if (roles != null && roles.isNotEmpty) _roles = roles;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e is ApiException ? e.message : 'Could not load staff.';
        _loading = false;
      });
    }
  }

  Future<void> _openEditor([Map<String, dynamic>? existing]) async {
    final nameCtrl = TextEditingController(text: existing?['name']?.toString() ?? '');
    final emailCtrl = TextEditingController(text: existing?['email']?.toString() ?? '');
    final phoneCtrl = TextEditingController(text: existing?['phone']?.toString() ?? '');
    final passCtrl = TextEditingController();
    var role = existing?['role']?.toString() ?? 'reception';
    var status = existing?['status']?.toString() ?? 'active';

    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: Text(existing == null ? 'New staff account' : 'Edit staff account'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full name', isDense: true)),
                const SizedBox(height: 8),
                TextField(controller: emailCtrl, decoration: const InputDecoration(labelText: 'Email', isDense: true)),
                const SizedBox(height: 8),
                TextField(controller: phoneCtrl, decoration: const InputDecoration(labelText: 'Phone', isDense: true)),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: role,
                  decoration: const InputDecoration(labelText: 'Primary role', isDense: true),
                  items: _roles.map((r) => DropdownMenuItem(value: r, child: Text(r))).toList(),
                  onChanged: (v) => setDlg(() => role = v ?? role),
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: status,
                  decoration: const InputDecoration(labelText: 'Status', isDense: true),
                  items: const ['active', 'suspended', 'inactive']
                      .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                      .toList(),
                  onChanged: (v) => setDlg(() => status = v ?? status),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: passCtrl,
                  obscureText: true,
                  decoration: InputDecoration(
                    labelText: existing == null ? 'Password (min 8 chars)' : 'New password (optional)',
                    isDense: true,
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(
              onPressed: () async {
                final payload = <String, dynamic>{
                  'name': nameCtrl.text.trim(),
                  'email': emailCtrl.text.trim(),
                  'phone': phoneCtrl.text.trim().isEmpty ? null : phoneCtrl.text.trim(),
                  'role': role,
                  'status': status,
                  if (passCtrl.text.isNotEmpty) 'password': passCtrl.text,
                };
                try {
                  if (existing == null) {
                    await widget.apiClient.post('/staff', payload);
                  } else {
                    await widget.apiClient.put('/staff/${existing['id']}', payload);
                  }
                  if (ctx.mounted) Navigator.pop(ctx, true);
                } catch (e) {
                  if (!ctx.mounted) return;
                  ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text(e is ApiException ? e.message : 'Save failed.')),
                  );
                }
              },
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );

    nameCtrl.dispose();
    emailCtrl.dispose();
    phoneCtrl.dispose();
    passCtrl.dispose();

    if (saved == true) _load();
  }

  Future<void> _deleteStaff(Map<String, dynamic> s) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete staff account?'),
        content: Text('Delete ${s['name']}? They will lose access immediately.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: FilledButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirm != true) return;
    try {
      await widget.apiClient.delete('/staff/${s['id']}');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Staff deleted.')));
      _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e is ApiException ? e.message : 'Delete failed.')),
      );
    }
  }

  Color _statusColor(String s) => s == 'active' ? Colors.green : (s == 'suspended' ? Colors.orange : Colors.grey);

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: FloatingActionButton(
        onPressed: () => _openEditor(),
        tooltip: 'Add staff member',
        child: const Icon(Icons.person_add_outlined),
      ),
      body: Column(
        children: [
          if (_stats.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              child: Row(
                children: [
                  _stat('Total', _stats['total']),
                  const SizedBox(width: 6),
                  _stat('Active', _stats['active']),
                  const SizedBox(width: 6),
                  _stat('Suspended', _stats['suspended']),
                  const SizedBox(width: 6),
                  _stat('7d Login', _stats['logged_in_7d']),
                ],
              ),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
            child: TextField(
              decoration: const InputDecoration(
                hintText: 'Search staff…',
                prefixIcon: Icon(Icons.search, size: 20),
                isDense: true,
                border: OutlineInputBorder(),
              ),
              onSubmitted: (v) {
                _q = v.trim();
                _load();
              },
            ),
          ),
          SizedBox(
            height: 44,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: ChoiceChip(
                    label: const Text('All'),
                    selected: _roleFilter.isEmpty,
                    onSelected: (_) {
                      setState(() => _roleFilter = '');
                      _load();
                    },
                    visualDensity: VisualDensity.compact,
                  ),
                ),
                for (final r in _roles)
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: ChoiceChip(
                      label: Text(r),
                      selected: _roleFilter == r,
                      onSelected: (_) {
                        setState(() => _roleFilter = r);
                        _load();
                      },
                      visualDensity: VisualDensity.compact,
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
                    ? Center(child: Text(_error!))
                    : _staff.isEmpty
                        ? const Center(child: Text('No staff found.'))
                        : RefreshIndicator(
                            onRefresh: _load,
                            child: ListView.separated(
                              padding: const EdgeInsets.fromLTRB(16, 8, 16, 88),
                              itemCount: _staff.length,
                              separatorBuilder: (_, _) => const SizedBox(height: 8),
                              itemBuilder: (context, i) {
                                final s = _staff[i] as Map<String, dynamic>;
                                final roles = (s['roles'] as List? ?? []).cast<String>();
                                final avatar = widget.apiClient.resolveUrl(s['avatar_url'] as String?);
                                return GlassCard(
                                  child: ListTile(
                                    onTap: () => _openEditor(s),
                                    leading: CircleAvatar(
                                      backgroundImage: avatar != null ? NetworkImage(avatar) : null,
                                      child: avatar == null
                                          ? Text((s['name'] as String? ?? '?')[0].toUpperCase())
                                          : null,
                                    ),
                                    title: Text(s['name'] as String? ?? '—'),
                                    subtitle: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(s['email'] as String? ?? '', style: const TextStyle(fontSize: 12)),
                                        const SizedBox(height: 4),
                                        Wrap(
                                          spacing: 4,
                                          runSpacing: 4,
                                          children: [
                                            for (final r in roles)
                                              Container(
                                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                                                decoration: BoxDecoration(
                                                  color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.1),
                                                  borderRadius: BorderRadius.circular(10),
                                                ),
                                                child: Text(
                                                  r,
                                                  style: TextStyle(fontSize: 10, color: Theme.of(context).colorScheme.primary),
                                                ),
                                              ),
                                          ],
                                        ),
                                      ],
                                    ),
                                    trailing: PopupMenuButton<String>(
                                      onSelected: (action) {
                                        if (action == 'edit') _openEditor(s);
                                        if (action == 'delete') _deleteStaff(s);
                                      },
                                      itemBuilder: (_) => const [
                                        PopupMenuItem(value: 'edit', child: Text('Edit')),
                                        PopupMenuItem(value: 'delete', child: Text('Delete')),
                                      ],
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                        decoration: BoxDecoration(
                                          color: _statusColor(s['status'] as String? ?? '').withValues(alpha: 0.12),
                                          borderRadius: BorderRadius.circular(20),
                                        ),
                                        child: Text(
                                          s['status'] as String? ?? '',
                                          style: TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.w600,
                                            color: _statusColor(s['status'] as String? ?? ''),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                );
                              },
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  Widget _stat(String label, dynamic value) {
    return Expanded(
      child: GlassCard(
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
          child: Column(
            children: [
              Text('${value ?? 0}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              Text(label, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 10, color: Colors.grey)),
            ],
          ),
        ),
      ),
    );
  }
}
