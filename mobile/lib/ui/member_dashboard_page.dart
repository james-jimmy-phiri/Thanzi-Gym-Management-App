import 'package:flutter/material.dart';
import 'package:thanzi_gym/api/api_client.dart';

class MemberDashboardPage extends StatefulWidget {
  const MemberDashboardPage({super.key, required this.apiClient});

  final ApiClient apiClient;

  @override
  State<MemberDashboardPage> createState() => _MemberDashboardPageState();
}

class _MemberDashboardPageState extends State<MemberDashboardPage> {
  late Future<Map<String, dynamic>> _dashboardFuture;

  @override
  void initState() {
    super.initState();
    _dashboardFuture = _load();
  }

  Future<Map<String, dynamic>> _load() => widget.apiClient.get('/client/dashboard');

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
            return _ErrorState(message: snapshot.error.toString(), onRetry: _refresh);
          }

          final data = snapshot.data ?? {};
          final member = _asMap(data['member']);
          final gym = _asMap(data['gym']);
          final currency = gym['currency'] as String? ?? 'MWK';

          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              _MemberCard(member: member, currency: currency),
              const SizedBox(height: 16),
              _SectionTitle('Membership'),
              _InfoTile('Plan', member['plan'] is Map ? (member['plan'] as Map)['name'] : '—'),
              _InfoTile('Member since', _date(member['joined_on'])),
              _InfoTile('Status', member['status'] ?? '—'),
              if ((member['qr_payload'] as String?)?.isNotEmpty ?? false) ...[
                const SizedBox(height: 12),
                SelectableText(
                  'Check-in payload: ${member['qr_payload']}',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ],
              const SizedBox(height: 20),
              _SectionTitle('Recent attendance'),
              ..._list(data['attendance']).take(8).map((item) => _AttendanceTile(item: item)),
              if (_list(data['attendance']).isEmpty) const _EmptyText('No attendance records yet.'),
              const SizedBox(height: 20),
              _SectionTitle('Invoices'),
              ..._list(data['invoices']).take(6).map((item) => _InvoiceTile(item: item, currency: currency)),
              if (_list(data['invoices']).isEmpty) const _EmptyText('No invoices yet.'),
              const SizedBox(height: 20),
              _SectionTitle('Payments'),
              ..._list(data['payments']).take(6).map((item) => _PaymentTile(item: item, currency: currency)),
              if (_list(data['payments']).isEmpty) const _EmptyText('No payments yet.'),
              const SizedBox(height: 20),
              _SectionTitle('Progress'),
              ..._list(data['progress']).take(6).map((item) => _ProgressTile(item: item)),
              if (_list(data['progress']).isEmpty) const _EmptyText('No progress entries yet.'),
            ],
          );
        },
      ),
    );
  }

  Map<String, dynamic> _asMap(dynamic value) => value is Map<String, dynamic> ? value : <String, dynamic>{};

  List<Map<String, dynamic>> _list(dynamic value) {
    if (value is! List) return const [];
    return value.whereType<Map<String, dynamic>>().toList();
  }

  String _date(dynamic value) {
    if (value == null) return '—';
    final text = value.toString();
    return text.length >= 10 ? text.substring(0, 10) : text;
  }
}

class _MemberCard extends StatelessWidget {
  const _MemberCard({required this.member, required this.currency});

  final Map<String, dynamic> member;
  final String currency;

  @override
  Widget build(BuildContext context) {
    final balance = member['balance'];
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(member['name'] ?? 'Member', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 4),
            Text('${member['member_number'] ?? ''} · ${member['phone'] ?? ''}'),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _Metric(label: 'Balance', value: '$currency ${balance ?? '0'}'),
                ),
                Expanded(
                  child: _Metric(label: 'Plan', value: member['plan'] is Map ? (member['plan'] as Map)['name'] ?? '—' : '—'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _Metric extends StatelessWidget {
  const _Metric({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: Theme.of(context).textTheme.labelMedium),
        Text(value, style: Theme.of(context).textTheme.titleMedium),
      ],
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
      child: Text(title, style: Theme.of(context).textTheme.titleMedium),
    );
  }
}

class _InfoTile extends StatelessWidget {
  const _InfoTile(this.label, this.value);

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      dense: true,
      contentPadding: EdgeInsets.zero,
      title: Text(label),
      trailing: Text(value),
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
      leading: const Icon(Icons.fitness_center),
      title: Text(session['session_date']?.toString() ?? _date(item['marked_at'])),
      subtitle: Text('${item['status'] ?? '—'} · ${item['source'] ?? ''}'),
      trailing: Text(_date(item['marked_at'])),
    );
  }
}

class _InvoiceTile extends StatelessWidget {
  const _InvoiceTile({required this.item, required this.currency});

  final Map<String, dynamic> item;
  final String currency;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      dense: true,
      leading: const Icon(Icons.receipt_long),
      title: Text(item['invoice_number'] ?? 'Invoice'),
      subtitle: Text('${item['status'] ?? '—'} · due ${_date(item['due_on'])}'),
      trailing: Text('$currency ${item['total'] ?? '0'}'),
    );
  }
}

class _PaymentTile extends StatelessWidget {
  const _PaymentTile({required this.item, required this.currency});

  final Map<String, dynamic> item;
  final String currency;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      dense: true,
      leading: const Icon(Icons.payments),
      title: Text(item['receipt_number'] ?? 'Payment'),
      subtitle: Text('${item['method'] ?? '—'} · ${_date(item['paid_on'])}'),
      trailing: Text('$currency ${item['amount'] ?? '0'}'),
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
      leading: const Icon(Icons.trending_up),
      title: Text('${item['metric'] ?? 'Progress'}: ${item['value'] ?? '—'} ${item['unit'] ?? ''}'),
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
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Text(text, style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey)),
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
          child: FilledButton.icon(onPressed: onRetry, icon: const Icon(Icons.refresh), label: const Text('Retry')),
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
