import 'package:flutter/material.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/api/api_client.dart';

/// App-bar bell with an unread-count badge; opens [NotificationsPage].
class NotificationBell extends StatefulWidget {
  const NotificationBell({super.key, required this.apiClient});

  final ApiClient apiClient;

  @override
  State<NotificationBell> createState() => _NotificationBellState();
}

class _NotificationBellState extends State<NotificationBell> {
  int _unread = 0;

  @override
  void initState() {
    super.initState();
    _loadCount();
  }

  Future<void> _loadCount() async {
    try {
      final data = await widget.apiClient.get('/client/notifications');
      if (mounted) {
        setState(() => _unread = (data['unread_count'] as num?)?.toInt() ?? 0);
      }
    } catch (_) {
      // Badge is best-effort; ignore connectivity errors.
    }
  }

  Future<void> _open() async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => NotificationsPage(apiClient: widget.apiClient),
      ),
    );
    _loadCount();
  }

  @override
  Widget build(BuildContext context) {
    return IconButton(
      tooltip: 'Notifications',
      onPressed: _open,
      icon: Badge(
        isLabelVisible: _unread > 0,
        label: Text(_unread > 99 ? '99+' : '$_unread'),
        child: const Icon(Icons.notifications_outlined),
      ),
    );
  }
}

/// In-app member notifications (payment reminders, billing run alerts, etc.)
/// backed by GET /client/notifications.
class NotificationsPage extends StatefulWidget {
  const NotificationsPage({super.key, required this.apiClient});

  final ApiClient apiClient;

  @override
  State<NotificationsPage> createState() => _NotificationsPageState();
}

class _NotificationsPageState extends State<NotificationsPage> {
  late Future<Map<String, dynamic>> _future;

  @override
  void initState() {
    super.initState();
    _future = _load().then((data) {
      _markAllSeen(data);
      return data;
    });
  }

  /// Once the list is on screen, everything visible counts as "seen" —
  /// mark it read server-side without refreshing, so this visit still
  /// shows which items were unread.
  Future<void> _markAllSeen(Map<String, dynamic> data) async {
    final unread = (data['unread_count'] as num?)?.toInt() ?? 0;
    if (unread == 0) return;
    try {
      await widget.apiClient.post('/client/notifications/read-all');
    } catch (_) {}
  }

  Future<Map<String, dynamic>> _load() =>
      widget.apiClient.get('/client/notifications');

  Future<void> _refresh() async {
    setState(() => _future = _load());
    await _future;
  }

  Future<void> _markAllRead() async {
    try {
      await widget.apiClient.post('/client/notifications/read-all');
    } catch (_) {
      // Non-fatal — the list still refreshes below.
    }
    await _refresh();
  }

  Future<void> _openNotification(Map<String, dynamic> n) async {
    if (n['read'] == true) return;
    final id = n['id'];
    if (id == null) return;
    try {
      await widget.apiClient.post('/client/notifications/$id/read');
    } catch (_) {}
    setState(() => n['read'] = true);
  }

  IconData _iconFor(String? type) {
    switch (type) {
      case 'invoice_reminder':
        return Icons.receipt_long_outlined;
      case 'invoice':
        return Icons.receipt_outlined;
      case 'payment':
      case 'receipt':
        return Icons.payments_outlined;
      case 'motivational':
        return Icons.local_fire_department_outlined;
      case 'membership':
        return Icons.card_membership_outlined;
      default:
        return Icons.notifications_outlined;
    }
  }

  String _timeAgo(String? iso) {
    if (iso == null) return '';
    final dt = DateTime.tryParse(iso)?.toLocal();
    if (dt == null) return '';
    final diff = DateTime.now().difference(dt);
    if (diff.inMinutes < 1) return 'just now';
    if (diff.inHours < 1) return '${diff.inMinutes}m ago';
    if (diff.inDays < 1) return '${diff.inHours}h ago';
    if (diff.inDays < 7) return '${diff.inDays}d ago';
    return '${dt.day}/${dt.month}/${dt.year}';
  }

  @override
  Widget build(BuildContext context) {
    final t = LiquidGlassTheme.of(context);
    return Scaffold(
      backgroundColor: t.pageBg,
      appBar: AppBar(
        title: const Text('Notifications'),
        actions: [
          FutureBuilder<Map<String, dynamic>>(
            future: _future,
            builder: (context, snap) {
              final unread = (snap.data?['unread_count'] as num?)?.toInt() ?? 0;
              if (unread == 0) return const SizedBox.shrink();
              return TextButton(
                onPressed: _markAllRead,
                child: const Text('Mark all read'),
              );
            },
          ),
        ],
      ),
      body: AmbientBackground(
        theme: t,
        child: FutureBuilder<Map<String, dynamic>>(
          future: _future,
          builder: (context, snapshot) {
            if (snapshot.connectionState != ConnectionState.done) {
              return const Center(child: CircularProgressIndicator());
            }
            if (snapshot.hasError) {
              return Center(child: Text(snapshot.error.toString()));
            }

            final list = (snapshot.data?['notifications'] as List?)
                    ?.whereType<Map<String, dynamic>>()
                    .toList() ??
                const <Map<String, dynamic>>[];

            if (list.isEmpty) {
              return const Center(
                child: Text(
                  'No notifications yet.\nPayment reminders and billing alerts will appear here.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: Colors.grey),
                ),
              );
            }

            return RefreshIndicator(
              onRefresh: _refresh,
              child: ListView.separated(
                padding: const EdgeInsets.all(16),
                itemCount: list.length,
                separatorBuilder: (_, _) => const SizedBox(height: 8),
                itemBuilder: (context, i) {
                  final n = list[i];
                  final isRead = n['read'] == true;
                  return GlassCard(
                    child: ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: Icon(
                        _iconFor(n['type']?.toString()),
                        color: isRead
                            ? Colors.grey
                            : Theme.of(context).colorScheme.primary,
                      ),
                      title: Text(
                        n['title']?.toString() ?? '',
                        style: TextStyle(
                          fontWeight:
                              isRead ? FontWeight.w500 : FontWeight.w700,
                        ),
                      ),
                      subtitle: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if ((n['body']?.toString() ?? '').isNotEmpty)
                            Padding(
                              padding: const EdgeInsets.only(top: 4),
                              child: Text(n['body'].toString()),
                            ),
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text(
                              _timeAgo(n['created_at']?.toString()),
                              style: const TextStyle(
                                fontSize: 11,
                                color: Colors.grey,
                              ),
                            ),
                          ),
                        ],
                      ),
                      trailing: isRead
                          ? const Icon(
                              Icons.check_circle,
                              size: 18,
                              color: Colors.green,
                            )
                          : IconButton(
                              tooltip: 'Mark as read',
                              icon: Icon(
                                Icons.check_circle_outline,
                                size: 20,
                                color: Theme.of(context).colorScheme.primary,
                              ),
                              onPressed: () => _openNotification(n),
                            ),
                      onTap: () => _openNotification(n),
                    ),
                  );
                },
              ),
            );
          },
        ),
      ),
    );
  }
}
