import 'package:flutter/material.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/api/api_client.dart';

class ClassesPage extends StatefulWidget {
  const ClassesPage({
    super.key,
    required this.apiClient,
    required this.isMember,
    this.sessionName,
    this.embedded = false,
  });

  final ApiClient apiClient;
  final bool isMember;
  final String? sessionName;
  final bool embedded;

  @override
  State<ClassesPage> createState() => _ClassesPageState();
}

class _ClassesPageState extends State<ClassesPage> {
  static const _days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  List<dynamic> _classes = [];
  List<dynamic> _categories = [];
  List<dynamic> _memberOptions = [];
  String _currency = 'MWK';
  String _category = '';
  int? _day;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
    if (!widget.isMember) _loadMembers();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final params = <String, String>{};
      if (_category.isNotEmpty) params['category'] = _category;
      if (_day != null) params['day'] = '$_day';
      final query = params.entries.map((e) => '${e.key}=${Uri.encodeComponent(e.value)}').join('&');
      final data = await widget.apiClient.get('/classes${query.isEmpty ? '' : '?$query'}');
      if (!mounted) return;
      setState(() {
        _classes = data['classes'] as List? ?? [];
        _categories = data['categories'] as List? ?? [];
        _currency = data['currency'] as String? ?? 'MWK';
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e is ApiException ? e.message : 'Could not load classes.';
        _loading = false;
      });
    }
  }

  Future<void> _loadMembers() async {
    try {
      final data = await widget.apiClient.get('/bookings');
      if (!mounted) return;
      setState(() => _memberOptions = data['member_options'] as List? ?? []);
    } catch (_) {}
  }

  Future<void> _book(Map<String, dynamic> cls) async {
    int? memberId;
    if (!widget.isMember) {
      if (_memberOptions.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('No active members available to book.')),
        );
        return;
      }
      memberId = await _pickMember();
      if (memberId == null || !mounted) return;
    }

    final initialStr = cls['next_at'] as String?;
    final when = await _pickDateTime(initialStr, cls['start_time'] as String?);
    if (when == null || !mounted) return;

    try {
      await widget.apiClient.post('/bookings', {
        'booking_type': 'class',
        'member_id': ?memberId,
        'gym_class_id': cls['id'],
        'scheduled_at': when.toIso8601String().substring(0, 16),
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Class booked successfully.')),
      );
      _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e is ApiException ? e.message : 'Booking failed.')),
      );
    }
  }

  Future<int?> _pickMember() async {
    return showModalBottomSheet<int>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.65),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Padding(
                padding: EdgeInsets.all(16),
                child: Text('Book for member', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
              ),
              Flexible(
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: _memberOptions.length,
                  itemBuilder: (_, i) {
                    final mm = _memberOptions[i] as Map<String, dynamic>;
                    return ListTile(
                      dense: true,
                      title: Text(mm['name'] as String? ?? '—'),
                      subtitle: Text(mm['member_number'] as String? ?? ''),
                      onTap: () => Navigator.pop(ctx, (mm['id'] as num).toInt()),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<DateTime?> _pickDateTime(String? initial, String? startTime) async {
    final now = DateTime.now();
    final parsed = initial != null ? DateTime.tryParse(initial) : null;
    final initialDate = (parsed != null && !parsed.isBefore(now)) ? parsed : now;
    final date = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: now,
      lastDate: now.add(const Duration(days: 365)),
    );
    if (date == null || !mounted) return null;

    var initHour = initialDate.hour;
    var initMin = initialDate.minute;
    if (startTime != null && startTime.contains(':')) {
      final parts = startTime.split(':');
      initHour = int.tryParse(parts[0]) ?? initHour;
      initMin = int.tryParse(parts[1]) ?? initMin;
    }

    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(hour: initHour, minute: initMin),
    );
    if (time == null) return null;
    return DateTime(date.year, date.month, date.day, time.hour, time.minute);
  }

  String _fmtNum(dynamic value) {
    final n = (value as num?)?.round() ?? 0;
    return n.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]},');
  }

  @override
  Widget build(BuildContext context) {
    final t = LiquidGlassTheme.of(context);
    final content = Column(
      children: [
        // Day chips
        SizedBox(
          height: 48,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            children: [
              _chip('All days', _day == null, () {
                setState(() => _day = null);
                _load();
              }),
              for (var i = 0; i < 7; i++)
                _chip(_days[i], _day == i, () {
                  setState(() => _day = i);
                  _load();
                }),
            ],
          ),
        ),
        // Category chips (incl. Aerobics)
        SizedBox(
          height: 44,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            children: [
              _chip('All', _category.isEmpty, () {
                setState(() => _category = '');
                _load();
              }),
              for (final c in _categories)
                _chip(
                  c['label'] as String? ?? '',
                  _category == c['key'],
                  () {
                    setState(() => _category = c['key'] as String? ?? '');
                    _load();
                  },
                ),
            ],
          ),
        ),
        if (_category == 'aerobics')
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 6, 16, 2),
            child: GlassCard(
              child: const Padding(
                padding: EdgeInsets.all(12),
                child: Row(
                  children: [
                    Icon(Icons.local_fire_department, color: Colors.purple, size: 22),
                    SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'Aerobics — high-energy, music-driven cardio sessions for all fitness levels.',
                        style: TextStyle(fontSize: 12),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _error != null
                  ? Center(child: Text(_error!))
                  : _classes.isEmpty
                      ? const Center(child: Text('No classes scheduled.'))
                      : RefreshIndicator(
                          onRefresh: _load,
                          child: ListView.separated(
                            padding: EdgeInsets.fromLTRB(
                              16,
                              10,
                              16,
                              widget.embedded ? kFloatingNavBottomClearance : 20,
                            ),
                            itemCount: _classes.length,
                            separatorBuilder: (_, _) => const SizedBox(height: 8),
                            itemBuilder: (context, i) {
                              final c = _classes[i] as Map<String, dynamic>;
                              final cap = (c['capacity'] as num? ?? 1).toInt().clamp(1, 9999);
                              final booked = (c['booked'] as num? ?? 0).toInt();
                              final spots = (c['spots_left'] as num? ?? 0).toInt();
                              final full = spots <= 0;
                              return GlassCard(
                                padding: const EdgeInsets.all(16),
                                child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        children: [
                                          Expanded(
                                            child: Text(
                                              c['name'] as String? ?? '',
                                              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                                            ),
                                          ),
                                          Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                            decoration: BoxDecoration(
                                              color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.1),
                                              borderRadius: BorderRadius.circular(20),
                                            ),
                                            child: Text(
                                              c['category_label'] as String? ?? '',
                                              style: TextStyle(fontSize: 11, color: Theme.of(context).colorScheme.primary),
                                            ),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 6),
                                      Text(
                                        '${c['day_name']} · ${c['start_time']} · ${c['duration_minutes']} min'
                                        '${c['trainer'] != null ? ' · ${c['trainer']}' : ''}',
                                        style: const TextStyle(color: Colors.grey, fontSize: 12),
                                      ),
                                      if (c['description'] != null && (c['description'] as String).isNotEmpty)
                                        Padding(
                                          padding: const EdgeInsets.only(top: 4),
                                          child: Text(c['description'] as String, style: const TextStyle(fontSize: 12)),
                                        ),
                                      const SizedBox(height: 8),
                                      ClipRRect(
                                        borderRadius: BorderRadius.circular(4),
                                        child: LinearProgressIndicator(
                                          value: (booked / cap).clamp(0.0, 1.0),
                                          minHeight: 5,
                                          color: full ? Colors.red : (spots <= 3 ? Colors.amber : null),
                                        ),
                                      ),
                                      const SizedBox(height: 8),
                                      Row(
                                        children: [
                                          Icon(Icons.people_outline, size: 15, color: full ? Colors.red : Colors.grey),
                                          const SizedBox(width: 4),
                                          Text(
                                            full ? 'Full' : '$spots of $cap spots left',
                                            style: TextStyle(fontSize: 12, color: full ? Colors.red : Colors.grey),
                                          ),
                                          const Spacer(),
                                          if (c['price'] != null && (c['price'] as num) > 0)
                                            Text(
                                              '$_currency ${_fmtNum(c['price'])}',
                                              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                                            ),
                                          const SizedBox(width: 8),
                                          FilledButton(
                                            onPressed: full ? null : () => _book(c),
                                            style: FilledButton.styleFrom(
                                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                                              minimumSize: Size.zero,
                                            ),
                                            child: const Text('Book', style: TextStyle(fontSize: 12)),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ),
                              );
                            },
                          ),
                        ),
        ),
      ],
    );

    if (widget.embedded) return content;

    return Scaffold(
      backgroundColor: t.pageBg,
      appBar: AppBar(title: const Text('Classes')),
      body: AmbientBackground(theme: t, child: content),
    );
  }

  Widget _chip(String label, bool selected, VoidCallback onTap) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ChoiceChip(
        label: Text(label),
        selected: selected,
        onSelected: (_) => onTap(),
        visualDensity: VisualDensity.compact,
      ),
    );
  }
}
