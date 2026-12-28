import 'package:flutter/material.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/api/api_client.dart';

/// Gym Settings & About screen for mobile parity with the web System menu.
class GymSettingsPage extends StatefulWidget {
  const GymSettingsPage({
    super.key,
    required this.apiClient,
    this.aboutOnly = false,
    this.embedded = false,
  });

  final ApiClient apiClient;
  final bool aboutOnly;
  final bool embedded;

  @override
  State<GymSettingsPage> createState() => _GymSettingsPageState();
}

class _GymSettingsPageState extends State<GymSettingsPage> {
  Map<String, dynamic> _gym = {};
  Map<String, dynamic> _app = {};
  bool _canEdit = false;
  bool _loading = true;
  bool _saving = false;
  String? _error;

  final _nameCtrl = TextEditingController();
  final _ownerCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _whatsappCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _countryCtrl = TextEditingController();
  final _timezoneCtrl = TextEditingController();
  final _currencyCtrl = TextEditingController();
  final _invoicePrefixCtrl = TextEditingController();
  final _receiptPrefixCtrl = TextEditingController();
  final _memberPrefixCtrl = TextEditingController();
  final _cutoffCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _ownerCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    _whatsappCtrl.dispose();
    _addressCtrl.dispose();
    _cityCtrl.dispose();
    _countryCtrl.dispose();
    _timezoneCtrl.dispose();
    _currencyCtrl.dispose();
    _invoicePrefixCtrl.dispose();
    _receiptPrefixCtrl.dispose();
    _memberPrefixCtrl.dispose();
    _cutoffCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final data = await widget.apiClient.get('/gym/info');
      if (!mounted) return;
      final gym = data['gym'] as Map<String, dynamic>? ?? {};
      _gym = gym;
      _app = data['app'] as Map<String, dynamic>? ?? {};
      _canEdit = data['can_edit'] == true;

      _nameCtrl.text = gym['name']?.toString() ?? '';
      _ownerCtrl.text = gym['owner_name']?.toString() ?? '';
      _emailCtrl.text = gym['email']?.toString() ?? '';
      _phoneCtrl.text = gym['phone']?.toString() ?? '';
      _whatsappCtrl.text = gym['whatsapp_number']?.toString() ?? '';
      _addressCtrl.text = gym['address']?.toString() ?? '';
      _cityCtrl.text = gym['city']?.toString() ?? '';
      _countryCtrl.text = gym['country']?.toString() ?? 'Malawi';
      _timezoneCtrl.text = gym['timezone']?.toString() ?? 'Africa/Blantyre';
      _currencyCtrl.text = gym['currency']?.toString() ?? 'MWK';
      _invoicePrefixCtrl.text = gym['invoice_prefix']?.toString() ?? 'INV';
      _receiptPrefixCtrl.text = gym['receipt_prefix']?.toString() ?? 'RCP';
      _memberPrefixCtrl.text = gym['member_prefix']?.toString() ?? 'THZ';
      _cutoffCtrl.text = gym['billing_cutoff_day']?.toString() ?? '1';

      setState(() => _loading = false);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e is ApiException ? e.message : 'Could not load gym info.';
        _loading = false;
      });
    }
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      await widget.apiClient.put('/gym/info', {
        'name': _nameCtrl.text.trim(),
        'owner_name': _ownerCtrl.text.trim(),
        'email': _emailCtrl.text.trim().isEmpty ? null : _emailCtrl.text.trim(),
        'phone': _phoneCtrl.text.trim(),
        'whatsapp_number': _whatsappCtrl.text.trim(),
        'address': _addressCtrl.text.trim(),
        'city': _cityCtrl.text.trim(),
        'country': _countryCtrl.text.trim(),
        'timezone': _timezoneCtrl.text.trim(),
        'currency': _currencyCtrl.text.trim(),
        'invoice_prefix': _invoicePrefixCtrl.text.trim(),
        'receipt_prefix': _receiptPrefixCtrl.text.trim(),
        'member_prefix': _memberPrefixCtrl.text.trim(),
        'billing_cutoff_day': int.tryParse(_cutoffCtrl.text.trim()) ?? 1,
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Gym settings saved.')),
      );
      _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e is ApiException ? e.message : 'Save failed.')),
      );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final content = _loading
        ? const Center(child: CircularProgressIndicator())
        : _error != null
            ? Center(child: Text(_error!))
            : widget.aboutOnly
                ? _buildAbout()
                : _buildSettings();

    if (widget.embedded) return content;

    final t = LiquidGlassTheme.of(context);
    return Scaffold(
      backgroundColor: t.pageBg,
      appBar: AppBar(title: Text(widget.aboutOnly ? 'About the app' : 'Settings')),
      body: AmbientBackground(theme: t, child: content),
    );
  }

  Widget _buildAbout() {
    final gymName = _gym['name']?.toString() ?? 'Aerobics & Fitness Center';
    final version = _app['version']?.toString() ?? '1.0.0';
    final env = _app['environment']?.toString() ?? 'production';

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            gradient: const LinearGradient(
              colors: [Color(0xFF543996), Color(0xFF10B981)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'GYM MANAGEMENT SYSTEM',
                style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.1),
              ),
              const SizedBox(height: 6),
              Text(
                gymName,
                style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              const Text(
                'Members, attendance, classes, trainers, billing and analytics across web and mobile.',
                style: TextStyle(color: Colors.white70, fontSize: 13),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                children: [
                  Chip(label: Text('v$version'), visualDensity: VisualDensity.compact),
                  Chip(label: Text(env), visualDensity: VisualDensity.compact),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        GlassCard(
          child: Column(
            children: [
              if (_gym['owner_name'] != null)
                ListTile(leading: const Icon(Icons.person_outline), title: const Text('Owner'), subtitle: Text('${_gym['owner_name']}')),
              if (_gym['email'] != null)
                ListTile(leading: const Icon(Icons.email_outlined), title: const Text('Email'), subtitle: Text('${_gym['email']}')),
              if (_gym['phone'] != null)
                ListTile(leading: const Icon(Icons.phone_outlined), title: const Text('Phone'), subtitle: Text('${_gym['phone']}')),
              if (_gym['city'] != null)
                ListTile(
                  leading: const Icon(Icons.location_on_outlined),
                  title: const Text('Location'),
                  subtitle: Text('${_gym['city']}${_gym['country'] != null ? ', ${_gym['country']}' : ''}'),
                ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildSettings() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        _field(_nameCtrl, 'Gym name', enabled: _canEdit),
        _field(_ownerCtrl, 'Owner name', enabled: _canEdit),
        _field(_emailCtrl, 'Email', enabled: _canEdit),
        _field(_phoneCtrl, 'Phone', enabled: _canEdit),
        _field(_whatsappCtrl, 'WhatsApp number', enabled: _canEdit),
        _field(_addressCtrl, 'Address', enabled: _canEdit),
        Row(
          children: [
            Expanded(child: _field(_cityCtrl, 'City', enabled: _canEdit)),
            const SizedBox(width: 10),
            Expanded(child: _field(_countryCtrl, 'Country', enabled: _canEdit)),
          ],
        ),
        Row(
          children: [
            Expanded(child: _field(_timezoneCtrl, 'Timezone', enabled: _canEdit)),
            const SizedBox(width: 10),
            Expanded(child: _field(_currencyCtrl, 'Currency', enabled: _canEdit)),
          ],
        ),
        Row(
          children: [
            Expanded(child: _field(_invoicePrefixCtrl, 'Invoice prefix', enabled: _canEdit)),
            const SizedBox(width: 10),
            Expanded(child: _field(_receiptPrefixCtrl, 'Receipt prefix', enabled: _canEdit)),
          ],
        ),
        Row(
          children: [
            Expanded(child: _field(_memberPrefixCtrl, 'Member prefix', enabled: _canEdit)),
            const SizedBox(width: 10),
            Expanded(child: _field(_cutoffCtrl, 'Cutoff day (1–28)', enabled: _canEdit, numeric: true)),
          ],
        ),
        const SizedBox(height: 12),
        if (_canEdit)
          FilledButton.icon(
            onPressed: _saving ? null : _save,
            icon: _saving
                ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.save_outlined),
            label: Text(_saving ? 'Saving…' : 'Save settings'),
          )
        else
          const Text(
            'Only owners and admins can edit gym settings.',
            style: TextStyle(fontSize: 12, color: Colors.grey),
            textAlign: TextAlign.center,
          ),
      ],
    );
  }

  Widget _field(TextEditingController ctrl, String label, {bool enabled = true, bool numeric = false}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextField(
        controller: ctrl,
        enabled: enabled,
        keyboardType: numeric ? TextInputType.number : TextInputType.text,
        decoration: InputDecoration(
          labelText: label,
          isDense: true,
          border: const OutlineInputBorder(),
        ),
      ),
    );
  }
}
