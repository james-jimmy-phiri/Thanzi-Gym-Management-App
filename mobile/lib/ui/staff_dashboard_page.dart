import 'dart:async';
import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:thanzi_gym/api/api_client.dart';
import 'package:thanzi_gym/services/auth_service.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/ui/widgets/dashboard_charts.dart';

/// Liquid-glass admin dashboard: greeting header, check-in search bar,
/// scrollable KPI tiles, auto-rotating stats hero, charts, members and
/// activity — all in the frosted glass design system.
class StaffDashboardPage extends StatefulWidget {
  const StaffDashboardPage({
    super.key,
    required this.apiClient,
    required this.session,
    this.onOpenAttendance,
    this.onLogout,
    this.onOpenProfile,
    this.onNavigate,
  });

  final ApiClient apiClient;
  final UserSession session;
  final VoidCallback? onOpenAttendance;
  final VoidCallback? onLogout;
  final VoidCallback? onOpenProfile;
  final void Function(String destination)? onNavigate;

  @override
  State<StaffDashboardPage> createState() => _StaffDashboardPageState();
}

class _StaffDashboardPageState extends State<StaffDashboardPage> {
  final _searchCtrl = TextEditingController();
  final _memberSearchController = TextEditingController();
  final PageController _heroPageCtrl = PageController();
  Timer? _carouselTimer;

  int _heroIndex = 0;
  String _range = 'week'; // day | week | month
  String _subTab = 'status'; // status | plan
  String _memberFilter = 'all';
  String _currency = 'MWK';
  bool _checkingIn = false;
  String? _checkInError;
  String? _lastCheckedIn;
  late Future<Map<String, dynamic>> _dashboardFuture;

  @override
  void initState() {
    super.initState();
    _dashboardFuture = _load();
    _carouselTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      if (!mounted || !_heroPageCtrl.hasClients) return;
      final slides = _heroSlides;
      if (slides.length < 2) return;
      final next = (_heroIndex + 1) % slides.length;
      _heroPageCtrl.animateToPage(
        next,
        duration: const Duration(milliseconds: 520),
        curve: Curves.easeOutCubic,
      );
    });
  }

  List<_HeroSlide> _heroSlides = const [];

  @override
  void dispose() {
    _carouselTimer?.cancel();
    _searchCtrl.dispose();
    _memberSearchController.dispose();
    _heroPageCtrl.dispose();
    super.dispose();
  }

  Future<Map<String, dynamic>> _load() async {
    final data = await widget.apiClient.get('/dashboard?range=$_range');
    final gym = _asMap(data['gym']);
    if (gym['currency'] is String) {
      _currency = gym['currency'] as String;
    }
    return data;
  }

  Future<void> _refresh() async {
    setState(() => _dashboardFuture = _load());
    await _dashboardFuture;
  }

  void _setRange(String next) {
    if (_range == next) return;
    setState(() {
      _range = next;
      _dashboardFuture = _load();
    });
  }

  // ------------------------------------------------------------------
  // CHECK-IN
  // ------------------------------------------------------------------
  Future<void> _submitCheckIn(String raw, {String source = 'manual'}) async {
    final value = raw.trim();
    if (value.isEmpty || _checkingIn) return;

    setState(() {
      _checkingIn = true;
      _checkInError = null;
    });

    try {
      final result = await widget.apiClient.post('/attendance/check-in', {
        'identifier': value,
        'source': source,
      });
      if (!mounted) return;
      _searchCtrl.clear();
      final member = _asMap(result['member']);
      setState(() {
        _lastCheckedIn =
            '${member['name'] ?? 'Member'}${result['duplicate'] == true ? ' (already in)' : ''}';
      });
      await _showCheckInModal(result);
      await _refresh();
    } on ApiException catch (e) {
      if (!mounted) return;
      if (e.statusCode == 404 || e.statusCode == 422) {
        _showNotFoundModal(value);
      } else {
        setState(() => _checkInError = e.message);
      }
    } catch (_) {
      if (!mounted) return;
      setState(() => _checkInError = 'Could not check in. Check connection.');
    } finally {
      if (mounted) setState(() => _checkingIn = false);
    }
  }

  void _showNotFoundModal(String query) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final gc = _GlassColors(isDark);
    showGeneralDialog(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'CheckInModal',
      barrierColor: Colors.black.withValues(alpha: 0.38),
      transitionDuration: const Duration(milliseconds: 280),
      pageBuilder: (ctx, _, _) => Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 22),
          child: Material(
            color: Colors.transparent,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(30),
              child: BackdropFilter(
                filter: ImageFilter.blur(sigmaX: 26, sigmaY: 26),
                child: Container(
                  padding: const EdgeInsets.all(22),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: gc.cardGradient,
                    ),
                    borderRadius: BorderRadius.circular(30),
                    border: Border.all(color: gc.cardBorder, width: 1.5),
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 68,
                        height: 68,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: const Color(0xFFEF4444).withValues(alpha: 0.20),
                          border: Border.all(
                              color: const Color(0xFFEF4444), width: 2),
                        ),
                        child: const Icon(Icons.close_rounded,
                            color: Color(0xFFEF4444), size: 36),
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 14, vertical: 5),
                        decoration: BoxDecoration(
                          color: const Color(0xFFEF4444).withValues(alpha: 0.18),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: const Text(
                          'MEMBER NOT FOUND',
                          style: TextStyle(
                            color: Color(0xFFEF4444),
                            fontSize: 11.5,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.6,
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        'ID: ${query.toUpperCase()}',
                        style: TextStyle(
                          color: gc.textPrimary,
                          fontSize: 21,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'No matching record in Aerobics & Fitness Center',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: gc.textSecondary, fontSize: 13),
                      ),
                      const SizedBox(height: 20),
                      SizedBox(
                        width: double.infinity,
                        height: 52,
                        child: ElevatedButton(
                          onPressed: () => Navigator.pop(ctx),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: gc.limeButton,
                            foregroundColor: const Color(0xFF111317),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(28),
                            ),
                            elevation: 0,
                          ),
                          child: const Text('Confirm & Close',
                              style: TextStyle(
                                  fontSize: 15, fontWeight: FontWeight.w800)),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
      transitionBuilder: (ctx, anim, _, child) => Transform.scale(
        scale: Curves.easeOutBack.transform(anim.value),
        child: Opacity(opacity: anim.value, child: child),
      ),
    );
  }

  void _openQrScannerSheet(_GlassColors gc) {
    HapticFeedback.selectionClick();
    final ctrl = TextEditingController();
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (ctx) {
        return Padding(
          padding: EdgeInsets.only(
            bottom: MediaQuery.of(ctx).viewInsets.bottom,
          ),
          child: ClipRRect(
            borderRadius: const BorderRadius.vertical(top: Radius.circular(32)),
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 24, sigmaY: 24),
              child: Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  gradient: LinearGradient(colors: gc.cardGradient),
                  borderRadius:
                      const BorderRadius.vertical(top: Radius.circular(32)),
                  border: Border.all(color: gc.cardBorder),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 46,
                      height: 5,
                      decoration: BoxDecoration(
                        color: gc.limeButton,
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    const SizedBox(height: 18),
                    Text(
                      'Scan Member QR / Barcode',
                      style: TextStyle(
                        color: gc.textPrimary,
                        fontSize: 19,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Paste the QR payload, barcode, or Membership ID to check in.',
                      textAlign: TextAlign.center,
                      style:
                          TextStyle(color: gc.textSecondary, fontSize: 13.5),
                    ),
                    const SizedBox(height: 18),
                    Container(
                      width: 120,
                      height: 120,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(24),
                        border: Border.all(color: gc.limeButton, width: 2.5),
                        color: Colors.black.withValues(alpha: 0.18),
                      ),
                      child: Icon(
                        Icons.qr_code_scanner_rounded,
                        size: 64,
                        color: gc.limeButton,
                      ),
                    ),
                    const SizedBox(height: 18),
                    _glassInput(
                      gc: gc,
                      controller: ctrl,
                      hint: 'QR payload / Barcode / ID',
                      icon: Icons.qr_code_2_rounded,
                    ),
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      height: 52,
                      child: ElevatedButton(
                        onPressed: () {
                          final v = ctrl.text.trim();
                          Navigator.pop(ctx);
                          if (v.isNotEmpty) {
                            _submitCheckIn(v, source: 'qr');
                          }
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: gc.limeButton,
                          foregroundColor: const Color(0xFF111317),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(28),
                          ),
                          elevation: 0,
                        ),
                        child: const Text(
                          'Check In',
                          style: TextStyle(
                              fontSize: 15, fontWeight: FontWeight.w800),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    ).then((_) => ctrl.dispose());
  }

  Widget _glassInput({
    required _GlassColors gc,
    required TextEditingController controller,
    required String hint,
    required IconData icon,
    TextInputType? keyboardType,
    bool obscure = false,
    ValueChanged<String>? onSubmitted,
    ValueChanged<String>? onChanged,
  }) {
    return Container(
      height: 52,
      padding: const EdgeInsets.symmetric(horizontal: 16),
      decoration: BoxDecoration(
        color: gc.isDark
            ? const Color(0xFF15171C).withValues(alpha: 0.6)
            : Colors.white.withValues(alpha: 0.65),
        borderRadius: BorderRadius.circular(28),
        border: Border.all(color: gc.cardBorder),
      ),
      child: Row(
        children: [
          Icon(icon, color: gc.textSecondary, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: TextField(
              controller: controller,
              keyboardType: keyboardType,
              obscureText: obscure,
              onSubmitted: onSubmitted,
              onChanged: onChanged,
              style: TextStyle(
                color: gc.textPrimary,
                fontSize: 14.5,
                fontWeight: FontWeight.w600,
              ),
              decoration: InputDecoration(
                hintText: hint,
                hintStyle: TextStyle(color: gc.textSecondary, fontSize: 14),
                border: InputBorder.none,
                isDense: true,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _showCheckInModal(Map<String, dynamic> result) async {
    final member = _asMap(result['member']);
    final sub = result['subscription'] is Map<String, dynamic>
        ? result['subscription'] as Map<String, dynamic>
        : null;
    final duplicate = result['duplicate'] == true;
    final warning = result['warning'] as String?;
    final canSeeFinance = result['can_see_finance'] == true;
    final balance = (member['outstanding_balance'] as num?)?.toDouble() ?? 0;

    final isDanger =
        warning == 'subscription_expired' || warning == 'no_subscription';
    final isWarn = warning == 'subscription_expiring';

    final Color statusColor = duplicate
        ? const Color(0xFF3B82F6)
        : isDanger
            ? const Color(0xFFEF4444)
            : isWarn
                ? const Color(0xFFF59E0B)
                : const Color(0xFF76D912);
    final String statusBadge = duplicate
        ? 'ALREADY CHECKED IN'
        : warning == 'subscription_expired'
            ? 'SUBSCRIPTION EXPIRED'
            : warning == 'no_subscription'
                ? 'NO ACTIVE PLAN'
                : isWarn
                    ? 'EXPIRING SOON'
                    : 'CHECK-IN APPROVED';
    final IconData statusIcon = duplicate
        ? Icons.info_outline
        : isDanger
            ? Icons.priority_high_rounded
            : isWarn
                ? Icons.schedule_rounded
                : Icons.check_rounded;

    final isDark = Theme.of(context).brightness == Brightness.dark;
    final gc = _GlassColors(isDark);
    final daysLeft = (sub?['days_left'] as num?)?.toInt();
    final planName = sub?['plan']?.toString() ?? 'No Active Plan';
    final endsOn = sub?['ends_on'] as String?;
    final progress = _dateProgress(sub?['starts_on'] as String?, endsOn);

    await showGeneralDialog(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'CheckInModal',
      barrierColor: Colors.black.withValues(alpha: 0.38),
      transitionDuration: const Duration(milliseconds: 280),
      pageBuilder: (ctx, _, _) => Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 22),
          child: Material(
            color: Colors.transparent,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(30),
              child: BackdropFilter(
                filter: ImageFilter.blur(sigmaX: 26, sigmaY: 26),
                child: Container(
                  padding: const EdgeInsets.all(22),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: gc.cardGradient,
                    ),
                    borderRadius: BorderRadius.circular(30),
                    border: Border.all(color: gc.cardBorder, width: 1.5),
                  ),
                  child: SingleChildScrollView(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          width: 68,
                          height: 68,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: statusColor.withValues(alpha: 0.20),
                            border:
                                Border.all(color: statusColor, width: 2),
                          ),
                          child: Icon(statusIcon,
                              color: statusColor, size: 36),
                        ),
                        const SizedBox(height: 12),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 14, vertical: 5),
                          decoration: BoxDecoration(
                            color: statusColor.withValues(alpha: 0.18),
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text(
                            statusBadge,
                            style: TextStyle(
                              color: statusColor,
                              fontSize: 11.5,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 0.6,
                            ),
                          ),
                        ),
                        const SizedBox(height: 16),
                        Text(
                          member['name']?.toString() ?? 'Member',
                          style: TextStyle(
                            color: gc.textPrimary,
                            fontSize: 21,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          '${member['member_number'] ?? ''} · Aerobics & Fitness Center',
                          textAlign: TextAlign.center,
                          style:
                              TextStyle(color: gc.textSecondary, fontSize: 13),
                        ),
                        const SizedBox(height: 18),
                        Container(
                          padding: const EdgeInsets.all(15),
                          decoration: BoxDecoration(
                            color: gc.isDark
                                ? Colors.white.withValues(alpha: 0.05)
                                : Colors.white.withValues(alpha: 0.65),
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(color: gc.cardBorder),
                          ),
                          child: Column(
                            children: [
                              _modalRow(gc, 'Package', planName),
                              const Divider(height: 18),
                              _modalRow(
                                gc,
                                'Status',
                                isDanger
                                    ? 'Renewal Required'
                                    : duplicate
                                        ? 'Active Plan'
                                        : 'Active Plan',
                                valueColor: statusColor,
                              ),
                              const Divider(height: 18),
                              _modalRow(
                                gc,
                                'Remaining Days',
                                daysLeft == null
                                    ? '—'
                                    : daysLeft < 0
                                        ? 'Expired ${daysLeft.abs()}d ago'
                                        : daysLeft == 0
                                            ? 'Ends today'
                                            : '$daysLeft Days Left',
                              ),
                              const Divider(height: 18),
                              _modalRow(gc, 'Plan ends', _shortDate(endsOn)),
                              if (progress != null) ...[
                                const SizedBox(height: 10),
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(8),
                                  child: LinearProgressIndicator(
                                    value: progress,
                                    minHeight: 7,
                                    backgroundColor: gc.textSecondary
                                        .withValues(alpha: 0.18),
                                    valueColor:
                                        AlwaysStoppedAnimation(statusColor),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                        if (canSeeFinance && balance > 0) ...[
                          const SizedBox(height: 12),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 12, vertical: 10),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF59E0B)
                                  .withValues(alpha: 0.14),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: const Color(0xFFF59E0B)
                                    .withValues(alpha: 0.3),
                              ),
                            ),
                            child: Row(
                              mainAxisAlignment:
                                  MainAxisAlignment.spaceBetween,
                              children: [
                                const Text('Outstanding balance',
                                    style: TextStyle(
                                        fontWeight: FontWeight.w600)),
                                Text(
                                  _money(_currency, balance),
                                  style: const TextStyle(
                                      fontWeight: FontWeight.bold),
                                ),
                              ],
                            ),
                          ),
                        ],
                        const SizedBox(height: 20),
                        SizedBox(
                          width: double.infinity,
                          height: 52,
                          child: ElevatedButton(
                            onPressed: () => Navigator.pop(ctx),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: gc.limeButton,
                              foregroundColor: const Color(0xFF111317),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(28),
                              ),
                              elevation: 0,
                            ),
                            child: const Text(
                              'Confirm & Close',
                              style: TextStyle(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w800),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
      transitionBuilder: (ctx, anim, _, child) => Transform.scale(
        scale: Curves.easeOutBack.transform(anim.value),
        child: Opacity(opacity: anim.value, child: child),
      ),
    );
  }

  Widget _modalRow(_GlassColors gc, String label, String val,
      {Color? valueColor}) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: TextStyle(color: gc.textSecondary, fontSize: 13)),
        Text(
          val,
          style: TextStyle(
            color: valueColor ?? gc.textPrimary,
            fontSize: 13.5,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );
  }

  // ------------------------------------------------------------------
  // BUILD
  // ------------------------------------------------------------------
  @override
  Widget build(BuildContext context) {
    final isDark = MediaQuery.platformBrightnessOf(context) == Brightness.dark;
    final gc = _GlassColors(isDark);

    return RefreshIndicator(
      color: gc.limeButton,
      onRefresh: _refresh,
      child: FutureBuilder<Map<String, dynamic>>(
        future: _dashboardFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: const [
                SizedBox(height: 200),
                Center(child: CircularProgressIndicator()),
              ],
            );
          }
          if (snapshot.hasError) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.all(24),
              children: [
                const SizedBox(height: 80),
                Icon(Icons.cloud_off, size: 52, color: gc.textSecondary),
                const SizedBox(height: 12),
                Text(snapshot.error.toString(),
                    textAlign: TextAlign.center,
                    style: TextStyle(color: gc.textSecondary)),
                const SizedBox(height: 16),
                Center(
                  child: FilledButton.icon(
                    onPressed: _refresh,
                    icon: const Icon(Icons.refresh),
                    label: const Text('Retry'),
                  ),
                ),
              ],
            );
          }

          final data = snapshot.data ?? {};
          final gym = _asMap(data['gym']);
          final currency = gym['currency'] as String? ?? 'MWK';
          final gymName = gym['name']?.toString() ?? 'Aerobics & Fitness Center';
          final roleProfile =
              data['role_profile'] as String? ?? widget.session.roleProfile;
          final trainerScoped = data['trainer_scoped'] == true;
          final canCheckIn = data['can_check_in'] == true;
          final canSeeFinance = data['can_see_finance'] == true;
          final canViewOps = data['can_view_operations'] == true;
          final canViewSubs = data['can_view_subscriptions'] == true;
          final canViewProgress = data['can_view_progress'] == true;
          final stats = _asMap(data['stats']);
          final breakdown = _asMap(data['today_breakdown']);
          final attendanceSeries = _list(data['attendance_series'])
              .map((e) => SeriesPoint(
                    label: e['label']?.toString() ?? '',
                    value: (e['value'] as num?)?.toDouble() ?? 0,
                  ))
              .toList();
          final revenueSeries = _list(data['revenue_series'])
              .map((e) => RevenuePoint(
                    label: e['label']?.toString() ?? '',
                    billed: (e['billed'] as num?)?.toDouble() ?? 0,
                    collected: (e['collected'] as num?)?.toDouble() ?? 0,
                  ))
              .toList();
          final subscriptions = _list(data['subscriptions'])
              .map((e) => SliceItem(
                    name: e['name']?.toString() ?? '',
                    value: (e['value'] as num?)?.toDouble() ?? 0,
                  ))
              .toList();
          final planBreakdown = _list(data['plan_breakdown'])
              .map((e) => SliceItem(
                    name: e['name']?.toString() ?? '',
                    value: (e['value'] as num?)?.toDouble() ?? 0,
                  ))
              .toList();
          final members = _filterMembers(_list(data['recent_members']));
          final expiring = _list(data['expiring']);
          final overdueInvoices = _list(data['overdue_invoices']);
          final pendingReports = _list(data['pending_reports']);
          final activity = _list(data['activity']);

          final firstName = widget.session.name.split(' ').first;
          _heroSlides = _buildHeroSlides(
            stats: stats,
            currency: currency,
            canSeeFinance: canSeeFinance,
          );
          final notificationCount = expiring.length +
              overdueInvoices.length +
              pendingReports.length;

          return Stack(
            children: [
              // Ambient glow orbs
              Positioned(
                top: -60,
                left: -50,
                child: _ambientOrb(
                  260,
                  isDark
                      ? const Color(0xFF14532D).withValues(alpha: 0.30)
                      : const Color(0xFFD9F99D).withValues(alpha: 0.65),
                ),
              ),
              Positioned(
                top: 120,
                right: -70,
                child: _ambientOrb(
                  280,
                  isDark
                      ? const Color(0xFF115E59).withValues(alpha: 0.28)
                      : const Color(0xFFCCFBF1).withValues(alpha: 0.65),
                ),
              ),
              Positioned(
                bottom: 100,
                left: -40,
                child: _ambientOrb(
                  260,
                  isDark
                      ? const Color(0xFF84CC16).withValues(alpha: 0.14)
                      : const Color(0xFFECFCCB).withValues(alpha: 0.70),
                ),
              ),

              ListView(
                physics: const AlwaysScrollableScrollPhysics(
                    parent: BouncingScrollPhysics()),
                padding: const EdgeInsets.fromLTRB(20, 14, 20, 130),
                children: [
                  _buildGreetingHeader(gc, firstName, gymName,
                      notificationCount),
                  const SizedBox(height: 18),
                  if (canCheckIn) ...[
                    _buildCheckInBar(gc, isDark),
                    if (_checkInError != null || _lastCheckedIn != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 8, left: 6),
                        child: Text(
                          _checkInError ?? '✓ $_lastCheckedIn',
                          style: TextStyle(
                            color: _checkInError != null
                                ? const Color(0xFFEF4444)
                                : const Color(0xFF22C55E),
                            fontSize: 12.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    const SizedBox(height: 18),
                  ],
                  _buildQuickActionsRow(
                    gc: gc,
                    roleProfile: roleProfile,
                    trainerScoped: trainerScoped,
                    canSeeFinance: canSeeFinance,
                    currency: currency,
                    stats: stats,
                  ),
                  const SizedBox(height: 18),
                  if (_heroSlides.isNotEmpty)
                    _buildHeroCard(gc),
                  if (_heroSlides.isNotEmpty) const SizedBox(height: 18),
                  if (canViewOps && _todayTotal(breakdown) > 0) ...[
                    _buildBreakdownCard(gc, breakdown),
                    const SizedBox(height: 18),
                  ],
                  if (canViewOps) ...[
                    _buildAttendanceCard(gc, attendanceSeries),
                    const SizedBox(height: 18),
                  ],
                  if (canViewSubs) ...[
                    _buildSubscriptionsCard(gc, subscriptions, planBreakdown),
                    const SizedBox(height: 18),
                  ],
                  if (canSeeFinance && revenueSeries.length > 1) ...[
                    _buildRevenueCard(gc, revenueSeries, currency),
                    const SizedBox(height: 18),
                  ],
                  _buildMembersCard(gc, isDark, members, trainerScoped),
                  const SizedBox(height: 18),
                  if (canViewOps && expiring.isNotEmpty)
                    _buildListCard(
                      gc: gc,
                      title: 'Expiring soon (14d)',
                      trailing: _countBadge(gc, '${expiring.length}'),
                      children: expiring.map((m) => _expiringRow(gc, m)).toList(),
                    ),
                  if (canViewOps && expiring.isNotEmpty)
                    const SizedBox(height: 18),
                  if (canSeeFinance && overdueInvoices.isNotEmpty)
                    _buildListCard(
                      gc: gc,
                      title: 'Open & overdue invoices',
                      children: overdueInvoices
                          .map((inv) => _invoiceRow(gc, inv, currency))
                          .toList(),
                    ),
                  if (canSeeFinance && overdueInvoices.isNotEmpty)
                    const SizedBox(height: 18),
                  if (canViewProgress && pendingReports.isNotEmpty)
                    _buildListCard(
                      gc: gc,
                      title: 'Reports awaiting review',
                      children: pendingReports
                          .map((r) => _reportRow(gc, r))
                          .toList(),
                    ),
                  if (canViewProgress && pendingReports.isNotEmpty)
                    const SizedBox(height: 18),
                  _buildActivityCard(gc, activity),
                ],
              ),
            ],
          );
        },
      ),
    );
  }

  // ---------------------------------------------------------------
  // HEADER
  // ---------------------------------------------------------------
  Widget _buildGreetingHeader(
      _GlassColors gc, String firstName, String gymName, int notifications) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${_greeting()},',
                style: TextStyle(
                  color: gc.greetingTitle,
                  fontSize: 30,
                  fontWeight: FontWeight.w800,
                  height: 1.12,
                  letterSpacing: -0.7,
                ),
              ),
              Text(
                firstName,
                style: TextStyle(
                  color: gc.accentLime,
                  fontSize: 30,
                  fontWeight: FontWeight.w800,
                  height: 1.15,
                  letterSpacing: -0.7,
                ),
              ),
              const SizedBox(height: 5),
              Text(
                gymName,
                style: TextStyle(
                  color: gc.textSecondary,
                  fontSize: 14.5,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
        GestureDetector(
          onTap: () {
            final open = widget.onOpenProfile;
            if (open != null) {
              open();
            } else {
              _openAccountSheet();
            }
          },
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              Container(
                width: 58,
                height: 58,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: LinearGradient(
                    colors: gc.isDark
                        ? [const Color(0xFF2D3748), const Color(0xFF1A202C)]
                        : [Colors.white, const Color(0xFFE2E8F0)],
                  ),
                  border: Border.all(color: gc.cardBorder, width: 2),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.10),
                      blurRadius: 14,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: _headerAvatar(gc),
              ),
              if (notifications > 0)
                Positioned(
                  top: -2,
                  right: -2,
                  child: Container(
                    width: 22,
                    height: 22,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: const Color(0xFFFF3B30),
                      shape: BoxShape.circle,
                      border: Border.all(
                        color:
                            gc.isDark ? const Color(0xFF0A0D10) : Colors.white,
                        width: 2,
                      ),
                    ),
                    child: Text(
                      notifications > 9 ? '9+' : '$notifications',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _headerAvatar(_GlassColors gc) {
    final isDark = gc.isDark;
    final raw = widget.session.avatarUrl;
    final url = raw == null ? null : widget.apiClient.resolveUrl(raw);
    if (url == null) {
      return Icon(
        Icons.person_rounded,
        size: 34,
        color: isDark ? Colors.white70 : const Color(0xFF4A5568),
      );
    }
    return ClipOval(
      child: Image.network(
        url,
        fit: BoxFit.cover,
        width: 54,
        height: 54,
        errorBuilder: (_, _, _) => Icon(
          Icons.person_rounded,
          size: 34,
          color: isDark ? Colors.white70 : const Color(0xFF4A5568),
        ),
      ),
    );
  }

  void _openAccountSheet() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final gc = _GlassColors(isDark);
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) => ClipRRect(
        borderRadius: const BorderRadius.vertical(top: Radius.circular(32)),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 24, sigmaY: 24),
          child: Container(
            padding: const EdgeInsets.fromLTRB(24, 12, 24, 28),
            decoration: BoxDecoration(
              gradient: LinearGradient(colors: gc.cardGradient),
              borderRadius:
                  const BorderRadius.vertical(top: Radius.circular(32)),
              border: Border.all(color: gc.cardBorder),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 46,
                  height: 5,
                  decoration: BoxDecoration(
                    color: gc.limeButton,
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
                const SizedBox(height: 20),
                CircleAvatar(
                  radius: 30,
                  backgroundColor: gc.accentLime.withValues(alpha: 0.2),
                  child: Icon(Icons.person_rounded,
                      size: 32, color: gc.accentLime),
                ),
                const SizedBox(height: 12),
                Text(
                  widget.session.name,
                  style: TextStyle(
                    color: gc.textPrimary,
                    fontSize: 19,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                Text(
                  '${widget.session.email} · ${_roleLabel(widget.session.roleProfile)}',
                  style: TextStyle(color: gc.textSecondary, fontSize: 13),
                ),
                const SizedBox(height: 18),
                SizedBox(
                  width: double.infinity,
                  height: 52,
                  child: ElevatedButton.icon(
                    onPressed: () {
                      Navigator.pop(ctx);
                      widget.onLogout?.call();
                    },
                    icon: const Icon(Icons.logout_rounded),
                    label: const Text('Log out',
                        style:
                            TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFEF4444),
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(28),
                      ),
                      elevation: 0,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  // ---------------------------------------------------------------
  // CHECK-IN SEARCH BAR
  // ---------------------------------------------------------------
  Widget _buildCheckInBar(_GlassColors gc, bool isDark) {
    return Row(
      children: [
        Expanded(
          child: _GlassCard(
            gc: gc,
            borderRadius: 30,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            height: 54,
            child: Row(
              children: [
                Icon(Icons.search_rounded, color: gc.textSecondary, size: 22),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: _searchCtrl,
                    onSubmitted: (_) =>
                        _submitCheckIn(_searchCtrl.text, source: 'manual'),
                    style: TextStyle(
                      color: gc.textPrimary,
                      fontSize: 14.5,
                      fontWeight: FontWeight.w600,
                    ),
                    decoration: glassInputCollapseDecoration(
                      hintText: 'Member ID, name or barcode...',
                      hintStyle: TextStyle(
                        color: gc.textSecondary,
                        fontSize: 14,
                        fontWeight: FontWeight.w400,
                      ),
                    ),
                  ),
                ),
                GestureDetector(
                  onTap: _checkingIn
                      ? null
                      : () => _openQrScannerSheet(gc),
                  child: Padding(
                    padding: const EdgeInsets.all(4.0),
                    child: Icon(
                      Icons.qr_code_scanner_rounded,
                      color: gc.textSecondary,
                      size: 21,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(width: 12),
        GestureDetector(
          onTap: _checkingIn
              ? null
              : () => _submitCheckIn(_searchCtrl.text, source: 'manual'),
          child: Container(
            width: 54,
            height: 54,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: gc.limeButton,
              boxShadow: [
                BoxShadow(
                  color: gc.limeButton.withValues(alpha: 0.38),
                  blurRadius: 16,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: _checkingIn
                ? const Padding(
                    padding: EdgeInsets.all(15),
                    child: CircularProgressIndicator(
                      strokeWidth: 2.5,
                      color: Color(0xFF111317),
                    ),
                  )
                : const Icon(
                    Icons.how_to_reg_rounded,
                    color: Color(0xFF111317),
                    size: 25,
                  ),
          ),
        ),
      ],
    );
  }

  // ---------------------------------------------------------------
  // QUICK ACTION / KPI TILES (horizontal scroll)
  // ---------------------------------------------------------------
  Widget _buildQuickActionsRow({
    required _GlassColors gc,
    required String roleProfile,
    required bool trainerScoped,
    required bool canSeeFinance,
    required String currency,
    required Map<String, dynamic> stats,
  }) {
    final tiles = <Map<String, String>>[];

    tiles.add({
      'icon': 'groups',
      'val': '${stats['registered'] ?? 0}',
      'label': trainerScoped ? 'My clients' : 'Members',
      'hint': '${stats['active'] ?? 0} active · ${stats['trial'] ?? 0} trial',
      'dest': 'members',
    });
    tiles.add({
      'icon': 'verified',
      'val': '${stats['attendance_today'] ?? 0}',
      'label': 'Attended',
      'hint': 'Today (${stats['checked_out_today'] ?? 0} marks)',
      'dest': 'attendance',
    });
    if (roleProfile == 'trainer') {
      tiles.add({
        'icon': 'assignment',
        'val': '${stats['draft_reports'] ?? 0}',
        'label': 'Draft reports',
        'hint': 'Awaiting review',
      });
    } else {
      tiles.add({
        'icon': 'person_add',
        'val': '${stats['new'] ?? 0}',
        'label': 'New members',
        'hint': 'This month',
      });
    }
    tiles.add({
      'icon': 'warning',
      'val': roleProfile == 'trainer'
          ? '${stats['expiring_14d'] ?? 0}'
          : '${stats['expired'] ?? 0}',
      'label': roleProfile == 'trainer' ? 'Expiring soon' : 'Expired',
      'hint': roleProfile == 'trainer'
          ? 'Next 14 days'
          : '${stats['expiring_14d'] ?? 0} expiring in 14d',
    });
    if (roleProfile == 'cashier') {
      tiles.addAll([
        {
          'icon': 'payments',
          'val': _money(currency, (stats['collected'] as num?)?.toDouble() ?? 0),
          'label': 'Collected',
          'hint': '${stats['collection_rate'] ?? 0}% of billed',
        },
        {
          'icon': 'trending',
          'val': _money(currency, (stats['billed'] as num?)?.toDouble() ?? 0),
          'label': 'Billed',
          'hint': 'This month',
        },
        {
          'icon': 'wallet',
          'val': _money(currency, (stats['outstanding'] as num?)?.toDouble() ?? 0),
          'label': 'Outstanding',
          'hint': 'Open balances',
        },
        {
          'icon': 'schedule',
          'val': '${stats['overdue'] ?? 0}',
          'label': 'Overdue',
          'hint': 'Invoices',
        },
      ]);
    } else if (canSeeFinance) {
      tiles.addAll([
        {
          'icon': 'trending',
          'val': _money(currency, (stats['billed'] as num?)?.toDouble() ?? 0),
          'label': 'Billed',
          'hint': 'This month',
        },
        {
          'icon': 'payments',
          'val': _money(currency, (stats['collected'] as num?)?.toDouble() ?? 0),
          'label': 'Collected',
          'hint': '${stats['collection_rate'] ?? 0}% rate',
        },
        {
          'icon': 'wallet',
          'val': _money(currency, (stats['outstanding'] as num?)?.toDouble() ?? 0),
          'label': 'Outstanding',
          'hint': 'Open invoices',
        },
        {
          'icon': 'schedule',
          'val': '${stats['overdue'] ?? 0}',
          'label': 'Overdue',
          'hint': 'Needs follow-up',
        },
      ]);
    }

    IconData iconFor(String key) => switch (key) {
          'groups' => Icons.groups_rounded,
          'verified' => Icons.verified_rounded,
          'person_add' => Icons.person_add_alt_1_rounded,
          'assignment' => Icons.assignment_outlined,
          'warning' => Icons.warning_amber_rounded,
          'payments' => Icons.payments_outlined,
          'trending' => Icons.trending_up_rounded,
          'wallet' => Icons.account_balance_wallet_outlined,
          'schedule' => Icons.schedule_rounded,
          _ => Icons.circle_outlined,
        };

    return SizedBox(
      height: 98,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        physics: const BouncingScrollPhysics(),
        itemCount: tiles.length,
        separatorBuilder: (_, _) => const SizedBox(width: 10),
        itemBuilder: (context, i) {
          final t = tiles[i];
          final dest = t['dest'];
          return GestureDetector(
            onTap: dest != null ? () => widget.onNavigate?.call(dest) : null,
            child: _GlassCard(
              gc: gc,
              width: 84,
              borderRadius: 22,
              padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Icon(iconFor(t['icon']!), color: gc.tileIconColor, size: 23),
                  Text(
                    t['val']!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: gc.textPrimary,
                      fontSize: 14.5,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  Tooltip(
                    message: t['hint']!,
                    child: Text(
                      t['label']!,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: gc.textSecondary,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  // ---------------------------------------------------------------
  // HERO STATS (auto-rotating donut slides)
  // ---------------------------------------------------------------
  List<_HeroSlide> _buildHeroSlides({
    required Map<String, dynamic> stats,
    required String currency,
    required bool canSeeFinance,
  }) {
    final registered = (stats['registered'] as num?)?.toDouble() ?? 0;
    final active = (stats['active'] as num?)?.toDouble() ?? 0;
    final attended = (stats['attendance_today'] as num?)?.toDouble() ?? 0;
    final attendedTotal = attended +
        ((stats['checked_out_today'] as num?)?.toDouble() ?? 0);
    final rate = (stats['collection_rate'] as num?)?.toDouble() ?? 0;
    final billed = (stats['billed'] as num?)?.toDouble() ?? 0;
    final collected = (stats['collected'] as num?)?.toDouble() ?? 0;

    double pct(double part, double whole) =>
        whole <= 0 ? 0 : (part / whole).clamp(0.0, 1.0);

    final slides = <_HeroSlide>[
      _HeroSlide(
        title: 'Attended vs Subscribed',
        progress: pct(attendedTotal, active),
        percentText: '${(pct(attendedTotal, active) * 100).round()}%',
        summary:
            '${attendedTotal.round()} Attended · ${active.round()} Subscribed',
        illustrationType: 'dumbbell',
      ),
      _HeroSlide(
        title: 'Subscribed vs Members',
        progress: pct(active, registered),
        percentText: '${(pct(active, registered) * 100).round()}%',
        summary: '${active.round()} Subscribed · ${registered.round()} Members',
        illustrationType: 'kettlebell',
      ),
    ];

    if (canSeeFinance) {
      slides.add(_HeroSlide(
        title: 'Collection Rate',
        progress: (rate / 100).clamp(0.0, 1.0),
        percentText: '${rate.round()}%',
        summary:
            '${_money(currency, collected)} Collected · ${_money(currency, billed)} Billed',
        illustrationType: 'plate',
      ));
    } else {
      final expiring = (stats['expiring_14d'] as num?)?.toDouble() ?? 0;
      slides.add(_HeroSlide(
        title: 'Expiring Soon',
        progress: pct(expiring, registered),
        percentText: '${expiring.round()}',
        summary: '$expiring expiring in 14d · ${registered.round()} members',
        illustrationType: 'plate',
      ));
    }
    return slides;
  }

  Widget _buildHeroCard(_GlassColors gc) {
    final slides = _heroSlides;
    return _GlassCard(
      gc: gc,
      height: 196,
      borderRadius: 26,
      padding: const EdgeInsets.fromLTRB(18, 16, 14, 14),
      child: Column(
        children: [
          Expanded(
            child: PageView.builder(
              controller: _heroPageCtrl,
              itemCount: slides.length,
              onPageChanged: (idx) => setState(() => _heroIndex = idx),
              itemBuilder: (context, index) {
                final slide = slides[index];
                return Row(
                  children: [
                    Expanded(
                      flex: 6,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            slide.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: gc.textPrimary,
                              fontSize: 16.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          SizedBox(
                            width: 86,
                            height: 86,
                            child: CustomPaint(
                              painter: _DonutRingPainter(
                                progress: slide.progress,
                                activeColor: gc.limeButton,
                                trackColor:
                                    gc.textSecondary.withValues(alpha: 0.16),
                              ),
                              child: Center(
                                child: Text(
                                  slide.percentText,
                                  style: TextStyle(
                                    color: gc.textPrimary,
                                    fontSize: 18,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                            ),
                          ),
                          Text(
                            slide.summary,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: gc.textSecondary,
                              fontSize: 12.5,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Expanded(
                      flex: 5,
                      child: Center(
                        child: SizedBox(
                          width: 125,
                          height: 125,
                          child: CustomPaint(
                            painter: _MetallicGymWeightPainter(
                              type: slide.illustrationType,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
          const SizedBox(height: 6),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(slides.length, (i) {
              final active = i == _heroIndex;
              return AnimatedContainer(
                duration: const Duration(milliseconds: 260),
                margin: const EdgeInsets.symmetric(horizontal: 3.5),
                height: 6,
                width: active ? 20 : 6,
                decoration: BoxDecoration(
                  color: active
                      ? gc.limeButton
                      : gc.textSecondary.withValues(alpha: 0.30),
                  borderRadius: BorderRadius.circular(10),
                ),
              );
            }),
          ),
        ],
      ),
    );
  }

  // ---------------------------------------------------------------
  // TODAY BREAKDOWN
  // ---------------------------------------------------------------
  int _todayTotal(Map<String, dynamic> b) =>
      ((b['present'] as num?)?.toInt() ?? 0) +
      ((b['late'] as num?)?.toInt() ?? 0) +
      ((b['absent'] as num?)?.toInt() ?? 0) +
      ((b['excused'] as num?)?.toInt() ?? 0);

  Widget _buildBreakdownCard(_GlassColors gc, Map<String, dynamic> b) {
    final chips = [
      ('Present', b['present'] ?? 0, const Color(0xFF22C55E)),
      ('Late', b['late'] ?? 0, const Color(0xFFF59E0B)),
      ('Absent', b['absent'] ?? 0, const Color(0xFFEF4444)),
      ('Excused', b['excused'] ?? 0, const Color(0xFF3B82F6)),
    ];
    return _GlassCard(
      gc: gc,
      borderRadius: 26,
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            "Today's attendance",
            style: TextStyle(
              color: gc.textPrimary,
              fontSize: 16.5,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: chips
                .map((c) => Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 14, vertical: 9),
                      decoration: BoxDecoration(
                        color: c.$3.withValues(alpha: 0.16),
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(
                            color: c.$3.withValues(alpha: 0.35), width: 1),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            '${c.$2}',
                            style: TextStyle(
                              color: c.$3,
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(width: 7),
                          Text(
                            c.$1,
                            style: TextStyle(
                              color: gc.textSecondary,
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ))
                .toList(),
          ),
        ],
      ),
    );
  }

  // ---------------------------------------------------------------
  // ATTENDANCE TRENDS (kept: range toggle + chart, glass styled)
  // ---------------------------------------------------------------
  Widget _buildAttendanceCard(
      _GlassColors gc, List<SeriesPoint> series) {
    return _GlassCard(
      gc: gc,
      borderRadius: 26,
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Attendance trends',
                style: TextStyle(
                  color: gc.textPrimary,
                  fontSize: 16.5,
                  fontWeight: FontWeight.w800,
                ),
              ),
              if (widget.onOpenAttendance != null)
                GestureDetector(
                  onTap: widget.onOpenAttendance,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 12, vertical: 5),
                    decoration: BoxDecoration(
                      color: gc.limeButton.withValues(alpha: 0.2),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Text(
                      'Roster',
                      style: TextStyle(
                        color: gc.accentLime,
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 12),
          Align(alignment: Alignment.centerLeft, child: _rangePills(gc)),
          const SizedBox(height: 16),
          _buildAttendanceBars(gc, series),
        ],
      ),
    );
  }

  /// Design-faithful capsule track bars driven by the real attendance series.
  Widget _buildAttendanceBars(_GlassColors gc, List<SeriesPoint> series) {
    final points = series.length > 7 ? series.sublist(series.length - 7) : series;
    if (points.isEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 30),
        child: Center(
          child: Text('No attendance data yet.',
              style: TextStyle(color: gc.textSecondary, fontSize: 13)),
        ),
      );
    }
    final maxV = points.fold<double>(
        0, (m, p) => p.value > m ? p.value : m);
    final topIndexes = points
        .asMap()
        .entries
        .where((e) => e.value.value == maxV && maxV > 0)
        .map((e) => e.key)
        .toSet();

    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceAround,
      children: points.map((p) {
        final frac = maxV <= 0 ? 0.0 : (p.value / maxV).clamp(0.08, 1.0);
        final isTop = topIndexes.contains(points.indexOf(p));
        return Column(
          children: [
            Container(
              width: 16,
              height: 78,
              alignment: Alignment.bottomCenter,
              padding: const EdgeInsets.all(2.5),
              decoration: BoxDecoration(
                color: gc.textSecondary.withValues(alpha: 0.13),
                borderRadius: BorderRadius.circular(12),
              ),
              child: FractionallySizedBox(
                heightFactor: frac,
                child: Container(
                  decoration: BoxDecoration(
                    color: isTop
                        ? gc.limeButton
                        : (gc.isDark
                            ? const Color(0xFF94A3B8)
                            : const Color(0xFF8E889C)),
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              p.label,
              style: TextStyle(
                color: gc.textSecondary,
                fontSize: 11,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        );
      }).toList(),
    );
  }

  Widget _rangePills(_GlassColors gc) {
    const ranges = [('day', 'Days'), ('week', 'Weeks'), ('month', 'Months')];
    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: gc.isDark
            ? Colors.white.withValues(alpha: 0.06)
            : Colors.white.withValues(alpha: 0.5),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: gc.cardBorder),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: ranges.map((r) {
          final selected = _range == r.$1;
          return GestureDetector(
            onTap: () => _setRange(r.$1),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: selected
                    ? gc.limeButton
                    : Colors.transparent,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                r.$2,
                style: TextStyle(
                  color: selected
                      ? const Color(0xFF111317)
                      : gc.textSecondary,
                  fontSize: 11.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  // ---------------------------------------------------------------
  // SUBSCRIPTIONS (kept: status/plan toggle + charts, glass styled)
  // ---------------------------------------------------------------
  Widget _buildSubscriptionsCard(
    _GlassColors gc,
    List<SliceItem> subscriptions,
    List<SliceItem> planBreakdown,
  ) {
    return _GlassCard(
      gc: gc,
      borderRadius: 26,
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Subscriptions',
            style: TextStyle(
              color: gc.textPrimary,
              fontSize: 16.5,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 12),
          Align(alignment: Alignment.centerLeft, child: _subTabPills(gc)),
          const SizedBox(height: 14),
          _subTab == 'status'
              ? SubscriptionDonutChart(items: subscriptions)
              : PlanBarChart(items: planBreakdown, color: gc.limeButton),
        ],
      ),
    );
  }

  Widget _subTabPills(_GlassColors gc) {
    const tabs = [('status', 'Status'), ('plan', 'Plans')];
    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: gc.isDark
            ? Colors.white.withValues(alpha: 0.06)
            : Colors.white.withValues(alpha: 0.5),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: gc.cardBorder),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: tabs.map((t) {
          final selected = _subTab == t.$1;
          return GestureDetector(
            onTap: () => setState(() => _subTab = t.$1),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: selected ? gc.limeButton : Colors.transparent,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                t.$2,
                style: TextStyle(
                  color: selected
                      ? const Color(0xFF111317)
                      : gc.textSecondary,
                  fontSize: 11.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  // ---------------------------------------------------------------
  // REVENUE (kept chart, glass styled)
  // ---------------------------------------------------------------
  Widget _buildRevenueCard(
      _GlassColors gc, List<RevenuePoint> series, String currency) {
    final points = series.length > 7 ? series.sublist(series.length - 7) : series;
    var maxV = 0.0;
    for (final p in points) {
      if (p.billed > maxV) maxV = p.billed;
      if (p.collected > maxV) maxV = p.collected;
    }

    return _GlassCard(
      gc: gc,
      borderRadius: 26,
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Revenue vs Collections',
                style: TextStyle(
                  color: gc.textPrimary,
                  fontSize: 16.5,
                  fontWeight: FontWeight.w800,
                ),
              ),
              Row(
                children: [
                  _legendDot(gc.limeButton, 'Billed', gc),
                  const SizedBox(width: 10),
                  _legendDot(gc.tealBar, 'Collected', gc),
                ],
              ),
            ],
          ),
          const SizedBox(height: 18),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            crossAxisAlignment: CrossAxisAlignment.end,
            children: points.map((p) {
              final billedFrac = maxV <= 0 ? 0.0 : (p.billed / maxV).clamp(0.0, 1.0);
              final collFrac =
                  maxV <= 0 ? 0.0 : (p.collected / maxV).clamp(0.0, 1.0);
              return Column(
                children: [
                  SizedBox(
                    height: 84,
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Container(
                          width: 11,
                          height: 84 * billedFrac,
                          decoration: BoxDecoration(
                            color: gc.limeButton,
                            borderRadius: BorderRadius.circular(5),
                          ),
                        ),
                        const SizedBox(width: 4),
                        Container(
                          width: 11,
                          height: 84 * collFrac,
                          decoration: BoxDecoration(
                            color: gc.tealBar,
                            borderRadius: BorderRadius.circular(5),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    p.label,
                    style: TextStyle(
                      color: gc.textSecondary,
                      fontSize: 11,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  Widget _legendDot(Color c, String label, _GlassColors gc) {
    return Row(
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(color: c, shape: BoxShape.circle),
        ),
        const SizedBox(width: 4),
        Text(label, style: TextStyle(color: gc.textSecondary, fontSize: 11)),
      ],
    );
  }

  // ---------------------------------------------------------------
  // MEMBERS (kept: filters + search + rows, glass styled)
  // ---------------------------------------------------------------
  Widget _buildMembersCard(
    _GlassColors gc,
    bool isDark,
    List<Map<String, dynamic>> members,
    bool trainerScoped,
  ) {
    final filters = ['all', 'active', 'trial', 'expired'];
    return _GlassCard(
      gc: gc,
      borderRadius: 26,
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                trainerScoped ? 'Your assigned clients' : 'Members',
                style: TextStyle(
                  color: gc.textPrimary,
                  fontSize: 16.5,
                  fontWeight: FontWeight.w800,
                ),
              ),
              _countBadge(gc, '${members.length}'),
            ],
          ),
          const SizedBox(height: 12),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: filters.map((f) {
                final selected = _memberFilter == f;
                return GestureDetector(
                  onTap: () => setState(() => _memberFilter = f),
                  child: Container(
                    margin: const EdgeInsets.only(right: 6),
                    padding: const EdgeInsets.symmetric(
                        horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: selected
                          ? gc.limeButton
                          : gc.textSecondary.withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Text(
                      f[0].toUpperCase() + f.substring(1),
                      style: TextStyle(
                        color: selected
                            ? const Color(0xFF111317)
                            : gc.textSecondary,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 10),
          _glassInput(
            gc: gc,
            controller: _memberSearchController,
            hint: 'Filter members by name, ID, or phone…',
            icon: Icons.search_rounded,
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: 6),
          if (members.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 20),
              child: Center(
                child: Text('No members match your filter.',
                    style: TextStyle(color: gc.textSecondary)),
              ),
            )
          else
            ...members.take(8).map((m) => _memberRow(gc, m, isDark)),
        ],
      ),
    );
  }

  Widget _countBadge(_GlassColors gc, String text) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: gc.limeButton.withValues(alpha: 0.2),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        text,
        style: TextStyle(
          color: gc.accentLime,
          fontSize: 11.5,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  Widget _memberRow(_GlassColors gc, Map<String, dynamic> m, bool isDark) {
    final status = m['status']?.toString() ?? 'active';
    final name = m['name']?.toString() ?? 'Member';
    final memberNumber = m['member_number']?.toString() ?? '';
    final (dotColor, label) = switch (status) {
      'active' => (const Color(0xFF22C55E), 'Active'),
      'trial' => (const Color(0xFF3B82F6), 'Trial'),
      'expired' => (const Color(0xFFEF4444), 'Expired'),
      _ => (gc.textSecondary, status),
    };

    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: memberNumber.isEmpty
          ? null
          : () => _submitCheckIn(memberNumber, source: 'manual'),
      child: Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Container(
            width: 38,
            height: 38,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: gc.textSecondary.withValues(alpha: 0.16),
              border: Border.all(color: gc.cardBorder),
            ),
            child: Text(
              name.isNotEmpty ? name[0].toUpperCase() : '?',
              style: TextStyle(
                color: gc.textPrimary,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: gc.textPrimary,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  '${m['member_number'] ?? ''} · ${m['plan'] ?? 'No plan'}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(color: gc.textSecondary, fontSize: 12),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: dotColor.withValues(alpha: 0.16),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              label,
              style: TextStyle(
                color: dotColor,
                fontSize: 11,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
      ),
    );
  }

  // ---------------------------------------------------------------
  // GENERIC LIST CARD + ROWS
  // ---------------------------------------------------------------
  Widget _buildListCard({
    required _GlassColors gc,
    required String title,
    required List<Widget> children,
    Widget? trailing,
  }) {
    return _GlassCard(
      gc: gc,
      borderRadius: 26,
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                title,
                style: TextStyle(
                  color: gc.textPrimary,
                  fontSize: 16.5,
                  fontWeight: FontWeight.w800,
                ),
              ),
              ?trailing,
            ],
          ),
          const SizedBox(height: 6),
          ...children,
        ],
      ),
    );
  }

  Widget _expiringRow(_GlassColors gc, Map<String, dynamic> m) {
    return _glassListRow(
      gc: gc,
      icon: Icons.event_busy_rounded,
      iconColor: const Color(0xFFF59E0B),
      title: m['name']?.toString() ?? 'Member',
      subtitle:
          '${m['plan'] ?? 'No plan'} · ends ${_shortDate(m['ends_on'])}',
      trailing: Text(
        (m['days_left'] as num?) == 0
            ? 'Today'
            : '${m['days_left']}d',
        style: const TextStyle(
          fontWeight: FontWeight.bold,
          color: Color(0xFFF59E0B),
        ),
      ),
    );
  }

  Widget _invoiceRow(_GlassColors gc, Map<String, dynamic> inv, String currency) {
    return _glassListRow(
      gc: gc,
      icon: Icons.receipt_long_rounded,
      iconColor: const Color(0xFFEF4444),
      title: inv['member_name']?.toString() ?? 'Member',
      subtitle:
          '${inv['invoice_number'] ?? ''} · due ${_shortDate(inv['due_on'])}',
      trailing: Text(
        _money(currency, (inv['balance'] as num?)?.toDouble() ?? 0),
        style: const TextStyle(
          fontWeight: FontWeight.bold,
          color: Color(0xFFEF4444),
        ),
      ),
    );
  }

  Widget _reportRow(_GlassColors gc, Map<String, dynamic> r) {
    return _glassListRow(
      gc: gc,
      icon: Icons.assignment_outlined,
      iconColor: gc.accentLime,
      title: r['member_name']?.toString() ?? 'Member',
      subtitle:
          '${r['period_type'] ?? ''} · ending ${_shortDate(r['period_end'])}',
      trailing: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: gc.textSecondary.withValues(alpha: 0.14),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Text(
          'Draft',
          style: TextStyle(color: gc.textSecondary, fontSize: 11),
        ),
      ),
    );
  }

  Widget _glassListRow({
    required _GlassColors gc,
    required IconData icon,
    required Color iconColor,
    required String title,
    required String subtitle,
    Widget? trailing,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: iconColor.withValues(alpha: 0.16),
            ),
            child: Icon(icon, size: 18, color: iconColor),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: gc.textPrimary,
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                Text(
                  subtitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(color: gc.textSecondary, fontSize: 12),
                ),
              ],
            ),
          ),
          ?trailing,
        ],
      ),
    );
  }

  // ---------------------------------------------------------------
  // RECENT ACTIVITY
  // ---------------------------------------------------------------
  Widget _buildActivityCard(_GlassColors gc, List<Map<String, dynamic>> activity) {
    return _GlassCard(
      gc: gc,
      borderRadius: 26,
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.bolt_rounded, size: 18, color: gc.accentLime),
              const SizedBox(width: 8),
              Text(
                'Recent activity',
                style: TextStyle(
                  color: gc.textPrimary,
                  fontSize: 16.5,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          if (activity.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: Center(
                child: Text('No activity recorded yet.',
                    style: TextStyle(color: gc.textSecondary)),
              ),
            )
          else
            ...activity.map((item) => _activityRow(gc, item)),
        ],
      ),
    );
  }

  Widget _activityRow(_GlassColors gc, Map<String, dynamic> item) {
    final key = item['action_key']?.toString() ?? '';
    final (icon, color) = key.startsWith('attendance')
        ? (Icons.how_to_reg, const Color(0xFF22C55E))
        : key.startsWith('payment')
            ? (Icons.payments, const Color(0xFF14B8A6))
            : key.startsWith('invoice')
                ? (Icons.receipt_long, const Color(0xFFF59E0B))
                : key.startsWith('progress')
                    ? (Icons.trending_up, const Color(0xFFA78BFA))
                    : (Icons.circle_notifications_outlined, gc.accentLime);

    final target = item['target']?.toString();
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: color.withValues(alpha: 0.16),
            ),
            child: Icon(icon, size: 17, color: color),
          ),
          const SizedBox(width: 11),
          Expanded(
            child: Text(
              '${item['user'] ?? 'System'} ${(item['action'] ?? '').toString().toLowerCase()}${target != null ? ' · $target' : ''}',
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: gc.textPrimary,
                fontSize: 13.5,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          if (item['at'] != null)
            Text(
              '${item['at']}',
              style: TextStyle(color: gc.textSecondary, fontSize: 11.5),
            ),
        ],
      ),
    );
  }

  // ---------------------------------------------------------------
  // HELPERS
  // ---------------------------------------------------------------
  Widget _ambientOrb(double size, Color color) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: RadialGradient(
          colors: [color, color.withValues(alpha: 0.0)],
        ),
      ),
    );
  }

  List<Map<String, dynamic>> _filterMembers(List<Map<String, dynamic>> items) {
    final q = _memberSearchController.text.trim().toLowerCase();
    return items.where((m) {
      if (_memberFilter != 'all' && m['status'] != _memberFilter) return false;
      if (q.isEmpty) return true;
      return (m['name']?.toString().toLowerCase().contains(q) ?? false) ||
          (m['member_number']?.toString().toLowerCase().contains(q) ?? false) ||
          (m['phone']?.toString().toLowerCase().contains(q) ?? false);
    }).toList();
  }

  String _greeting() {
    final h = DateTime.now().hour;
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }

  String _roleLabel(String profile) => switch (profile) {
        'owner' => 'Owner',
        'manager' => 'Manager',
        'reception' => 'Front desk',
        'trainer' => 'Trainer',
        'cashier' => 'Accounts',
        _ => 'Auditor',
      };

  Map<String, dynamic> _asMap(dynamic value) =>
      value is Map<String, dynamic> ? value : <String, dynamic>{};

  List<Map<String, dynamic>> _list(dynamic value) =>
      value is List ? value.whereType<Map<String, dynamic>>().toList() : const [];
}

// ---------------------------------------------------------------------------
// GLASS DESIGN SYSTEM
// ---------------------------------------------------------------------------
class _GlassColors {
  final bool isDark;
  const _GlassColors(this.isDark);

  Color get pageBg => isDark ? const Color(0xFF0A0D10) : const Color(0xFFF3F6F4);
  Color get greetingTitle =>
      isDark ? Colors.white : const Color(0xFF2D254C);
  Color get accentLime => isDark ? const Color(0xFFD7FA1E) : const Color(0xFF7CB811);
  Color get limeButton => isDark ? const Color(0xFFD7FA1E) : const Color(0xFFB5EE1A);
  Color get textPrimary => isDark ? Colors.white : const Color(0xFF171A1F);
  Color get textSecondary => isDark ? const Color(0xFF9AA3AE) : const Color(0xFF636B75);
  Color get tileIconColor =>
      isDark ? const Color(0xFFD7FA1E) : const Color(0xFF534279);
  Color get tealBar => isDark ? const Color(0xFF26C6B9) : const Color(0xFF1FA89D);

  List<Color> get cardGradient => isDark
      ? [
          Colors.white.withValues(alpha: 0.09),
          Colors.white.withValues(alpha: 0.04),
        ]
      : [
          Colors.white.withValues(alpha: 0.78),
          Colors.white.withValues(alpha: 0.50),
        ];

  Color get cardBorder => isDark
      ? Colors.white.withValues(alpha: 0.14)
      : Colors.white.withValues(alpha: 0.92);
}

class _GlassCard extends StatelessWidget {
  final _GlassColors gc;
  final Widget child;
  final double borderRadius;
  final EdgeInsetsGeometry padding;
  final double? width;
  final double? height;

  const _GlassCard({
    required this.gc,
    required this.child,
    this.borderRadius = 24,
    this.padding = const EdgeInsets.all(16),
    this.width,
    this.height,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(borderRadius),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: gc.isDark ? 0.30 : 0.05),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 20, sigmaY: 20),
          child: Container(
            padding: padding,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: gc.cardGradient,
              ),
              borderRadius: BorderRadius.circular(borderRadius),
              border: Border.all(color: gc.cardBorder, width: 1.2),
            ),
            child: child,
          ),
        ),
      ),
    );
  }
}

class _HeroSlide {
  final String title;
  final double progress;
  final String percentText;
  final String summary;
  final String illustrationType;

  const _HeroSlide({
    required this.title,
    required this.progress,
    required this.percentText,
    required this.summary,
    required this.illustrationType,
  });
}

class _DonutRingPainter extends CustomPainter {
  final double progress;
  final Color activeColor;
  final Color trackColor;

  const _DonutRingPainter({
    required this.progress,
    required this.activeColor,
    required this.trackColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    const stroke = 10.5;
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (size.width - stroke) / 2;

    final trackPaint = Paint()
      ..color = trackColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke;

    final activePaint = Paint()
      ..color = activeColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;

    canvas.drawCircle(center, radius, trackPaint);
    canvas.drawArc(
      Rect.fromCircle(center: center, radius: radius),
      -math.pi / 2,
      2 * math.pi * progress,
      false,
      activePaint,
    );
  }

  @override
  bool shouldRepaint(covariant _DonutRingPainter old) =>
      old.progress != progress || old.activeColor != activeColor;
}

class _MetallicGymWeightPainter extends CustomPainter {
  final String type;
  const _MetallicGymWeightPainter({required this.type});

  @override
  void paint(Canvas canvas, Size size) {
    final metallicShader = const LinearGradient(
      begin: Alignment.topLeft,
      end: Alignment.bottomRight,
      colors: [
        Color(0xFFF8FAFC),
        Color(0xFF94A3B8),
        Color(0xFF334155),
        Color(0xFFCBD5E1),
      ],
    ).createShader(Offset.zero & size);

    final darkSteel = Paint()..color = const Color(0xFF1E293B);
    final chromePaint = Paint()..shader = metallicShader;

    final cx = size.width / 2;
    final cy = size.height / 2;

    if (type == 'plate') {
      canvas.drawCircle(Offset(cx, cy), size.width * 0.40, chromePaint);
      canvas.drawCircle(Offset(cx, cy), size.width * 0.27, darkSteel);
      canvas.drawCircle(Offset(cx, cy), size.width * 0.11, chromePaint);
      return;
    }

    if (type == 'kettlebell') {
      final handlePaint = Paint()
        ..shader = metallicShader
        ..style = PaintingStyle.stroke
        ..strokeWidth = 11
        ..strokeCap = StrokeCap.round;
      canvas.drawArc(
        Rect.fromCircle(center: Offset(cx - 8, cy - 18), radius: 22),
        math.pi * 0.85,
        math.pi * 1.3,
        false,
        handlePaint,
      );
      canvas.drawCircle(Offset(cx - 8, cy + 10), 28, chromePaint);
    }

    canvas.save();
    canvas.translate(cx + (type == 'kettlebell' ? 14 : 0),
        cy + (type == 'kettlebell' ? 16 : 0));
    canvas.rotate(-0.55);

    final scale = type == 'kettlebell' ? 0.72 : 1.0;
    canvas.scale(scale);

    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(center: Offset.zero, width: 76, height: 11),
        const Radius.circular(5),
      ),
      chromePaint,
    );

    for (final side in [-1.0, 1.0]) {
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromCenter(
              center: Offset(side * 28, 0), width: 13, height: 48),
          const Radius.circular(6),
        ),
        chromePaint,
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromCenter(
              center: Offset(side * 39, 0), width: 10, height: 36),
          const Radius.circular(5),
        ),
        darkSteel,
      );
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _MetallicGymWeightPainter old) =>
      old.type != type;
}

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------
String _shortDate(dynamic value) {
  if (value == null) return '—';
  final text = value.toString();
  return text.length >= 10 ? text.substring(0, 10) : text;
}

String _money(String currency, double amount) {
  final rounded = amount == amount.roundToDouble()
      ? amount.toStringAsFixed(0)
      : amount.toStringAsFixed(2);
  return '$currency $rounded';
}

double? _dateProgress(String? startsOn, String? endsOn) {
  if (startsOn == null || endsOn == null) return null;
  final start = DateTime.tryParse(startsOn);
  final end = DateTime.tryParse(endsOn);
  if (start == null || end == null || !end.isAfter(start)) return null;
  final total = end.difference(start).inSeconds;
  final elapsed = DateTime.now().difference(start).inSeconds;
  return (elapsed / total).clamp(0.0, 1.0);
}
