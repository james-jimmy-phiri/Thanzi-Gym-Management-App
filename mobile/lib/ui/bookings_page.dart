import 'package:flutter/material.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/api/api_client.dart';

class BookingsPage extends StatefulWidget {
  const BookingsPage({
    super.key,
    required this.apiClient,
    required this.isMember,
    required this.canManage,
    this.embedded = false,
  });

  final ApiClient apiClient;
  final bool isMember;
  final bool canManage;
  final bool embedded;

  @override
  State<BookingsPage> createState() => _BookingsPageState();
}

class _BookingsPageState extends State<BookingsPage> {
  List<dynamic> _bookings = [];
  List<dynamic> _memberOptions = [];
  List<dynamic> _classOptions = [];
  List<dynamic> _trainerOptions = [];
  Map<String, dynamic> _stats = {};
  String _currency = 'MWK';
  String _status = '';
  bool _loading = true;
  String? _error;

  static const _filters = [
    ('', 'All'),
    ('booked', 'Booked'),
    ('attended', 'Attended'),
    ('no_show', 'No-show'),
    ('cancelled', 'Cancelled'),
  ];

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
      final query = _status.isEmpty ? '' : '?status=$_status';
      final data = await widget.apiClient.get('/bookings$query');
      if (!mounted) return;
      setState(() {
        _bookings = data['bookings'] as List? ?? [];
        _stats = data['stats'] as Map<String, dynamic>? ?? {};
        _memberOptions = data['member_options'] as List? ?? [];
        _classOptions = data['class_options'] as List? ?? [];
        _trainerOptions = data['trainer_options'] as List? ?? [];
        _currency = data['currency'] as String? ?? 'MWK';
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e is ApiException ? e.message : 'Could not load bookings.';
        _loading = false;
      });
    }
  }

  Future<void> _setStatus(Map<String, dynamic> b, String status) async {
    String? reason;
    if (status == 'cancelled') {
      final ctrl = TextEditingController();
      reason = await showDialog<String>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Cancel booking'),
          content: TextField(
            controller: ctrl,
            decoration: const InputDecoration(hintText: 'Reason (optional)'),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Back')),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
              child: const Text('Cancel booking'),
            ),
          ],
        ),
      );
      ctrl.dispose();
      if (reason == null) return;
    }

    try {
      await widget.apiClient.patch('/bookings/${b['id']}/status', {
        'status': status,
        'cancel_reason': reason?.isEmpty == true ? null : reason,
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Booking ${_statusLabel(status)}.')),
      );
      _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e is ApiException ? e.message : 'Update failed.')),
      );
    }
  }

  Future<void> _openNewBooking() async {
    final type = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Padding(
              padding: EdgeInsets.all(16),
              child: Text('New booking', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            ),
            if (_classOptions.isNotEmpty)
              ListTile(
                leading: const Icon(Icons.groups_outlined),
                title: const Text('Group class seat'),
                onTap: () => Navigator.pop(ctx, 'class'),
              ),
            if (_trainerOptions.isNotEmpty)
              ListTile(
                leading: const Icon(Icons.person_outline),
                title: const Text('Private trainer session'),
                onTap: () => Navigator.pop(ctx, 'private'),
              ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
    if (type == null || !mounted) return;

    int? memberId;
    if (!widget.isMember) {
      if (_memberOptions.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('No active members available to book.')),
        );
        return;
      }
      memberId = await _pickOption(
        title: 'Select member',
        options: _memberOptions.cast<Map<String, dynamic>>(),
        labelOf: (m) => '${m['name'] ?? '—'}',
        subtitleOf: (m) => m['member_number'] as String?,
      );
      if (memberId == null || !mounted) return;
    }

    int? targetId;
    DateTime? when;
    int duration = 60;

    if (type == 'class') {
      targetId = await _pickOption(
        title: 'Select class',
        options: _classOptions.cast<Map<String, dynamic>>(),
        labelOf: (c) => '${c['name'] ?? 'Class'}',
        subtitleOf: (c) => '${c['day_name']} · ${c['start_time']}',
      );
      if (targetId == null || !mounted) return;
      final cls = _classOptions.cast<Map<String, dynamic>>().firstWhere((c) => c['id'] == targetId);
      final initial = DateTime.tryParse(cls['next_at'] as String? ?? '') ?? DateTime.now();
      when = await _pickDateTime(initial);
      if (when == null || !mounted) return;
    } else {
      targetId = await _pickOption(
        title: 'Select trainer',
        options: _trainerOptions.cast<Map<String, dynamic>>(),
        labelOf: (t) => '${t['name'] ?? 'Trainer'}',
        subtitleOf: (t) => '$_currency ${_fmtNum(t['hourly_rate'])}/hr',
      );
      if (targetId == null || !mounted) return;
      final tr = _trainerOptions.cast<Map<String, dynamic>>().firstWhere((t) => t['id'] == targetId);
      duration = (tr['session_minutes'] as num?)?.toInt() ?? 60;
      when = await _pickDateTime(DateTime.now().add(const Duration(hours: 1)));
      if (when == null || !mounted) return;
    }

    try {
      await widget.apiClient.post('/bookings', {
        'booking_type': type,
        'member_id': ?memberId,
        if (type == 'class') 'gym_class_id': targetId,
        if (type == 'private') 'trainer_profile_id': targetId,
        'scheduled_at': when.toIso8601String().substring(0, 16),
        if (type == 'private') 'duration_minutes': duration,
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Booking confirmed.')),
      );
      _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e is ApiException ? e.message : 'Booking failed.')),
      );
    }
  }

  Future<int?> _pickOption({
    required String title,
    required List<Map<String, dynamic>> options,
    required String Function(Map<String, dynamic>) labelOf,
    String? Function(Map<String, dynamic>)? subtitleOf,
  }) {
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
              Padding(
                padding: const EdgeInsets.all(16),
                child: Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              ),
              Flexible(
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: options.length,
                  itemBuilder: (_, i) {
                    final o = options[i];
                    final sub = subtitleOf?.call(o);
                    return ListTile(
                      dense: true,
                      title: Text(labelOf(o)),
                      subtitle: sub != null && sub.isNotEmpty ? Text(sub) : null,
                      onTap: () => Navigator.pop(ctx, (o['id'] as num).toInt()),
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

  Future<DateTime?> _pickDateTime(DateTime initial) async {
    final now = DateTime.now();
    final safeInitial = initial.isBefore(now) ? now : initial;
    final date = await showDatePicker(
      context: context,
      initialDate: safeInitial,
      firstDate: now,
      lastDate: now.add(const Duration(days: 365)),
    );
    if (date == null || !mounted) return null;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(hour: initial.hour, minute: initial.minute),
    );
    if (time == null) return null;
    return DateTime(date.year, date.month, date.day, time.hour, time.minute);
  }

  String _statusLabel(String s) => switch (s) {
        'attended' => 'marked attended',
        'no_show' => 'marked no-show',
        'cancelled' => 'cancelled',
        'booked' => 'rebooked',
        _ => s,
      };

  String _fmtNum(dynamic value) {
    final n = (value as num?)?.round() ?? 0;
    final s = n.toString();
    return s.replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]},');
  }

  @override
  Widget build(BuildContext context) {
    final t = LiquidGlassTheme.of(context);
    final canCreate = _classOptions.isNotEmpty || _trainerOptions.isNotEmpty;
    final body = Column(
      children: [
        if (_stats.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Row(
              children: [
                _miniStat('Today', _stats['today']),
                const SizedBox(width: 8),
                _miniStat('Week', _stats['this_week']),
                const SizedBox(width: 8),
                _miniStat('Upcoming', _stats['upcoming']),
                const SizedBox(width: 8),
                _miniStat('Booked', _stats['booked']),
              ],
            ),
          ),
        SizedBox(
          height: 50,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            children: [
              for (final (value, label) in _filters)
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(label),
                    selected: _status == value,
                    onSelected: (_) {
                      setState(() => _status = value);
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
                  : _bookings.isEmpty
                      ? const Center(child: Text('No bookings found.'))
                      : RefreshIndicator(
                          onRefresh: _load,
                          child: ListView.separated(
                            padding: EdgeInsets.fromLTRB(
                              16,
                              4,
                              16,
                              widget.embedded ? kFloatingNavBottomClearance + 24 : 88,
                            ),
                            itemCount: _bookings.length,
                            separatorBuilder: (_, _) => const SizedBox(height: 8),
                            itemBuilder: (context, i) => _bookingCard(_bookings[i] as Map<String, dynamic>),
                          ),
                        ),
        ),
      ],
    );

    return Scaffold(
      backgroundColor: t.pageBg,
      appBar: widget.embedded ? null : AppBar(title: Text(widget.isMember ? 'My bookings' : 'Bookings')),
      floatingActionButton: canCreate
          ? FloatingActionButton.extended(
              onPressed: _openNewBooking,
              icon: const Icon(Icons.add),
              label: const Text('Book'),
            )
          : null,
      body: widget.embedded ? body : AmbientBackground(theme: t, child: body),
    );
  }

  Widget _miniStat(String label, dynamic value) {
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

  Widget _bookingCard(Map<String, dynamic> b) {
    final status = b['status'] as String? ?? 'booked';
    final isBooked = status == 'booked';

    return GlassCard(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    b['title'] as String? ?? 'Booking',
                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                  ),
                ),
                _statusChip(status),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              '${b['scheduled_label']} · ${b['duration_minutes']} min'
              '${b['trainer'] != null ? ' · ${b['trainer']}' : ''}',
              style: const TextStyle(color: Colors.grey, fontSize: 12),
            ),
            if (!widget.isMember)
              Padding(
                padding: const EdgeInsets.only(top: 2),
                child: Text(
                  '${b['member_name']}${b['member_number'] != null ? ' · ${b['member_number']}' : ''}',
                  style: const TextStyle(fontSize: 12),
                ),
              ),
            if (b['cancel_reason'] != null && status == 'cancelled')
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  'Reason: ${b['cancel_reason']}',
                  style: const TextStyle(fontSize: 11, fontStyle: FontStyle.italic, color: Colors.grey),
                ),
              ),
            const SizedBox(height: 8),
            Wrap(
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 6,
              runSpacing: 6,
              children: [
                if ((b['price'] as num? ?? 0) > 0)
                  Padding(
                    padding: const EdgeInsets.only(right: 6),
                    child: Text(
                      '$_currency ${_fmtNum(b['price'])}',
                      style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                    ),
                  ),
                if (isBooked && widget.canManage) ...[
                  _action('Attended', Colors.green, () => _setStatus(b, 'attended')),
                  _action('No-show', Colors.red, () => _setStatus(b, 'no_show')),
                  _action('Cancel', Colors.orange, () => _setStatus(b, 'cancelled')),
                ],
                if (isBooked && widget.isMember)
                  _action('Cancel', Colors.orange, () => _setStatus(b, 'cancelled')),
                if (status == 'attended' && widget.canManage)
                  _action('No-show', Colors.red, () => _setStatus(b, 'no_show')),
                if (status != 'booked' && status != 'cancelled' && widget.canManage)
                  _action('Rebook', Colors.blueGrey, () => _setStatus(b, 'booked')),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _action(String label, Color color, VoidCallback onTap) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(8),
        ),
        child: Text(label, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: color)),
      ),
    );
  }

  Widget _statusChip(String status) {
    final (label, color) = switch (status) {
      'booked' => ('Booked', Colors.blue),
      'attended' => ('Attended', Colors.green),
      'cancelled' => ('Cancelled', Colors.grey),
      'no_show' => ('No-show', Colors.red),
      _ => (status, Colors.grey),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(label, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: color)),
    );
  }
}
