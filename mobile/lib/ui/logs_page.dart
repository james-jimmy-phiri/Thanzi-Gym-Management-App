import 'package:flutter/material.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/api/api_client.dart';
import 'package:thanzi_gym/ui/widgets/dashboard_charts.dart';

class LogsPage extends StatelessWidget {
  const LogsPage({super.key, required this.apiClient, this.embedded = false});

  final ApiClient apiClient;
  final bool embedded;

  @override
  Widget build(BuildContext context) {
    if (embedded) return LogsList(apiClient: apiClient);

    final t = LiquidGlassTheme.of(context);
    return Scaffold(
      backgroundColor: t.pageBg,
      appBar: AppBar(title: const Text('Activity Logs')),
      body: AmbientBackground(theme: t, child: LogsList(apiClient: apiClient)),
    );
  }
}

class LogsList extends StatefulWidget {
  const LogsList({super.key, required this.apiClient});

  final ApiClient apiClient;

  @override
  State<LogsList> createState() => _LogsListState();
}

class _LogsListState extends State<LogsList> {
  List<dynamic> _logs = [];
  Map<String, dynamic> _stats = {};
  List<SeriesPoint> _series = [];
  String _q = '';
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
      final query = _q.isEmpty ? '' : '?q=${Uri.encodeComponent(_q)}';
      final data = await widget.apiClient.get('/logs$query');
      if (!mounted) return;
      final rawSeries = data['series'] as List? ?? [];
      setState(() {
        _logs = data['logs'] as List? ?? [];
        _stats = data['stats'] as Map<String, dynamic>? ?? {};
        _series = rawSeries
            .whereType<Map<String, dynamic>>()
            .map((p) => SeriesPoint(
                  label: p['label']?.toString() ?? '',
                  value: (p['value'] as num?)?.toDouble() ?? 0,
                ))
            .toList();
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e is ApiException ? e.message : 'Could not load logs.';
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        if (_stats.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Row(
              children: [
                _stat('Total', _stats['total']),
                const SizedBox(width: 6),
                _stat('Today', _stats['today']),
                const SizedBox(width: 6),
                _stat('Week', _stats['this_week']),
                const SizedBox(width: 6),
                _stat('Actors', _stats['unique_actors']),
              ],
            ),
          ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
          child: TextField(
            decoration: const InputDecoration(
              hintText: 'Search action, user, entity…',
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
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _error != null
                  ? Center(child: Text(_error!))
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView(
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                        children: [
                          if (_series.isNotEmpty)
                            GlassCard(
                              child: Padding(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Text(
                                      'Activity — last 7 days',
                                      style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                                    ),
                                    const SizedBox(height: 10),
                                    AttendanceAreaChart(
                                      points: _series,
                                      color: Colors.green,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          const SizedBox(height: 8),
                          if (_logs.isEmpty)
                            const Padding(
                              padding: EdgeInsets.all(24),
                              child: Center(child: Text('No activity found.')),
                            )
                          else
                            ..._logs.map((item) {
                              final l = item as Map<String, dynamic>;
                              return Column(
                                children: [
                                  ListTile(
                                    dense: true,
                                    contentPadding: const EdgeInsets.symmetric(horizontal: 4),
                                    leading: const Icon(Icons.bolt_outlined, size: 18),
                                    title: Text(
                                      (l['action'] as String? ?? '').replaceAll('.', ' · '),
                                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
                                    ),
                                    subtitle: Text(
                                      '${l['user']}${l['entity_type'] != null ? ' · ${l['entity_type']}${l['entity_id'] != null ? ' #${l['entity_id']}' : ''}' : ''}',
                                      style: const TextStyle(fontSize: 11),
                                    ),
                                    trailing: Text(
                                      l['created_at'] as String? ?? '',
                                      style: const TextStyle(fontSize: 10, color: Colors.grey),
                                    ),
                                  ),
                                  const Divider(height: 1),
                                ],
                              );
                            }),
                        ],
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
          padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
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
