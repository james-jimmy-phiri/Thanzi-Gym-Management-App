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
    this.phone,
    this.member,
  });

  final int id;
  final String name;
  final String email;
  final String role;
  final String? phone;
  final MemberSummary? member;

  bool get isMember => role == 'member';

  factory UserSession.fromJson(Map<String, dynamic> json) {
    final memberJson = json['member'];
    return UserSession(
      id: json['id'] as int,
      name: json['name'] as String? ?? '',
      email: json['email'] as String? ?? '',
      role: json['role'] as String? ?? '',
      phone: json['phone'] as String?,
      member: memberJson is Map<String, dynamic> ? MemberSummary.fromJson(memberJson) : null,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'email': email,
        'role': role,
        'phone': phone,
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
