import 'package:flutter/material.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/api/api_client.dart';

class MembersPage extends StatefulWidget {
  const MembersPage({super.key, required this.apiClient, this.embedded = false});

  final ApiClient apiClient;
  final bool embedded;

  @override
  State<MembersPage> createState() => _MembersPageState();
}

class _MembersPageState extends State<MembersPage> {
  String _tab = 'members'; // members | plans | subscriptions

  @override
  Widget build(BuildContext context) {
    final t = LiquidGlassTheme.of(context);
    final content = Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
          child: SizedBox(
            width: double.infinity,
            child: SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'members', label: Text('Members')),
                ButtonSegment(value: 'plans', label: Text('Plans')),
                ButtonSegment(value: 'subscriptions', label: Text('Subs')),
              ],
              selected: {_tab},
              onSelectionChanged: (s) => setState(() => _tab = s.first),
            ),
          ),
        ),
        Expanded(
          child: switch (_tab) {
            'plans' => _PlansTab(apiClient: widget.apiClient),
            'subscriptions' => _SubscriptionsTab(apiClient: widget.apiClient),
            _ => _MembersTab(apiClient: widget.apiClient),
          },
        ),
      ],
    );

    if (widget.embedded) return content;

    return Scaffold(
      backgroundColor: t.pageBg,
      appBar: AppBar(title: const Text('Members & Plans')),
      body: AmbientBackground(theme: t, child: content),
    );
  }
}

class _MembersTab extends StatefulWidget {
  const _MembersTab({required this.apiClient});
  final ApiClient apiClient;

  @override
  State<_MembersTab> createState() => _MembersTabState();
}

class _MembersTabState extends State<_MembersTab> {
  List<dynamic> _members = [];
  Map<String, dynamic> _stats = {};
  String _q = '';
  String _status = '';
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
      if (_status.isNotEmpty) params['status'] = _status;
      final query = params.entries.map((e) => '${e.key}=${Uri.encodeComponent(e.value)}').join('&');
      final data = await widget.apiClient.get('/members${query.isEmpty ? '' : '?$query'}');
      if (!mounted) return;
      setState(() {
        _members = data['members'] as List? ?? [];
        _stats = data['stats'] as Map<String, dynamic>? ?? {};
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e is ApiException ? e.message : 'Could not load members.';
        _loading = false;
      });
    }
  }

  Color _statusColor(String s) => switch (s) {
        'active' => Colors.green,
        'trial' => Colors.blue,
        'suspended' => Colors.orange,
        _ => Colors.grey,
      };

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
          child: Row(
            children: [
              _stat('Total', _stats['total']),
              const SizedBox(width: 6),
              _stat('Active', _stats['active']),
              const SizedBox(width: 6),
              _stat('Trial', _stats['trial']),
              const SizedBox(width: 6),
              _stat('Subscribed', _stats['active_subscriptions']),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  decoration: const InputDecoration(
                    hintText: 'Search name, number, phone…',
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
              const SizedBox(width: 8),
              DropdownButton<String>(
                value: _status,
                items: const [
                  DropdownMenuItem(value: '', child: Text('All')),
                  DropdownMenuItem(value: 'active', child: Text('Active')),
                  DropdownMenuItem(value: 'trial', child: Text('Trial')),
                  DropdownMenuItem(value: 'suspended', child: Text('Suspended')),
                  DropdownMenuItem(value: 'inactive', child: Text('Inactive')),
                ],
                onChanged: (v) {
                  setState(() => _status = v ?? '');
                  _load();
                },
              ),
            ],
          ),
        ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _error != null
                  ? Center(child: Text(_error!))
                  : _members.isEmpty
                      ? const Center(child: Text('No members found.'))
                      : RefreshIndicator(
                          onRefresh: _load,
                          child: ListView.separated(
                            padding: const EdgeInsets.fromLTRB(
                              16,
                              4,
                              16,
                              kFloatingNavBottomClearance,
                            ),
                            itemCount: _members.length,
                            separatorBuilder: (_, _) => const SizedBox(height: 8),
                            itemBuilder: (context, i) {
                              final m = _members[i] as Map<String, dynamic>;
                              final status = m['status'] as String? ?? '';
                              final avatar = widget.apiClient.resolveUrl(m['avatar_url'] as String?);
                              return GlassCard(
                                child: ListTile(
                                  leading: CircleAvatar(
                                    backgroundColor: _statusColor(status).withValues(alpha: 0.15),
                                    backgroundImage: avatar != null ? NetworkImage(avatar) : null,
                                    child: avatar == null
                                        ? Text(
                                            (m['name'] as String? ?? '?')[0].toUpperCase(),
                                            style: TextStyle(color: _statusColor(status)),
                                          )
                                        : null,
                                  ),
                                  title: Text(m['name'] as String? ?? '—'),
                                  subtitle: Text(
                                    '${m['member_number'] ?? ''}${m['plan'] != null ? ' · ${m['plan']}' : ''}',
                                  ),
                                  trailing: Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                    decoration: BoxDecoration(
                                      color: _statusColor(status).withValues(alpha: 0.12),
                                      borderRadius: BorderRadius.circular(20),
                                    ),
                                    child: Text(
                                      status,
                                      style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: _statusColor(status)),
                                    ),
                                  ),
                                ),
                              );
                            },
                          ),
                        ),
        ),
      ],
    );
  }

  Widget _stat(String label, dynamic value) {
    return Expanded(
      child: GlassCard(
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
          child: Column(
            children: [
              Text('${value ?? 0}', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.bold)),
              Text(label, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 10, color: Colors.grey)),
            ],
          ),
        ),
      ),
    );
  }
}

class _PlansTab extends StatefulWidget {
  const _PlansTab({required this.apiClient});
  final ApiClient apiClient;

  @override
  State<_PlansTab> createState() => _PlansTabState();
}

class _PlansTabState extends State<_PlansTab> {
  List<dynamic> _plans = [];
  String _currency = 'MWK';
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
      final data = await widget.apiClient.get('/plans');
      if (!mounted) return;
      setState(() {
        _plans = data['plans'] as List? ?? [];
        _currency = data['currency'] as String? ?? 'MWK';
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e is ApiException ? e.message : 'Could not load plans.';
        _loading = false;
      });
    }
  }

  String _fmtNum(dynamic value) {
    final n = (value as num?)?.round() ?? 0;
    return n.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]},');
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) return Center(child: Text(_error!));
    if (_plans.isEmpty) return const Center(child: Text('No membership plans yet.'));

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.separated(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, kFloatingNavBottomClearance),
        itemCount: _plans.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (context, i) {
          final p = _plans[i] as Map<String, dynamic>;
          final active = p['is_active'] == true;
          return GlassCard(
            child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          p['name'] as String? ?? 'Plan',
                          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: (active ? Colors.green : Colors.grey).withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text(
                          active ? 'Active' : 'Inactive',
                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: active ? Colors.green : Colors.grey),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '$_currency ${_fmtNum(p['amount'])} / ${p['frequency'] ?? 'month'}',
                    style: TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.bold,
                      color: Theme.of(context).colorScheme.primary,
                    ),
                  ),
                  if (p['description'] != null && (p['description'] as String).isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Text(p['description'] as String, style: const TextStyle(fontSize: 13, color: Colors.grey)),
                  ],
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      const Icon(Icons.people_outline, size: 15, color: Colors.grey),
                      const SizedBox(width: 4),
                      Text(
                        '${p['active_count'] ?? 0} active subscribers',
                        style: const TextStyle(fontSize: 12, color: Colors.grey),
                      ),
                    ],
                  ),
                ],
              ),
            );
        },
      ),
    );
  }
}

class _SubscriptionsTab extends StatefulWidget {
  const _SubscriptionsTab({required this.apiClient});
  final ApiClient apiClient;

  @override
  State<_SubscriptionsTab> createState() => _SubscriptionsTabState();
}

class _SubscriptionsTabState extends State<_SubscriptionsTab> {
  List<dynamic> _subs = [];
  Map<String, dynamic> _stats = {};
  String _currency = 'MWK';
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
      final data = await widget.apiClient.get('/subscriptions');
      if (!mounted) return;
      setState(() {
        _subs = data['subscriptions'] as List? ?? [];
        _stats = data['stats'] as Map<String, dynamic>? ?? {};
        _currency = data['currency'] as String? ?? 'MWK';
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e is ApiException ? e.message : 'Could not load subscriptions.';
        _loading = false;
      });
    }
  }

  String _fmtNum(dynamic value) {
    final n = (value as num?)?.round() ?? 0;
    return n.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]},');
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) return Center(child: Text(_error!));

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
          child: Row(
            children: [
              _s('Total', _stats['total']),
              const SizedBox(width: 6),
              _s('Active', _stats['active']),
              const SizedBox(width: 6),
              _s('Expiring', _stats['expiring_soon']),
              const SizedBox(width: 6),
              _s('Expired', _stats['expired']),
            ],
          ),
        ),
        Expanded(
          child: _subs.isEmpty
              ? const Center(child: Text('No subscriptions yet.'))
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 10, 16, kFloatingNavBottomClearance),
                    itemCount: _subs.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 8),
                    itemBuilder: (context, i) {
                      final s = _subs[i] as Map<String, dynamic>;
                      final daysLeft = (s['days_left'] as num?)?.toInt();
                      final color = s['status'] == 'active'
                          ? (daysLeft != null && daysLeft <= 7 ? Colors.orange : Colors.green)
                          : Colors.grey;
                      return GlassCard(
                        child: ListTile(
                          title: Text(s['member_name'] as String? ?? '—'),
                          subtitle: Text(
                            '${s['plan'] ?? 'Plan'} · $_currency ${_fmtNum(s['agreed_rate'])}\n'
                            'Ends: ${s['ends_on'] ?? '—'}${daysLeft != null ? ' (${daysLeft < 0 ? '${daysLeft.abs()}d ago' : '${daysLeft}d left'})' : ''}',
                            style: const TextStyle(fontSize: 12),
                          ),
                          isThreeLine: true,
                          trailing: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: color.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: Text(
                              s['status'] as String? ?? '',
                              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: color),
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
        ),
      ],
    );
  }

  Widget _s(String label, dynamic value) {
    return Expanded(
      child: GlassCard(
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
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
