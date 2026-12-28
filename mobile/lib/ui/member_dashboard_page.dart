import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:gal/gal.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:thanzi_gym/api/api_client.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/ui/widgets/dashboard_charts.dart';

class MemberDashboardPage extends StatefulWidget {
  const MemberDashboardPage({
    super.key,
    required this.apiClient,
    this.onOpenProfile,
  });

  final ApiClient apiClient;
  final VoidCallback? onOpenProfile;

  @override
  State<MemberDashboardPage> createState() => _MemberDashboardPageState();
}

class _MemberDashboardPageState extends State<MemberDashboardPage> {
  late Future<Map<String, dynamic>> _dashboardFuture;
  String _tab = 'overview'; // overview | billing | progress
  String _range = 'weekly'; // daily | weekly | monthly
  DateTime _calendarMonth = DateTime(DateTime.now().year, DateTime.now().month);
  final GlobalKey _passKey = GlobalKey();
  bool _savingPass = false;

  Future<void> _savePass() async {
    if (_savingPass) return;
    setState(() => _savingPass = true);
    try {
      final boundary = _passKey.currentContext?.findRenderObject()
          as RenderRepaintBoundary?;
      if (boundary == null) throw Exception('Pass card not ready');

      final image = await boundary.toImage(pixelRatio: 3);
      final byteData =
          await image.toByteData(format: ui.ImageByteFormat.png);
      if (byteData == null) throw Exception('Could not encode image');

      final hasAccess = await Gal.hasPermission(toAlbum: true);
      if (!hasAccess) {
        final granted = await Gal.requestPermission(toAlbum: true);
        if (!granted) throw Exception('Gallery permission denied');
      }
      await Gal.putImageBytes(
        byteData.buffer.asUint8List(),
        album: 'Thanzi Gym',
      );

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Membership pass saved to gallery')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not save pass: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _savingPass = false);
    }
  }

  @override
  void initState() {
    super.initState();
    _dashboardFuture = _load();
    WidgetsBinding.instance.addPostFrameCallback((_) => _maybeShowMotivation());
  }

  /// Shows one random motivational item per day when a member opens the app.
  Future<void> _maybeShowMotivation() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final today = DateTime.now().toIso8601String().substring(0, 10);
      if (prefs.getString(_motivationalKey) == today) return;

      final data = await widget.apiClient.get('/client/motivational');
      final item = data['item'];
      if (item is! Map || !mounted) return;

      await prefs.setString(_motivationalKey, today);
      if (!mounted) return;

      final map = item.map((k, v) => MapEntry(k.toString(), v));
      final imageUrl = widget.apiClient.resolveUrl(map['image_url']?.toString());
      showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          contentPadding: const EdgeInsets.fromLTRB(20, 12, 20, 8),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Icon(Icons.fitness_center, color: Colors.green),
                  IconButton(
                    icon: const Icon(Icons.close, size: 20),
                    onPressed: () => Navigator.of(ctx).pop(),
                    visualDensity: VisualDensity.compact,
                  ),
                ],
              ),
              if (imageUrl != null)
                ClipRRect(
                  borderRadius: BorderRadius.circular(14),
                  child: Image.network(
                    imageUrl,
                    height: 160,
                    width: double.infinity,
                    fit: BoxFit.cover,
                    errorBuilder: (_, _, _) => const SizedBox.shrink(),
                  ),
                )
              else
                Container(
                  height: 90,
                  width: double.infinity,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(14),
                    gradient: const LinearGradient(
                      colors: [Color(0xFFD7FA1E), Color(0xFF7CB811)],
                    ),
                  ),
                  child: const Icon(Icons.self_improvement, size: 44, color: Colors.black87),
                ),
              const SizedBox(height: 12),
              if ((map['title'] ?? '').toString().isNotEmpty)
                Text(
                  map['title'].toString(),
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.bold),
                  textAlign: TextAlign.center,
                ),
              const SizedBox(height: 6),
              Text(
                map['body']?.toString() ?? '',
                style: TextStyle(
                  fontSize: 14,
                  color: Theme.of(ctx).colorScheme.onSurfaceVariant,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  child: const Text('Keep going'),
                ),
              ),
            ],
          ),
        ),
      );
    } catch (_) {
      // Motivation is best-effort — never block the dashboard.
    }
  }

  static const _motivationalKey = 'motivational_last_shown';

  /// Opens the self-entry sheet and posts the measurement to the API.
  Future<void> _addMeasurement() async {
    final result = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (_) => const _MeasurementSheet(),
    );
    if (result == null || !mounted) return;

    final messenger = ScaffoldMessenger.of(context);
    try {
      await widget.apiClient.post('/client/progress', result);
      messenger.showSnackBar(const SnackBar(content: Text('Measurement saved.')));
      await _refresh();
    } catch (e) {
      messenger.showSnackBar(
        SnackBar(content: Text(e is ApiException ? e.message : 'Could not save measurement.')),
      );
    }
  }

  /// Groups numeric progress entries by metric for charting against goals.
  List<_MetricSeries> _metricSeries(List<Map<String, dynamic>> progress) {
    final groups = <String, List<Map<String, dynamic>>>{};
    for (final entry in progress) {
      final metric = entry['metric']?.toString() ?? '';
      if (metric.isEmpty) continue;
      final value = num.tryParse(entry['value']?.toString() ?? '');
      if (value == null) continue;
      groups.putIfAbsent(metric, () => []).add({...entry, '_v': value});
    }
    final series = groups.entries.map((e) {
      final points = e.value.toList()
        ..sort((a, b) => (a['measured_on']?.toString() ?? '')
            .compareTo(b['measured_on']?.toString() ?? ''));
      return _MetricSeries(
        metric: e.key,
        unit: e.value.first['unit']?.toString() ?? '',
        entries: points,
      );
    }).toList()
      ..sort((a, b) => b.entries.length.compareTo(a.entries.length));
    return series.take(4).toList();
  }

  String? _goalTargetFor(String metric, List<dynamic> goals) {
    final needle = metric.toLowerCase();
    for (final g in goals) {
      if (g is! Map) continue;
      final goalText = (g['goal']?.toString() ?? '').toLowerCase();
      if (goalText.contains(needle) || needle.contains(goalText) && goalText.isNotEmpty) {
        return g['target']?.toString();
      }
    }
    return null;
  }

  Future<Map<String, dynamic>> _load() =>
      widget.apiClient.get('/client/dashboard');

  Future<void> _refresh() async {
    setState(() => _dashboardFuture = _load());
    await _dashboardFuture;
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _refresh,
      child: FutureBuilder<Map<String, dynamic>>(
        future: _dashboardFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snapshot.hasError) {
            return _ErrorState(
              message: snapshot.error.toString(),
              onRetry: _refresh,
            );
          }

          final data = snapshot.data ?? {};
          final member = _asMap(data['member']);
          final gym = _asMap(data['gym']);
          final stats = _asMap(data['stats']);
          final currency = gym['currency'] as String? ?? 'MWK';
          final gymName = gym['name'] as String? ?? 'Aerobics & Fitness Center';
          final plan = _asMap(member['plan']);
          final trainer = _asMap(member['trainer']);
          final attendance = _list(data['attendance']);
          final attendanceCalendar = _asMap(data['attendance_calendar']);
          final attendanceSeries = _asMap(data['attendance_series']);
          final invoices = _list(data['invoices']);
          final payments = _list(data['payments']);
          final goals = _list(data['goals']);
          final progress = _list(data['progress']);
          final daysLeft = (member['membership_days_left'] as num?)?.toInt();
          final balance = (member['balance'] as num?)?.toDouble() ?? 0;
          final paymentTerms = member['payment_terms']?.toString();
          final discountPercent = (member['discount_percent'] as num?)?.toDouble() ?? 0;
          final settlement = _asMap(member['settlement']);
          final settlementLabel = settlement['label']?.toString();

          final qrPayload = member['qr_payload'] as String? ?? '';
          final firstName =
              (member['name']?.toString() ?? 'Member').split(' ').first;

          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, kFloatingNavBottomClearance),
            children: [
              // Greeting
              Row(
                children: [
                  Builder(
                    builder: (_) {
                      final avatar = widget.apiClient.resolveUrl(member['avatar_url'] as String?);
                      final fullName = member['name']?.toString() ?? 'Member';
                      return Padding(
                        padding: const EdgeInsets.only(right: 12),
                        child: CircleAvatar(
                          radius: 22,
                          backgroundImage: avatar != null ? NetworkImage(avatar) : null,
                          child: avatar == null
                              ? Text(fullName.isNotEmpty ? fullName[0].toUpperCase() : '?')
                              : null,
                        ),
                      );
                    },
                  ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${_greeting()}, $firstName',
                          style: Theme.of(context)
                              .textTheme
                              .headlineSmall
                              ?.copyWith(fontWeight: FontWeight.bold),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          '$gymName · ID ${member['member_number'] ?? ''}'
                          '${trainer['name'] != null ? ' · Trainer: ${trainer['name']}' : ''}',
                          style: TextStyle(
                            color: Theme.of(context).colorScheme.onSurfaceVariant,
                            fontSize: 13,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (widget.onOpenProfile != null)
                    IconButton.filledTonal(
                      tooltip: 'Edit profile',
                      onPressed: widget.onOpenProfile,
                      icon: const Icon(Icons.person_outline),
                    ),
                ],
              ),
              const SizedBox(height: 16),

              // Branded Digital Pass Card (captured for "save as image")
              RepaintBoundary(
                key: _passKey,
                child: _DigitalPassCard(
                gymName: gymName,
                name: member['name']?.toString() ?? 'Member',
                memberNumber: member['member_number']?.toString() ?? '',
                planName: plan['name']?.toString(),
                status: member['status']?.toString() ?? 'active',
                qrPayload: qrPayload,
                startsOn: member['membership_starts']?.toString(),
                endsOn: member['membership_ends']?.toString(),
                daysLeft: daysLeft,
                paymentTerms: paymentTerms,
                discountPercent: discountPercent,
                settlementLabel: settlementLabel,
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  onPressed: _savingPass ? null : _savePass,
                  icon: _savingPass
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.download_outlined, size: 18),
                  label: Text(_savingPass ? 'Saving…' : 'Save pass as image'),
                ),
              ),
              const SizedBox(height: 14),

              // KPI 2x2 Grid
              GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 10,
                crossAxisSpacing: 10,
                childAspectRatio: 1.62,
                children: [
                  _StatTile(
                    label: 'Visits this month',
                    value: '${stats['visits_this_month'] ?? 0}',
                    icon: Icons.verified_outlined,
                    color: Colors.green,
                  ),
                  _StatTile(
                    label: 'Total visits',
                    value: '${stats['total_visits'] ?? attendance.length}',
                    icon: Icons.fitness_center,
                    color: Theme.of(context).colorScheme.primary,
                  ),
                  _StatTile(
                    label: 'Streak',
                    value: '${stats['streak'] ?? 0}d',
                    icon: Icons.local_fire_department_outlined,
                    color: Colors.orange,
                  ),
                  _StatTile(
                    label: 'Last visit',
                    value: _date(stats['last_visit']),
                    icon: Icons.calendar_today_outlined,
                    color: Colors.blue,
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // Tabs
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'overview', label: Text('Check-ins')),
                  ButtonSegment(value: 'billing', label: Text('Billing')),
                  ButtonSegment(value: 'progress', label: Text('Progress')),
                ],
                selected: {_tab},
                onSelectionChanged: (s) => setState(() => _tab = s.first),
              ),
              const SizedBox(height: 12),

              if (_tab == 'overview') ...[
                _AttendanceCalendarCard(
                  month: _calendarMonth,
                  calendarMap: attendanceCalendar,
                  onPrev: () => setState(() => _calendarMonth = DateTime(_calendarMonth.year, _calendarMonth.month - 1)),
                  onNext: () => setState(() => _calendarMonth = DateTime(_calendarMonth.year, _calendarMonth.month + 1)),
                ),
                const SizedBox(height: 10),
                GlassCard(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const _SectionTitle('Attendance trend'),
                            SegmentedButton<String>(
                              segments: const [
                                ButtonSegment(value: 'daily', label: Text('D')),
                                ButtonSegment(value: 'weekly', label: Text('W')),
                                ButtonSegment(value: 'monthly', label: Text('M')),
                              ],
                              selected: {_range},
                              style: const ButtonStyle(visualDensity: VisualDensity.compact),
                              onSelectionChanged: (s) => setState(() => _range = s.first),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        AttendanceAreaChart(
                          points: _seriesFrom(attendanceSeries[_range]),
                          color: Theme.of(context).colorScheme.primary,
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                GlassCard(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _SectionTitle('Recent check-ins · Balance $currency ${balance.toStringAsFixed(0)}'),
                        if (attendance.isEmpty)
                          const _EmptyText('No attendance records yet.')
                        else
                          ...attendance
                              .take(10)
                              .map((item) => _AttendanceTile(item: item)),
                      ],
                    ),
                  ),
                ),
              ],

              if (_tab == 'billing') ...[
                GlassCard(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const _SectionTitle('Invoices'),
                        if (invoices.isEmpty)
                          const _EmptyText('No invoices yet.')
                        else
                          ...invoices.take(6).map(
                              (item) => _InvoiceTile(item: item, currency: currency, apiClient: widget.apiClient)),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                GlassCard(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const _SectionTitle('Payments'),
                        if (payments.isEmpty)
                          const _EmptyText('No payments yet.')
                        else
                          ...payments.take(6).map(
                              (item) => _PaymentTile(item: item, currency: currency, apiClient: widget.apiClient)),
                      ],
                    ),
                  ),
                ),
              ],

              if (_tab == 'progress') ...[
                GlassCard(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const _SectionTitle('Fitness goals'),
                        if (goals.isEmpty)
                          const _EmptyText('No fitness goals yet.')
                        else
                          ...goals.map((g) => ListTile(
                                dense: true,
                                contentPadding: EdgeInsets.zero,
                                leading: const Icon(Icons.flag_outlined),
                                title: Text(g['goal']?.toString() ?? 'Goal'),
                                subtitle: Text(
                                  'Target: ${g['target'] ?? '—'}',
                                ),
                                trailing: Text(g['status']?.toString() ?? ''),
                              )),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                ..._metricSeries(progress).map(
                  (series) => Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: GlassCard(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: _SectionTitle(
                                    '${series.metric}${series.unit.isNotEmpty ? ' (${series.unit})' : ''}',
                                  ),
                                ),
                                Text(
                                  'Latest: ${series.entries.last['_v']}${series.unit.isNotEmpty ? ' ${series.unit}' : ''}',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13,
                                  ),
                                ),
                              ],
                            ),
                            if (_goalTargetFor(series.metric, goals) != null)
                              Padding(
                                padding: const EdgeInsets.only(top: 2),
                                child: Text(
                                  'Goal target: ${_goalTargetFor(series.metric, goals)}',
                                  style: TextStyle(
                                    fontSize: 12,
                                    color: Theme.of(context).colorScheme.primary,
                                  ),
                                ),
                              ),
                            const SizedBox(height: 8),
                            AttendanceAreaChart(
                              points: series.entries
                                  .map((e) => SeriesPoint(
                                        label: _shortDate(e['measured_on']?.toString()),
                                        value: (e['_v'] as num).toDouble(),
                                      ))
                                  .toList(),
                              color: Theme.of(context).colorScheme.primary,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
                GlassCard(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const _SectionTitle('Measurements'),
                            TextButton.icon(
                              onPressed: _addMeasurement,
                              icon: const Icon(Icons.add, size: 18),
                              label: const Text('Add'),
                              style: TextButton.styleFrom(
                                visualDensity: VisualDensity.compact,
                              ),
                            ),
                          ],
                        ),
                        if (progress.isEmpty)
                          const _EmptyText('No progress entries yet.')
                        else
                          ...progress.take(8).map((item) => _ProgressTile(item: item)),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          );
        },
      ),
    );
  }

  String _greeting() {
    final h = DateTime.now().hour;
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }

  Map<String, dynamic> _asMap(dynamic value) =>
      value is Map<String, dynamic> ? value : <String, dynamic>{};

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
}

class _AttendanceCalendarCard extends StatelessWidget {
  const _AttendanceCalendarCard({
    required this.month,
    required this.calendarMap,
    required this.onPrev,
    required this.onNext,
  });

  final DateTime month;
  final Map<String, dynamic> calendarMap;
  final VoidCallback onPrev;
  final VoidCallback onNext;

  static const _months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  static const _weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  @override
  Widget build(BuildContext context) {
    final firstDay = DateTime(month.year, month.month, 1);
    final daysInMonth = DateTime(month.year, month.month + 1, 0).day;
    final leadingEmpty = firstDay.weekday - 1;
    final today = DateTime.now();

    return GlassCard(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Expanded(child: _SectionTitle('Attendance calendar')),
                IconButton(visualDensity: VisualDensity.compact, onPressed: onPrev, icon: const Icon(Icons.chevron_left)),
                Text('${_months[month.month - 1].substring(0, 3)} ${month.year}', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                IconButton(visualDensity: VisualDensity.compact, onPressed: onNext, icon: const Icon(Icons.chevron_right)),
              ],
            ),
            Row(
              children: _weekdays
                  .map((d) => Expanded(
                        child: Center(
                          child: Text(d, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Colors.grey)),
                        ),
                      ))
                  .toList(),
            ),
            const SizedBox(height: 6),
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 7,
                mainAxisSpacing: 4,
                crossAxisSpacing: 4,
              ),
              itemCount: leadingEmpty + daysInMonth,
              itemBuilder: (context, index) {
                if (index < leadingEmpty) return const SizedBox.shrink();
                final day = index - leadingEmpty + 1;
                final key = '${month.year}-${month.month.toString().padLeft(2, '0')}-${day.toString().padLeft(2, '0')}';
                final status = calendarMap[key]?.toString();
                final isToday = today.year == month.year && today.month == month.month && today.day == day;

                Color? bg;
                Color? fg;
                if (status == 'present') {
                  bg = Colors.green;
                  fg = Colors.white;
                } else if (status == 'late') {
                  bg = Colors.amber.shade700;
                  fg = Colors.white;
                } else if (status == 'absent') {
                  bg = Colors.red.withValues(alpha: 0.2);
                  fg = Colors.red.shade700;
                }

                return Container(
                  decoration: BoxDecoration(
                    color: bg,
                    borderRadius: BorderRadius.circular(8),
                    border: isToday && bg == null ? Border.all(color: Theme.of(context).colorScheme.primary, width: 1.5) : null,
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    '$day',
                    style: TextStyle(fontSize: 12, fontWeight: bg != null || isToday ? FontWeight.bold : FontWeight.normal, color: fg),
                  ),
                );
              },
            ),
            const SizedBox(height: 10),
            const Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                _LegendDot(color: Colors.green, label: 'Present'),
                SizedBox(width: 12),
                _LegendDot(color: Colors.amber, label: 'Late'),
                SizedBox(width: 12),
                _LegendDot(color: Colors.redAccent, label: 'Absent'),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _LegendDot extends StatelessWidget {
  const _LegendDot({required this.color, required this.label});
  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(width: 8, height: 8, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(2))),
        const SizedBox(width: 4),
        Text(label, style: const TextStyle(fontSize: 11, color: Colors.grey)),
      ],
    );
  }
}

class _DigitalPassCard extends StatelessWidget {
  const _DigitalPassCard({
    required this.gymName,
    required this.name,
    required this.memberNumber,
    required this.status,
    required this.qrPayload,
    this.planName,
    this.startsOn,
    this.endsOn,
    this.daysLeft,
    this.paymentTerms,
    this.discountPercent,
    this.settlementLabel,
  });

  final String gymName;
  final String name;
  final String memberNumber;
  final String? planName;
  final String status;
  final String qrPayload;
  final String? startsOn;
  final String? endsOn;
  final int? daysLeft;
  final String? paymentTerms;
  final double? discountPercent;
  final String? settlementLabel;

  @override
  Widget build(BuildContext context) {
    final progress = _calcProgress(startsOn, endsOn);
    final expiryColor = daysLeft == null
        ? Colors.white
        : daysLeft! < 0
            ? const Color(0xFFFCA5A5)
            : daysLeft! <= 14
                ? const Color(0xFFFDE68A)
                : const Color(0xFF86EFAC);

    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF543996), Color(0xFF3D1F7E)],
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF543996).withValues(alpha: 0.25),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                gymName.toUpperCase(),
                style: const TextStyle(
                  color: Colors.white70,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.0,
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  status.toUpperCase(),
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            name,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 20,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            '${memberNumber.isEmpty ? '—' : memberNumber}'
            '${planName != null ? ' · $planName' : ''}',
            style: const TextStyle(color: Colors.white70, fontSize: 13),
          ),
          if (endsOn != null) ...[
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Ends ${_date(endsOn)}',
                  style: const TextStyle(color: Colors.white70, fontSize: 12),
                ),
                if (daysLeft != null)
                  Text(
                    daysLeft! < 0
                        ? 'Expired ${daysLeft!.abs()}d ago'
                        : daysLeft == 0
                            ? 'Ends today'
                            : '${daysLeft}d remaining',
                    style: TextStyle(
                      color: expiryColor,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
              ],
            ),
            if (progress != null) ...[
              const SizedBox(height: 6),
              ClipRRect(
                borderRadius: BorderRadius.circular(6),
                child: LinearProgressIndicator(
                  value: progress,
                  minHeight: 6,
                  backgroundColor: Colors.white24,
                  valueColor: AlwaysStoppedAnimation<Color>(expiryColor),
                ),
              ),
            ],
          ],
          if (paymentTerms != null ||
              (discountPercent ?? 0) > 0 ||
              settlementLabel != null) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 6,
              runSpacing: 4,
              children: [
                if (paymentTerms != null)
                  _PassChip(
                    label: paymentTerms == 'postpaid' ? 'Postpaid' : 'Prepaid',
                  ),
                if ((discountPercent ?? 0) > 0)
                  _PassChip(label: '${discountPercent!.toStringAsFixed(discountPercent! % 1 == 0 ? 0 : 1)}% discount'),
                if (settlementLabel != null)
                  _PassChip(label: settlementLabel!, accent: settlementLabel == 'Unpaid' || settlementLabel == 'Part paid'),
              ],
            ),
          ],
          if (qrPayload.isNotEmpty) ...[
            const SizedBox(height: 14),
            Center(
              child: Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Column(
                  children: [
                    QrImageView(
                      data: qrPayload,
                      version: QrVersions.auto,
                      size: 168,
                      backgroundColor: Colors.white,
                      eyeStyle: const QrEyeStyle(
                        eyeShape: QrEyeShape.square,
                        color: Color(0xFF3D1F7E),
                      ),
                      dataModuleStyle: const QrDataModuleStyle(
                        dataModuleShape: QrDataModuleShape.square,
                        color: Color(0xFF3D1F7E),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      memberNumber,
                      style: const TextStyle(
                        color: Color(0xFF3D1F7E),
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.5,
                      ),
                    ),
                    const SizedBox(height: 2),
                    const Text(
                      'Show this code at reception',
                      style: TextStyle(color: Colors.black54, fontSize: 10),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  double? _calcProgress(String? startStr, String? endStr) {
    if (startStr == null || endStr == null) return null;
    final start = DateTime.tryParse(startStr);
    final end = DateTime.tryParse(endStr);
    if (start == null || end == null || !end.isAfter(start)) return null;
    final total = end.difference(start).inSeconds;
    final elapsed = DateTime.now().difference(start).inSeconds;
    return (elapsed / total).clamp(0.0, 1.0);
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
  });

  final String label;
  final String value;
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return GlassCard(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Icon(icon, color: color, size: 20),
            FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Text(
                value,
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.bold),
              ),
            ),
            Text(
              label,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.labelSmall,
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.title);

  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Text(
        title,
        style: Theme.of(context)
            .textTheme
            .titleMedium
            ?.copyWith(fontWeight: FontWeight.bold),
      ),
    );
  }
}

class _AttendanceTile extends StatelessWidget {
  const _AttendanceTile({required this.item});

  final Map<String, dynamic> item;

  @override
  Widget build(BuildContext context) {
    final session = item['session'] is Map ? item['session'] as Map : const {};
    return ListTile(
      dense: true,
      contentPadding: EdgeInsets.zero,
      leading: const Icon(Icons.fitness_center, size: 18),
      title: Text(session['session_date']?.toString() ?? _date(item['marked_at'])),
      subtitle: Text('${item['status'] ?? '—'} · ${item['source'] ?? ''}'),
      trailing: Text(_date(item['marked_at'])),
    );
  }
}

class _InvoiceTile extends StatelessWidget {
  const _InvoiceTile({required this.item, required this.currency, required this.apiClient});

  final Map<String, dynamic> item;
  final String currency;
  final ApiClient apiClient;

  @override
  Widget build(BuildContext context) {
    final id = item['id']?.toString();
    return ListTile(
      dense: true,
      contentPadding: EdgeInsets.zero,
      leading: const Icon(Icons.receipt_long, size: 18),
      title: Text(item['invoice_number'] ?? 'Invoice'),
      subtitle: Text('${item['status'] ?? '—'} · due ${_date(item['due_on'])}'),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text('$currency ${item['total'] ?? '0'}'),
          if (id != null)
            IconButton(
              tooltip: 'Download PDF',
              icon: const Icon(Icons.download_outlined, size: 18),
              onPressed: () => _downloadDocument(
                context,
                apiClient,
                '/client/invoices/{id}/pdf',
                id,
              ),
            ),
        ],
      ),
    );
  }
}

class _PaymentTile extends StatelessWidget {
  const _PaymentTile({required this.item, required this.currency, required this.apiClient});

  final Map<String, dynamic> item;
  final String currency;
  final ApiClient apiClient;

  @override
  Widget build(BuildContext context) {
    final id = item['id']?.toString();
    final reversed = item['status']?.toString() == 'reversed';
    return ListTile(
      dense: true,
      contentPadding: EdgeInsets.zero,
      leading: Icon(
        Icons.payments,
        size: 18,
        color: reversed ? Colors.grey : null,
      ),
      title: Text(item['receipt_number'] ?? 'Payment'),
      subtitle: Text(
        '${item['method'] ?? '—'} · ${_date(item['paid_on'])}'
        '${reversed ? ' · reversed' : ''}',
      ),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            '$currency ${item['amount'] ?? '0'}',
            style: TextStyle(
              fontWeight: FontWeight.w600,
              color: reversed ? Colors.grey : Colors.green,
            ),
          ),
          if (id != null && !reversed)
            IconButton(
              tooltip: 'Download receipt',
              icon: const Icon(Icons.download_outlined, size: 18),
              onPressed: () => _downloadDocument(
                context,
                apiClient,
                '/client/payments/{id}/receipt.pdf',
                id,
              ),
            ),
        ],
      ),
    );
  }
}

class _ProgressTile extends StatelessWidget {
  const _ProgressTile({required this.item});

  final Map<String, dynamic> item;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      dense: true,
      contentPadding: EdgeInsets.zero,
      leading: const Icon(Icons.trending_up, size: 18),
      title: Text(
        '${item['metric'] ?? 'Progress'}: ${item['value'] ?? '—'} ${item['unit'] ?? ''}',
      ),
      subtitle: Text(_date(item['measured_on'])),
    );
  }
}

class _EmptyText extends StatelessWidget {
  const _EmptyText(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Text(
        text,
        style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey),
      ),
    );
  }
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.message, required this.onRetry});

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
          child: FilledButton.icon(
            onPressed: onRetry,
            icon: const Icon(Icons.refresh),
            label: const Text('Retry'),
          ),
        ),
      ],
    );
  }
}

String _date(dynamic value) {
  if (value == null) return '—';
  final text = value.toString();
  return text.length >= 10 ? text.substring(0, 10) : text;
}

/// Short chart label from an ISO date/datetime (e.g. "13 Jun").
String _shortDate(dynamic value) {
  final text = value?.toString() ?? '';
  if (text.length < 10) return text;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  final day = int.tryParse(text.substring(8, 10));
  final month = int.tryParse(text.substring(5, 7));
  if (day == null || month == null || month < 1 || month > 12) return text.substring(0, 10);
  return '$day ${months[month - 1]}';
}

class _MetricSeries {
  const _MetricSeries({
    required this.metric,
    required this.unit,
    required this.entries,
  });

  final String metric;
  final String unit;
  final List<Map<String, dynamic>> entries;
}

/// Downloads a member document (invoice PDF / receipt PDF) and opens it.
Future<void> _downloadDocument(
  BuildContext context,
  ApiClient apiClient,
  String path,
  String? id,
) async {
  if (id == null) return;
  final messenger = ScaffoldMessenger.of(context);
  try {
    final result = await apiClient.downloadBytes(path.replaceAll('{id}', id));
    final opened = await apiClient.openDownloadedFile(result.bytes, result.filename);
    if (!opened && context.mounted) {
      messenger.showSnackBar(const SnackBar(content: Text('Could not open the file on this device.')));
    }
  } catch (e) {
    if (context.mounted) {
      messenger.showSnackBar(SnackBar(content: Text(e is ApiException ? e.message : 'Download failed.')));
    }
  }
}

class _PassChip extends StatelessWidget {
  const _PassChip({required this.label, this.accent = false});

  final String label;
  final bool accent;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: accent
            ? const Color(0xFFFDE68A).withValues(alpha: 0.25)
            : Colors.white.withValues(alpha: 0.16),
        borderRadius: BorderRadius.circular(20),
        border: accent
            ? Border.all(color: const Color(0xFFFDE68A).withValues(alpha: 0.6))
            : null,
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 10,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

/// Bottom-sheet style dialog for a member to log their own measurement.
class _MeasurementSheet extends StatefulWidget {
  const _MeasurementSheet();

  @override
  State<_MeasurementSheet> createState() => _MeasurementSheetState();
}

class _MeasurementSheetState extends State<_MeasurementSheet> {
  static const _metricSuggestions = [
    'Weight', 'Body fat', 'Chest', 'Waist', 'Hips', 'Arms',
    'Bench press', 'Squat', 'Deadlift', '5K time', 'Push-ups', 'Plank',
  ];

  final _metric = TextEditingController();
  final _value = TextEditingController();
  final _unit = TextEditingController();
  final _notes = TextEditingController();
  DateTime _date = DateTime.now();
  String? _error;

  @override
  void dispose() {
    _metric.dispose();
    _value.dispose();
    _unit.dispose();
    _notes.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(2020),
      lastDate: DateTime.now(),
    );
    if (picked != null) setState(() => _date = picked);
  }

  void _submit() {
    final metric = _metric.text.trim();
    final value = _value.text.trim();
    if (metric.isEmpty || value.isEmpty) {
      setState(() => _error = 'Metric and value are required.');
      return;
    }
    Navigator.of(context).pop({
      'metric': metric,
      'value': value,
      'unit': _unit.text.trim().isEmpty ? null : _unit.text.trim(),
      'measured_on': _date.toIso8601String().substring(0, 10),
      'notes': _notes.text.trim().isEmpty ? null : _notes.text.trim(),
    });
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Log measurement'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                for (final suggestion in _metricSuggestions)
                  ActionChip(
                    label: Text(suggestion, style: const TextStyle(fontSize: 12)),
                    visualDensity: VisualDensity.compact,
                    onPressed: () => setState(() => _metric.text = suggestion),
                  ),
              ],
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _metric,
              decoration: const InputDecoration(
                labelText: 'Metric',
                hintText: 'e.g. Weight, Bench press, Waist',
                isDense: true,
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  flex: 2,
                  child: TextField(
                    controller: _value,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(labelText: 'Value', isDense: true),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: _unit,
                    decoration: const InputDecoration(
                      labelText: 'Unit',
                      hintText: 'kg, cm, reps…',
                      isDense: true,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: _pickDate,
              icon: const Icon(Icons.calendar_today, size: 16),
              label: Text('Measured on: ${_date.toIso8601String().substring(0, 10)}'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _notes,
              maxLines: 2,
              decoration: const InputDecoration(labelText: 'Notes (optional)', isDense: true),
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(_error!, style: const TextStyle(color: Colors.red, fontSize: 12)),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Cancel')),
        FilledButton(onPressed: _submit, child: const Text('Save')),
      ],
    );
  }
}
