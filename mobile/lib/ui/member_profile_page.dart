import 'package:flutter/material.dart';
import 'package:thanzi_gym/ui/glass_ui.dart';
import 'package:thanzi_gym/api/api_client.dart';

class MemberProfilePage extends StatefulWidget {
  const MemberProfilePage({super.key, required this.apiClient});

  final ApiClient apiClient;

  @override
  State<MemberProfilePage> createState() => _MemberProfilePageState();
}

class _MemberProfilePageState extends State<MemberProfilePage> {
  final _formKey = GlobalKey<FormState>();
  late Future<Map<String, dynamic>> _profileFuture;

  final _phone = TextEditingController();
  final _email = TextEditingController();
  final _gender = TextEditingController();
  final _dob = TextEditingController();
  final _emergencyName = TextEditingController();
  final _emergencyPhone = TextEditingController();
  final _notes = TextEditingController();
  bool _whatsappOptIn = true;
  bool _saving = false;
  String? _error;
  String? _success;
  Map<String, dynamic> _membershipPayload = const {};

  @override
  void initState() {
    super.initState();
    _profileFuture = _load();
  }

  Future<Map<String, dynamic>> _load() async {
    final response = await widget.apiClient.get('/client/profile');
    final member = response['member'];
    final data = member is Map<String, dynamic>
        ? member
        : <String, dynamic>{};
    _membershipPayload = response;
    _phone.text = data['phone'] as String? ?? '';
    _email.text = data['email'] as String? ?? '';
    _gender.text = data['gender'] as String? ?? '';
    _dob.text = data['date_of_birth'] as String? ?? '';
    _emergencyName.text = data['emergency_name'] as String? ?? '';
    _emergencyPhone.text = data['emergency_phone'] as String? ?? '';
    _notes.text = data['notes'] as String? ?? '';
    _whatsappOptIn = data['whatsapp_opt_in'] == true;
    return data;
  }

  Future<void> _pickDob() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime(1995),
      firstDate: DateTime(1920),
      lastDate: DateTime.now(),
    );
    if (picked != null) {
      setState(() {
        _dob.text =
            '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
      });
    }
  }

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;

    setState(() {
      _saving = true;
      _error = null;
      _success = null;
    });

    try {
      await widget.apiClient.put('/client/profile', {
        'phone': _phone.text.trim(),
        'email': _email.text.trim().isEmpty ? null : _email.text.trim(),
        'gender': _gender.text.trim().isEmpty ? null : _gender.text.trim(),
        'date_of_birth': _dob.text.trim().isEmpty ? null : _dob.text.trim(),
        'emergency_name':
            _emergencyName.text.trim().isEmpty ? null : _emergencyName.text.trim(),
        'emergency_phone': _emergencyPhone.text.trim().isEmpty
            ? null
            : _emergencyPhone.text.trim(),
        'whatsapp_opt_in': _whatsappOptIn,
        'notes': _notes.text.trim().isEmpty ? null : _notes.text.trim(),
      });
      setState(() => _success = 'Profile saved.');
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  void dispose() {
    for (final c in [
      _phone,
      _email,
      _gender,
      _dob,
      _emergencyName,
      _emergencyPhone,
      _notes,
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = LiquidGlassTheme.of(context);
    return Scaffold(
      backgroundColor: t.pageBg,
      appBar: AppBar(title: const Text('My profile')),
      body: AmbientBackground(
        theme: t,
        child: FutureBuilder<Map<String, dynamic>>(
        future: _profileFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snapshot.hasError) {
            return Center(child: Text(snapshot.error.toString()));
          }

          final member = snapshot.data ?? {};

          return SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: Form(
              key: _formKey,
              child: GlassCard(
                theme: t,
                child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    '${member['first_name'] ?? ''} ${member['last_name'] ?? ''}'.trim(),
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  Text(
                    'Member ${member['member_number'] ?? ''} · ${member['status'] ?? ''}',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                  _membershipCard(),
                  const SizedBox(height: 20),
                  _field(_phone, 'Phone (WhatsApp)', required: true,
                      keyboardType: TextInputType.phone),
                  _field(_email, 'Email', keyboardType: TextInputType.emailAddress),
                  DropdownButtonFormField<String>(
                    initialValue: _gender.text.isEmpty ? null : _gender.text,
                    decoration: const InputDecoration(
                      labelText: 'Gender',
                      border: OutlineInputBorder(),
                    ),
                    items: const [
                      DropdownMenuItem(value: 'male', child: Text('Male')),
                      DropdownMenuItem(value: 'female', child: Text('Female')),
                      DropdownMenuItem(value: 'other', child: Text('Other')),
                    ],
                    onChanged: (v) => setState(() => _gender.text = v ?? ''),
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _dob,
                    readOnly: true,
                    onTap: _pickDob,
                    decoration: const InputDecoration(
                      labelText: 'Date of birth',
                      border: OutlineInputBorder(),
                      suffixIcon: Icon(Icons.calendar_today),
                    ),
                  ),
                  const SizedBox(height: 20),
                  Text('Emergency contact',
                      style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 12),
                  _field(_emergencyName, 'Contact name'),
                  _field(_emergencyPhone, 'Contact phone',
                      keyboardType: TextInputType.phone),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('WhatsApp messages'),
                    subtitle: const Text(
                        'Invoices, receipts and progress reports'),
                    value: _whatsappOptIn,
                    onChanged: (v) => setState(() => _whatsappOptIn = v),
                  ),
                  _field(_notes, 'Notes for the gym', maxLines: 3),
                  if (_error != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: Text(_error!,
                          style: const TextStyle(color: Colors.red)),
                    ),
                  if (_success != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: Text(_success!,
                          style: const TextStyle(color: Colors.green)),
                    ),
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: _saving ? null : _save,
                    child: _saving
                        ? const SizedBox(
                            height: 20,
                            width: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Text('Save profile'),
                  ),
                ],
              ),
              ),
            ),
          );
        },
        ),
      ),
    );
  }

  Widget _membershipCard() {
    final plan = _membershipPayload['plan'];
    final ends = _membershipPayload['membership_ends']?.toString();
    final terms = _membershipPayload['payment_terms']?.toString();
    final discount = (_membershipPayload['discount_percent'] as num?)?.toDouble() ?? 0;
    final settlement = _membershipPayload['settlement'];
    final settlementLabel = settlement is Map ? settlement['label']?.toString() : null;

    if (plan == null && ends == null) return const SizedBox.shrink();

    String fmtDate(String? iso) {
      if (iso == null || iso.isEmpty) return '—';
      final dt = DateTime.tryParse(iso)?.toLocal();
      if (dt == null) return iso.length >= 10 ? iso.substring(0, 10) : iso;
      return '${dt.day}/${dt.month}/${dt.year}';
    }

    final rows = <Widget>[
      if (plan is Map)
        _infoRow('Plan', '${plan['name'] ?? ''} — ${plan['amount'] ?? ''} / ${plan['frequency'] ?? ''}'),
      _infoRow('Membership ends', fmtDate(ends)),
      if (terms != null)
        _infoRow('Payment terms', terms == 'postpaid' ? 'Postpaid' : 'Prepaid'),
      if (discount > 0) _infoRow('Discount', '${discount.toStringAsFixed(discount % 1 == 0 ? 0 : 1)}%'),
      if (settlementLabel != null) _infoRow('Settlement', settlementLabel),
    ];

    return Container(
      margin: const EdgeInsets.only(top: 16),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainerHighest.withValues(alpha: 0.4),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.grey.withValues(alpha: 0.25)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Membership', style: Theme.of(context).textTheme.titleSmall),
          const SizedBox(height: 8),
          ...rows,
        ],
      ),
    );
  }

  Widget _infoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: Colors.grey, fontSize: 13)),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }

  Widget _field(
    TextEditingController controller,
    String label, {
    bool required = false,
    TextInputType? keyboardType,
    int maxLines = 1,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextFormField(
        controller: controller,
        keyboardType: keyboardType,
        maxLines: maxLines,
        decoration: InputDecoration(
          labelText: label,
          border: const OutlineInputBorder(),
        ),
        validator: required
            ? (v) => (v == null || v.trim().isEmpty) ? 'Required' : null
            : null,
      ),
    );
  }
}
