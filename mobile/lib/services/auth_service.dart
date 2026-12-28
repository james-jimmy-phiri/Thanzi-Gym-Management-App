import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';
import 'package:thanzi_gym/api/api_client.dart';

class MemberSummary {
  const MemberSummary({
    required this.id,
    required this.memberNumber,
    required this.status,
    this.qrToken,
  });

  final int id;
  final String memberNumber;
  final String status;
  final String? qrToken;

  factory MemberSummary.fromJson(Map<String, dynamic> json) {
    return MemberSummary(
      id: json['id'] as int,
      memberNumber: json['member_number'] as String? ?? '',
      status: json['status'] as String? ?? '',
      qrToken: json['qr_token'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'member_number': memberNumber,
        'status': status,
        'qr_token': qrToken,
      };
}

class UserSession {
  const UserSession({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    this.roles = const [],
    this.mustChangePassword = false,
    this.phone,
    this.avatarUrl,
    this.member,
  });

  final int id;
  final String name;
  final String email;
  final String role;
  final List<String> roles;
  final bool mustChangePassword;
  final String? phone;
  final String? avatarUrl;
  final MemberSummary? member;

  bool get isMember => role == 'member';

  bool hasRole(List<String> allowed) {
    final effective = roles.isEmpty ? [role] : roles;
    return effective.any((r) => allowed.contains(r));
  }

  bool get canCheckIn =>
      hasRole(const ['admin', 'owner', 'manager', 'reception', 'trainer']);

  bool get canSeeFinance =>
      hasRole(const ['admin', 'owner', 'manager', 'reception', 'cashier']);

  bool get canMarkAttendance =>
      hasRole(const ['admin', 'owner', 'manager', 'reception', 'trainer']);

  String get roleProfile {
    if (hasRole(const ['admin', 'owner'])) return 'owner';
    if (hasRole(const ['manager'])) return 'manager';
    if (hasRole(const ['reception'])) return 'reception';
    if (hasRole(const ['trainer'])) return 'trainer';
    if (hasRole(const ['cashier'])) return 'cashier';
    if (isMember) return 'member';
    return 'auditor';
  }

  factory UserSession.fromJson(Map<String, dynamic> json) {
    final memberJson = json['member'];
    return UserSession(
      id: json['id'] as int,
      name: json['name'] as String? ?? '',
      email: json['email'] as String? ?? '',
      role: json['role'] as String? ?? '',
      roles: (json['roles'] as List?)?.whereType<String>().toList() ??
          [json['role'] as String? ?? ''],
      mustChangePassword: json['must_change_password'] == true,
      phone: json['phone'] as String?,
      avatarUrl: json['avatar_url'] as String?,
      member: memberJson is Map<String, dynamic> ? MemberSummary.fromJson(memberJson) : null,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'email': email,
        'role': role,
        'roles': roles,
        'must_change_password': mustChangePassword,
        'phone': phone,
        'avatar_url': avatarUrl,
        'member': member?.toJson(),
      };
}

class AuthService {
  AuthService(this._client);

  static const _tokenKey = 'thanzi_auth_token';
  static const _userKey = 'thanzi_auth_user';

  final ApiClient _client;

  ApiClient get apiClient => _client;

  Future<UserSession?> restoreSession() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString(_tokenKey);
    final userJson = prefs.getString(_userKey);
    if (token == null || token.isEmpty || userJson == null) return null;

    _client.token = token;
    try {
      final response = await _client.get('/auth/me');
      final userJsonResponse = response['user'];
      if (userJsonResponse is! Map<String, dynamic>) return null;
      final session = UserSession.fromJson(userJsonResponse);
      await _save(token, session);
      return session;
    } catch (_) {
      await clearSession();
      return null;
    }
  }

  Future<UserSession> login(String email, String password) async {
    final response = await _client.post('/auth/login', {
      'email': email,
      'password': password,
      'device_name': 'flutter',
    });

    final token = response['token'] as String?;
    final userJson = response['user'];
    if (token == null || token.isEmpty || userJson is! Map<String, dynamic>) {
      throw ApiException('Unexpected login response.');
    }

    final session = UserSession.fromJson(userJson);
    await _save(token, session);
    _client.token = token;
    return session;
  }

  Future<void> changePassword({
    required String currentPassword,
    required String password,
    required String passwordConfirmation,
  }) async {
    await _client.post('/auth/change-password', {
      'current_password': currentPassword,
      'password': password,
      'password_confirmation': passwordConfirmation,
    });
  }

  Future<Map<String, dynamic>> fetchProfile() async {
    final response = await _client.get('/client/profile');
    return response['member'] is Map<String, dynamic>
        ? response['member'] as Map<String, dynamic>
        : <String, dynamic>{};
  }

  Future<void> updateProfile(Map<String, dynamic> fields) async {
    await _client.put('/client/profile', fields);
  }

  Future<void> logout() async {
    try {
      await _client.post('/auth/logout');
    } catch (_) {
      // Token may already be invalid; clear local session regardless.
    } finally {
      await clearSession();
    }
  }

  Future<void> clearSession() async {
    _client.token = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
    await prefs.remove(_userKey);
  }

  Future<void> _save(String token, UserSession session) async {
    _client.token = token;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, token);
    await prefs.setString(_userKey, jsonEncode(session.toJson()));
  }
}
