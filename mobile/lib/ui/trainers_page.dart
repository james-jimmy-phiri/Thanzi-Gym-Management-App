import 'package:flutter/material.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/api/api_client.dart';

class TrainersPage extends StatefulWidget {
  const TrainersPage({
    super.key,
    required this.apiClient,
    required this.isMember,
    this.embedded = false,
  });

  final ApiClient apiClient;
  final bool isMember;
  final bool embedded;

  @override
  State<TrainersPage> createState() => _TrainersPageState();
}

class _TrainersPageState extends State<TrainersPage> {
  List<dynamic> _trainers = [];
  List<dynamic> _specialties = [];
  List<dynamic> _memberOptions = [];
  String _currency = 'MWK';
  String _q = '';
  String _specialty = '';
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
      if (_q.isNotEmpty) params['q'] = _q;
      if (_specialty.isNotEmpty) params['specialty'] = _specialty;
      final query = params.entries.map((e) => '${e.key}=${Uri.encodeComponent(e.value)}').join('&');
      final data = await widget.apiClient.get('/trainers${query.isEmpty ? '' : '?$query'}');
      if (!mounted) return;
      setState(() {
        _trainers = data['trainers'] as List? ?? [];
        _specialties = data['specialties'] as List? ?? [];
        _currency = data['currency'] as String? ?? 'MWK';
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e is ApiException ? e.message : 'Could not load trainers.';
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

  Future<void> _openTrainer(Map<String, dynamic> t) async {
    Map<String, dynamic>? detail;
    try {
      final data = await widget.apiClient.get('/trainers/${t['id']}');
      detail = data['trainer'] as Map<String, dynamic>?;
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e is ApiException ? e.message : 'Could not load profile.')),
      );
      return;
    }
    if (!mounted || detail == null) return;
    _showTrainerSheet(detail);
  }

  void _showTrainerSheet(Map<String, dynamic> t) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => DraggableScrollableSheet(
        initialChildSize: 0.78,
        maxChildSize: 0.95,
        expand: false,
        builder: (ctx, scroll) => _TrainerDetailSheet(
          apiClient: widget.apiClient,
          trainer: t,
          currency: _currency,
          isMember: widget.isMember,
          memberOptions: _memberOptions,
          scrollController: scroll,
          onChanged: _load,
        ),
      ),
    );
  }

  String _fmtNum(dynamic value) {
    final n = (value as num?)?.round() ?? 0;
    return n.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]},');
  }

  @override
  Widget build(BuildContext context) {
    final content = Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: TextField(
            decoration: const InputDecoration(
              hintText: 'Search trainers…',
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
        if (_specialties.isNotEmpty)
          SizedBox(
            height: 44,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                _chip('All', _specialty.isEmpty, () {
                  setState(() => _specialty = '');
                  _load();
                }),
                for (final s in _specialties)
                  _chip(s.toString(), _specialty == s.toString(), () {
                    setState(() => _specialty = s.toString());
                    _load();
                  }),
              ],
            ),
          ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _error != null
                  ? Center(child: Text(_error!))
                  : _trainers.isEmpty
                      ? const Center(child: Text('No trainers found.'))
                      : RefreshIndicator(
                          onRefresh: _load,
                          child: ListView.separated(
                            padding: EdgeInsets.fromLTRB(
                              16,
                              10,
                              16,
                              widget.embedded ? kFloatingNavBottomClearance : 20,
                            ),
                            itemCount: _trainers.length,
                            separatorBuilder: (_, _) => const SizedBox(height: 8),
                            itemBuilder: (context, i) {
                              final t = _trainers[i] as Map<String, dynamic>;
                              final avatar = widget.apiClient.resolveUrl(t['avatar_url'] as String?);
                              return GlassCard(
                                child: ListTile(
                                  onTap: () => _openTrainer(t),
                                  leading: CircleAvatar(
                                    backgroundImage: avatar != null ? NetworkImage(avatar) : null,
                                    child: avatar == null
                                        ? Text((t['name'] as String? ?? '?')[0].toUpperCase())
                                        : null,
                                  ),
                                  title: Text(t['name'] as String? ?? 'Trainer'),
                                  subtitle: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      if (t['headline'] != null)
                                        Text(t['headline'] as String, style: const TextStyle(fontSize: 12)),
                                      const SizedBox(height: 2),
                                      Row(
                                        children: [
                                          const Icon(Icons.star, size: 14, color: Colors.amber),
                                          Text(
                                            ' ${(t['rating_avg'] as num? ?? 0).toStringAsFixed(1)} (${t['rating_count'] ?? 0})',
                                            style: const TextStyle(fontSize: 12),
                                          ),
                                          const Spacer(),
                                          Text(
                                            '$_currency ${_fmtNum(t['hourly_rate'])}/hr',
                                            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
                        ),
        ),
      ],
    );

    if (widget.embedded) return content;

    final t = LiquidGlassTheme.of(context);
    return Scaffold(
      backgroundColor: t.pageBg,
      appBar: AppBar(title: const Text('Trainers')),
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

class _TrainerDetailSheet extends StatefulWidget {
  const _TrainerDetailSheet({
    required this.apiClient,
    required this.trainer,
    required this.currency,
    required this.isMember,
    required this.memberOptions,
    required this.scrollController,
    required this.onChanged,
  });

  final ApiClient apiClient;
  final Map<String, dynamic> trainer;
  final String currency;
  final bool isMember;
  final List<dynamic> memberOptions;
  final ScrollController scrollController;
  final VoidCallback onChanged;

  @override
  State<_TrainerDetailSheet> createState() => _TrainerDetailSheetState();
}

class _TrainerDetailSheetState extends State<_TrainerDetailSheet> {
  late int _rating;
  late final TextEditingController _comment;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _rating = (widget.trainer['my_rating'] as num?)?.toInt() ?? 5;
    _comment = TextEditingController(text: widget.trainer['my_comment'] as String? ?? '');
  }

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  String _fmtNum(dynamic value) {
    final n = (value as num?)?.round() ?? 0;
    return n.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]},');
  }

  Future<void> _book() async {
    int? memberId;
    if (!widget.isMember) {
      if (widget.memberOptions.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('No active members available to book.')),
        );
        return;
      }
      memberId = await _pickMember();
      if (memberId == null || !mounted) return;
    }

    final when = await _pickDateTime();
    if (when == null || !mounted) return;

    final hourlyRate = (widget.trainer['hourly_rate'] as num?)?.toDouble() ?? 0;
    final duration = await showModalBottomSheet<int>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Padding(
              padding: EdgeInsets.all(16),
              child: Text('Session length', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            ),
            for (final m in [30, 45, 60, 90, 120])
              ListTile(
                title: Text('$m minutes'),
                trailing: Text(
                  hourlyRate > 0 ? '${widget.currency} ${_fmtNum(hourlyRate * m / 60)}' : 'Free',
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                onTap: () => Navigator.pop(ctx, m),
              ),
          ],
        ),
      ),
    );
    if (duration == null || !mounted) return;

    setState(() => _busy = true);
    try {
      await widget.apiClient.post('/bookings', {
        'booking_type': 'private',
        'member_id': ?memberId,
        'trainer_profile_id': widget.trainer['id'],
        'scheduled_at': when.toIso8601String().substring(0, 16),
        'duration_minutes': duration,
      });
      if (!mounted) return;
      Navigator.pop(context);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Private session booked.')),
      );
      widget.onChanged();
    } catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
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
                  itemCount: widget.memberOptions.length,
                  itemBuilder: (_, i) {
                    final mm = widget.memberOptions[i] as Map<String, dynamic>;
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

  Future<DateTime?> _pickDateTime() async {
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: now,
      firstDate: now,
      lastDate: now.add(const Duration(days: 365)),
    );
    if (date == null || !mounted) return null;
    final time = await showTimePicker(context: context, initialTime: TimeOfDay.now());
    if (time == null) return null;
    return DateTime(date.year, date.month, date.day, time.hour, time.minute);
  }

  Future<void> _submitRating(BuildContext dialogCtx) async {
    setState(() => _busy = true);
    try {
      await widget.apiClient.post('/trainers/${widget.trainer['id']}/rate', {
        'rating': _rating,
        'comment': _comment.text.trim().isEmpty ? null : _comment.text.trim(),
      });
      if (dialogCtx.mounted) Navigator.pop(dialogCtx);
      if (!mounted) return;
      Navigator.pop(context);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Thanks for rating!')),
      );
      widget.onChanged();
    } catch (e) {
      if (dialogCtx.mounted) Navigator.pop(dialogCtx);
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e is ApiException ? e.message : 'Rating failed.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.trainer;
    final avatar = widget.apiClient.resolveUrl(t['avatar_url'] as String?);
    final reviews = t['reviews'] as List? ?? [];
    final breakdown = t['rating_breakdown'] as Map? ?? {};
    final upcoming = t['upcoming'] as List? ?? [];
    final specialties = (t['specialties'] as List? ?? []).cast<String>();
    final ratingCount = (t['rating_count'] as num?)?.toInt() ?? 0;

    return ListView(
      controller: widget.scrollController,
      padding: const EdgeInsets.all(20),
      children: [
        Row(
          children: [
            CircleAvatar(
              radius: 30,
              backgroundImage: avatar != null ? NetworkImage(avatar) : null,
              child: avatar == null
                  ? Text((t['name'] as String? ?? '?')[0].toUpperCase(), style: const TextStyle(fontSize: 24))
                  : null,
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(t['name'] as String? ?? 'Trainer', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
                  if (t['headline'] != null)
                    Text(t['headline'] as String, style: const TextStyle(color: Colors.grey, fontSize: 13)),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      const Icon(Icons.star, size: 16, color: Colors.amber),
                      Text(
                        ' ${(t['rating_avg'] as num? ?? 0).toStringAsFixed(1)} · $ratingCount reviews · ${widget.currency} ${_fmtNum(t['hourly_rate'])}/hr',
                        style: const TextStyle(fontSize: 12),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
        if (specialties.isNotEmpty) ...[
          const SizedBox(height: 14),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final s in specialties)
                Chip(label: Text(s), visualDensity: VisualDensity.compact),
            ],
          ),
        ],
        if (t['bio'] != null && (t['bio'] as String).isNotEmpty) ...[
          const SizedBox(height: 14),
          Text(t['bio'] as String, style: const TextStyle(fontSize: 14, height: 1.4)),
        ],
        const SizedBox(height: 16),
        GlassCard(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Rating breakdown', style: TextStyle(fontWeight: FontWeight.bold)),
                const SizedBox(height: 8),
                for (var star = 5; star >= 1; star--)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 2),
                    child: Row(
                      children: [
                        Text('$star★', style: const TextStyle(fontSize: 12)),
                        const SizedBox(width: 8),
                        Expanded(
                          child: LinearProgressIndicator(
                            value: (breakdown['$star'] as num? ?? 0) / (ratingCount == 0 ? 1 : ratingCount),
                            minHeight: 6,
                            borderRadius: BorderRadius.circular(3),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text('${breakdown['$star'] ?? 0}', style: const TextStyle(fontSize: 11)),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: FilledButton.icon(
                onPressed: _busy ? null : _book,
                icon: const Icon(Icons.event_available, size: 18),
                label: const Text('Book private session'),
              ),
            ),
            if (widget.isMember) ...[
              const SizedBox(width: 8),
              OutlinedButton.icon(
                onPressed: _busy ? null : _showRateDialog,
                icon: const Icon(Icons.star_outline, size: 18),
                label: Text(t['my_rating'] != null ? 'Edit rating' : 'Rate'),
              ),
            ],
          ],
        ),
        const SizedBox(height: 16),
        if (upcoming.isNotEmpty) ...[
          const Text('Upcoming sessions', style: TextStyle(fontWeight: FontWeight.bold)),
          const SizedBox(height: 6),
          for (final b in upcoming)
            ListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.schedule, size: 18),
              title: Text(b['member_name'] as String? ?? '—'),
              subtitle: Text('${b['scheduled_at']} · ${b['duration_minutes']} min'),
            ),
          const SizedBox(height: 12),
        ],
        const Text('Reviews', style: TextStyle(fontWeight: FontWeight.bold)),
        const SizedBox(height: 6),
        if (reviews.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Text('No reviews yet.', style: TextStyle(color: Colors.grey)),
          )
        else
          for (final r in reviews)
            GlassCard(
              child: ListTile(
                dense: true,
                leading: CircleAvatar(child: Text((r['member_name'] as String? ?? '?')[0])),
                title: Row(
                  children: [
                    Expanded(child: Text(r['member_name'] as String? ?? 'Member', style: const TextStyle(fontSize: 13))),
                    Row(
                      children: List.generate(
                        5,
                        (i) => Icon(
                          i < (r['rating'] as num? ?? 0) ? Icons.star : Icons.star_border,
                          size: 14,
                          color: Colors.amber,
                        ),
                      ),
                    ),
                  ],
                ),
                subtitle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (r['comment'] != null && (r['comment'] as String).isNotEmpty)
                      Text(r['comment'] as String, style: const TextStyle(fontSize: 13)),
                    Text(r['created_at'] as String? ?? '', style: const TextStyle(fontSize: 11, color: Colors.grey)),
                  ],
                ),
              ),
            ),
        const SizedBox(height: 30),
      ],
    );
  }

  void _showRateDialog() {
    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: const Text('Rate trainer'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(
                  5,
                  (i) => IconButton(
                    icon: Icon(i < _rating ? Icons.star : Icons.star_border, color: Colors.amber, size: 32),
                    onPressed: () => setDlg(() => _rating = i + 1),
                  ),
                ),
              ),
              TextField(
                controller: _comment,
                decoration: const InputDecoration(hintText: 'Comment (optional)', isDense: true),
                maxLines: 2,
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(onPressed: () => _submitRating(ctx), child: const Text('Submit')),
          ],
        ),
      ),
    );
  }
}
