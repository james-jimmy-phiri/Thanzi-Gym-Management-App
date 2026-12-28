import 'package:flutter/material.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/api/api_client.dart';
import 'package:thanzi_gym/services/offline_queue.dart';
import 'package:thanzi_gym/ui/widgets/dashboard_charts.dart';

class StaffAttendancePage extends StatefulWidget {
  const StaffAttendancePage({super.key, required this.apiClient});

  final ApiClient apiClient;

  @override
  State<StaffAttendancePage> createState() => _StaffAttendancePageState();
}

class _StaffAttendancePageState extends State<StaffAttendancePage> {
  static const _statuses = ['present', 'late', 'absent', 'excused'];

  DateTime _date = DateTime.now();
  late Future<Map<String, dynamic>> _rosterFuture;
  Map<String, dynamic> _summaryStats = {};
  Map<String, dynamic> _summarySeries = {};
  String _range = 'daily';
  bool _showChart = false;
  String? _markingMemberId;
  final OfflineQueue _offlineQueue = OfflineQueue();
  final Map<String, String> _optimisticStatuses = {};

  @override
  void initState() {
    super.initState();
    _rosterFuture = _syncPendingThenLoad();
    _loadSummary();
  }

  Future<void> _loadSummary() async {
    try {
      final data = await widget.apiClient.get('/attendance/summary');
      if (!mounted) return;
      setState(() {
        _summaryStats = data['stats'] as Map<String, dynamic>? ?? {};
        _summarySeries = data['series'] as Map<String, dynamic>? ?? {};
      });
    } catch (_) {}
  }

  String get _dateParam =>
      '${_date.year.toString().padLeft(4, '0')}-${_date.month.toString().padLeft(2, '0')}-${_date.day.toString().padLeft(2, '0')}';

  Future<Map<String, dynamic>> _load() =>
      widget.apiClient.get('/attendance/roster?date=$_dateParam');

  Future<Map<String, dynamic>> _syncPendingThenLoad() async {
    await _syncPending();
    return _load();
  }

  Future<void> _syncPending() async {
    final pending = await _offlineQueue.all();
    if (pending.isEmpty) return;

    final remaining = <Map<String, dynamic>>[];
    for (final item in pending) {
      try {
        await widget.apiClient.post('/attendance/mark', item);
        _clearOptimisticFor(item);
      } catch (_) {
        remaining.add(item);
      }
    }

    await _offlineQueue.replaceAll(remaining);
  }

  void _clearOptimisticFor(Map<String, dynamic> item) {
    final memberId = item['member_id'];
    if (item['date'] is String && memberId != null) {
      _optimisticStatuses.remove('${item['date']}:$memberId');
    }
  }

  Future<void> _refresh() async {
    setState(() => _rosterFuture = _syncPendingThenLoad());
    _loadSummary();
    await _rosterFuture;
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(2020),
      lastDate: DateTime(2100),
    );
    if (picked == null || !mounted) return;
    setState(() {
      _date = picked;
      _rosterFuture = _load();
    });
  }

  Future<void> _mark(Map<String, dynamic> member, String status) async {
    final memberId = member['id'];
    if (memberId == null || _markingMemberId != null) return;

    final payload = <String, dynamic>{
      'member_id': memberId,
      'date': _dateParam,
      'status': status,
      'source': 'app',
    };

    setState(() => _markingMemberId = memberId.toString());
    try {
      await widget.apiClient.post('/attendance/mark', payload);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('${member['name']} marked $status')),
      );
      await _refresh();
    } on ApiException catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.message)));
    } catch (_) {
      await _offlineQueue.add(payload);
      if (!mounted) return;
      setState(() => _optimisticStatuses['$_dateParam:$memberId'] = status);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Offline — attendance saved and will sync later.')),
      );
    } finally {
      if (mounted) setState(() => _markingMemberId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  'Attendance · $_dateParam',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
              IconButton(
                tooltip: 'Trends chart',
                onPressed: () => setState(() => _showChart = !_showChart),
                icon: Icon(_showChart ? Icons.bar_chart : Icons.bar_chart_outlined),
              ),
              IconButton(
                tooltip: 'Pick date',
                onPressed: _pickDate,
                icon: const Icon(Icons.calendar_month),
              ),
              IconButton(
                tooltip: 'Refresh',
                onPressed: _refresh,
                icon: const Icon(Icons.refresh),
              ),
            ],
          ),
        ),
        if (_summaryStats.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 6, 16, 4),
            child: Row(
              children: [
                _statPill('Today', _summaryStats['today']),
                const SizedBox(width: 8),
                _statPill('This week', _summaryStats['this_week']),
                const SizedBox(width: 8),
                _statPill('This month', _summaryStats['this_month']),
              ],
            ),
          ),
        if (_showChart && _summarySeries.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 4),
            child: GlassCard(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  children: [
                    SegmentedButton<String>(
                      segments: const [
                        ButtonSegment(value: 'daily', label: Text('Days')),
                        ButtonSegment(value: 'weekly', label: Text('Weeks')),
                        ButtonSegment(value: 'monthly', label: Text('Months')),
                      ],
                      selected: {_range},
                      style: const ButtonStyle(visualDensity: VisualDensity.compact),
                      onSelectionChanged: (s) => setState(() => _range = s.first),
                    ),
                    const SizedBox(height: 10),
                    AttendanceAreaChart(
                      points: _seriesFrom(_summarySeries[_range]),
                      color: Theme.of(context).colorScheme.primary,
                    ),
                  ],
                ),
              ),
            ),
          ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: _refresh,
            child: FutureBuilder<Map<String, dynamic>>(
              future: _rosterFuture,
              builder: (context, snapshot) {
                if (snapshot.connectionState != ConnectionState.done) {
                  return const Center(child: CircularProgressIndicator());
                }
                if (snapshot.hasError) {
                  return _ErrorList(message: snapshot.error.toString(), onRetry: _refresh);
                }

                final roster = _list(snapshot.data?['roster']);
                if (roster.isEmpty) {
                  return _ErrorList(message: 'No active members found.', onRetry: _refresh);
                }

                return ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: roster.length,
                  separatorBuilder: (context, index) => const SizedBox(height: 8),
                  itemBuilder: (context, index) {
                    final member = roster[index];
                    final memberId = member['id'];
                    final displayMember = memberId == null
                        ? member
                        : {
                            ...member,
                            'attendance': _optimisticStatuses['$_dateParam:$memberId'] ?? member['attendance'],
                          };
                    return _RosterCard(
                      member: displayMember,
                      busy: _markingMemberId == memberId?.toString(),
                      onMark: (status) => _mark(member, status),
                    );
                  },
                );
              },
            ),
          ),
        ),
      ],
    );
  }

  List<Map<String, dynamic>> _list(dynamic value) {
    if (value is! List) return const [];
    return value.whereType<Map<String, dynamic>>().toList();
  }

  List<SeriesPoint> _seriesFrom(dynamic value) {
    if (value is! List) return const [];
    return value
        .whereType<Map<String, dynamic>>()
        .map((e) => SeriesPoint(
              label: e['label']?.toString() ?? '',
              value: (e['value'] as num?)?.toDouble() ?? 0,
            ))
        .toList();
  }

  Widget _statPill(String label, dynamic value) {
    return Expanded(
      child: GlassCard(
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
          child: Column(
            children: [
              Text('${value ?? 0}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              Text(label, style: const TextStyle(fontSize: 10, color: Colors.grey)),
            ],
          ),
        ),
      ),
    );
  }
}

class _RosterCard extends StatelessWidget {
  const _RosterCard({required this.member, required this.busy, required this.onMark});

  final Map<String, dynamic> member;
  final bool busy;
  final ValueChanged<String> onMark;

  @override
  Widget build(BuildContext context) {
    final attendance = member['attendance'] as String? ?? 'not_marked';
    final membershipOk = member['membership_ok'] == true;

    return GlassCard(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                CircleAvatar(child: Text(_initials(member['name']))),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(member['name'] ?? 'Member', style: Theme.of(context).textTheme.titleSmall),
                      Text(
                        '${member['member_number'] ?? ''} · ${member['phone'] ?? ''}',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
                if (busy)
                  const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                else
                  PopupMenuButton<String>(
                    tooltip: 'Mark attendance',
                    onSelected: onMark,
                    itemBuilder: (context) => _StaffAttendancePageState._statuses
                        .map((status) => PopupMenuItem(value: status, child: Text(_label(status))))
                        .toList(),
                    child: Chip(
                      label: Text(_label(attendance)),
                      backgroundColor: _color(context, attendance),
                      labelStyle: const TextStyle(color: Colors.white, fontSize: 12),
                    ),
                  ),
              ],
            ),
            if (!membershipOk) ...[
              const SizedBox(height: 8),
              Text(
                'No active membership',
                style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Theme.of(context).colorScheme.error),
              ),
            ],
          ],
        ),
      ),
    );
  }

  String _initials(dynamic name) {
    final parts = (name ?? '').toString().trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts.first.isEmpty) return '?';
    return parts.first.substring(0, 1).toUpperCase();
  }

  String _label(String status) => status.replaceAll('_', ' ');

  Color _color(BuildContext context, String status) {
    return switch (status) {
      'present' => Colors.green,
      'late' => Colors.orange,
      'absent' => Colors.red,
      'excused' => Colors.blueGrey,
      _ => Colors.grey,
    };
  }
}

class _ErrorList extends StatelessWidget {
  const _ErrorList({required this.message, required this.onRetry});

  final String message;
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) {
    return ListView(
      children: [
        const SizedBox(height: 120),
        const Icon(Icons.cloud_off, size: 56, color: Colors.grey),
        const SizedBox(height: 12),
        Center(child: Text(message, textAlign: TextAlign.center)),
        const SizedBox(height: 16),
        Center(
          child: FilledButton.icon(onPressed: onRetry, icon: const Icon(Icons.refresh), label: const Text('Retry')),
        ),
      ],
    );
  }
}
