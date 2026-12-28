import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:http/http.dart' as http;
import 'package:open_filex/open_filex.dart';
import 'package:path_provider/path_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

class ApiException implements Exception {
  ApiException(this.message, {this.statusCode});

  final String message;
  final int? statusCode;

  @override
  String toString() => message;
}

class ApiClient {
  ApiClient({http.Client? httpClient}) : _http = httpClient ?? http.Client();

  static const String defaultBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://192.168.1.167:8000/api/v1',
  );

  static const String _prefsBaseUrlKey = 'api_base_url_override';
  static String baseUrl = defaultBaseUrl;

  /// Loads any user-saved server URL override from [SharedPreferences].
  static Future<void> loadSavedBaseUrl() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString(_prefsBaseUrlKey);
    if (saved != null && saved.trim().isNotEmpty) {
      baseUrl = normalizeBaseUrl(saved);
    }
  }

  /// Normalizes a user-entered host/URL (e.g. `192.168.1.167:8000` or
  /// `http://192.168.1.167:8000/api/v1`) into a valid `/api/v1` base URL.
  static String normalizeBaseUrl(String raw) {
    var trimmed = raw.trim();
    if (trimmed.isEmpty) return defaultBaseUrl;
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      trimmed = 'http://$trimmed';
    }
    while (trimmed.endsWith('/')) {
      trimmed = trimmed.substring(0, trimmed.length - 1);
    }
    if (!trimmed.endsWith('/api/v1')) {
      trimmed = '$trimmed/api/v1';
    }
    return trimmed;
  }

  /// Persists a custom server URL override (or resets to [defaultBaseUrl] if empty).
  static Future<void> setBaseUrl(String raw) async {
    final prefs = await SharedPreferences.getInstance();
    if (raw.trim().isEmpty) {
      await prefs.remove(_prefsBaseUrlKey);
      baseUrl = defaultBaseUrl;
    } else {
      final normalized = normalizeBaseUrl(raw);
      await prefs.setString(_prefsBaseUrlKey, normalized);
      baseUrl = normalized;
    }
  }

  static String get origin {
    final uri = Uri.parse(baseUrl);
    return uri.hasPort ? '${uri.scheme}://${uri.host}:${uri.port}' : '${uri.scheme}://${uri.host}';
  }

  /// Resolves relative storage URLs (e.g. `/storage/trainers/x.jpg`) against the API origin.
  String? resolveUrl(String? url) {
    if (url == null || url.trim().isEmpty) return null;
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return url.startsWith('/') ? '$origin$url' : '$origin/$url';
  }

  final http.Client _http;
  String? token;

  Future<Map<String, dynamic>> get(String path) => _request('GET', path);

  Future<Map<String, dynamic>> post(String path, [Map<String, dynamic>? body]) =>
      _request('POST', path, body);

  Future<Map<String, dynamic>> put(String path, [Map<String, dynamic>? body]) =>
      _request('PUT', path, body);

  Future<Map<String, dynamic>> patch(String path, [Map<String, dynamic>? body]) =>
      _request('PATCH', path, body);

  Future<Map<String, dynamic>> delete(String path) =>
      _request('DELETE', path);

  /// Multipart file upload (e.g. avatar). [field] is the form field name.
  Future<Map<String, dynamic>> upload(
    String path,
    String filePath, {
    String field = 'avatar',
  }) async {
    final uri = Uri.parse('$baseUrl$path');
    final request = http.MultipartRequest('POST', uri)
      ..headers['Accept'] = 'application/json'
      ..files.add(await http.MultipartFile.fromPath(field, filePath));
    if (token != null) {
      request.headers['Authorization'] = 'Bearer $token';
    }

    final http.Response response;
    try {
      final streamed = await request.send().timeout(const Duration(seconds: 30));
      response = await http.Response.fromStream(streamed);
    } on TimeoutException {
      throw ApiException('Upload timed out ($baseUrl).');
    } catch (e) {
      throw ApiException('Cannot reach $baseUrl ($e).');
    }

    final decoded = response.body.isEmpty
        ? <String, dynamic>{}
        : jsonDecode(response.body);
    final data = decoded is Map<String, dynamic>
        ? decoded
        : <String, dynamic>{'data': decoded};

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return data;
    }
    throw ApiException(_messageFrom(data, response.statusCode),
        statusCode: response.statusCode);
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, [
    Map<String, dynamic>? body,
  ]) async {
    final uri = Uri.parse('$baseUrl$path');
    final headers = <String, String>{
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };

    final http.Response response;
    const timeout = Duration(seconds: 12);
    try {
      switch (method) {
        case 'POST':
          response = await _http.post(uri, headers: headers, body: jsonEncode(body ?? {})).timeout(timeout);
        case 'PUT':
          response = await _http.put(uri, headers: headers, body: jsonEncode(body ?? {})).timeout(timeout);
        case 'PATCH':
          response = await _http.patch(uri, headers: headers, body: jsonEncode(body ?? {})).timeout(timeout);
        case 'DELETE':
          response = await _http.delete(uri, headers: headers).timeout(timeout);
        default:
          response = await _http.get(uri, headers: headers).timeout(timeout);
      }
    } on TimeoutException {
      throw ApiException('Connection timed out ($baseUrl). Check Wi-Fi and Windows Firewall for port 8000.');
    } catch (e) {
      throw ApiException('Cannot reach $baseUrl ($e).');
    }

    final decoded = response.body.isEmpty ? <String, dynamic>{} : jsonDecode(response.body);
    final data = decoded is Map<String, dynamic> ? decoded : <String, dynamic>{'data': decoded};

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return data;
    }

    throw ApiException(_messageFrom(data, response.statusCode), statusCode: response.statusCode);
  }

  String _messageFrom(Map<String, dynamic> data, int statusCode) {
    final errors = data['errors'];
    if (errors is Map && errors.isNotEmpty) {
      final first = errors.values.first;
      if (first is List && first.isNotEmpty) return first.first.toString();
      return first.toString();
    }

    return (data['message'] as String?) ?? 'Request failed ($statusCode)';
  }

  /// Downloads a binary file (e.g. PDF) with the auth token.
  /// Returns the bytes plus the server-suggested filename, if any.
  Future<({Uint8List bytes, String? filename})> downloadBytes(String path) async {
    final uri = Uri.parse('$baseUrl$path');
    final headers = <String, String>{
      'Accept': 'application/pdf,*/*',
      if (token != null) 'Authorization': 'Bearer $token',
    };

    final http.Response response;
    try {
      response = await _http.get(uri, headers: headers).timeout(const Duration(seconds: 30));
    } on TimeoutException {
      throw ApiException('Download timed out ($baseUrl).');
    } catch (e) {
      throw ApiException('Cannot reach $baseUrl ($e).');
    }

    if (response.statusCode >= 200 && response.statusCode < 300) {
      String? filename;
      final disposition = response.headers['content-disposition'];
      if (disposition != null) {
        final match = RegExp('filename="?([^";]+)"?').firstMatch(disposition);
        filename = match?.group(1);
      }
      return (bytes: response.bodyBytes, filename: filename);
    }

    String message = 'Download failed (${response.statusCode}).';
    try {
      final decoded = jsonDecode(response.body);
      if (decoded is Map && decoded['message'] != null) {
        message = decoded['message'].toString();
      }
    } catch (_) {}
    throw ApiException(message, statusCode: response.statusCode);
  }

  /// Saves [bytes] to a temp file and opens it with the platform viewer.
  /// Returns true if the file was handed off successfully.
  Future<bool> openDownloadedFile(Uint8List bytes, String? filename) async {
    final dir = await getTemporaryDirectory();
    final safeName = (filename == null || filename.isEmpty)
        ? 'document-${DateTime.now().millisecondsSinceEpoch}.pdf'
        : filename.replaceAll(RegExp(r'[\\/:*?"<>|]'), '_');
    final file = File('${dir.path}${Platform.pathSeparator}$safeName');
    await file.writeAsBytes(bytes, flush: true);
    final result = await OpenFilex.open(file.path);
    return result.type != ResultType.error;
  }

  void dispose() => _http.close();
}
