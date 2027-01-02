import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:serverpod/serverpod.dart';

const financeSessionCookieName = 'pp_finance_session';
const defaultDemoFinancePassword = 'codestorm-finance-demo';

String getConfiguredFinancePassword(Session session) {
  final fromPasswords = session.passwords['financeAdminPassword'];
  if (fromPasswords != null && fromPasswords.trim().isNotEmpty) {
    return fromPasswords.trim();
  }
  final fromEnv = Platform.environment['FINANCE_ADMIN_PASSWORD'];
  if (fromEnv != null && fromEnv.trim().isNotEmpty) {
    return fromEnv.trim();
  }
  return defaultDemoFinancePassword;
}

bool constantTimeEquals(String a, String b) {
  final aBytes = utf8.encode(a);
  final bBytes = utf8.encode(b);
  if (aBytes.length != bBytes.length) return false;
  var diff = 0;
  for (var i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff == 0;
}

String generateSecureToken() {
  final rng = Random.secure();
  final bytes = List<int>.generate(32, (_) => rng.nextInt(256));
  return base64Url.encode(bytes).replaceAll('=', '');
}

String? extractSessionToken(Request request) {
  final headerToken = request.headers['x-finance-session']?.first;
  if (headerToken != null && headerToken.trim().isNotEmpty) {
    return headerToken.trim();
  }

  final cookieHeaders = request.headers['cookie'];
  if (cookieHeaders == null || cookieHeaders.isEmpty) return null;

  for (final header in cookieHeaders) {
    for (final part in header.split(';')) {
      final trimmed = part.trim();
      if (trimmed.startsWith('$financeSessionCookieName=')) {
        final value = trimmed.substring(financeSessionCookieName.length + 1).trim();
        if (value.isNotEmpty) return value;
      }
    }
  }
  return null;
}

Future<String> createFinanceSession(Session session) async {
  final token = generateSecureToken();
  final expiresAt = DateTime.now().toUtc().add(const Duration(hours: 24));
  await session.db.unsafeExecute(
    '''
    INSERT INTO pp_sessions (token, expires_at, created_at)
    VALUES (@token, @expiresAt, NOW())
    ''',
    parameters: QueryParameters.named({
      'token': token,
      'expiresAt': expiresAt,
    }),
  );
  return token;
}

Future<bool> isFinanceAuthenticated(Session session, Request request) async {
  final token = extractSessionToken(request);
  if (token == null || token.isEmpty) return false;

  final rows = await session.db.unsafeQuery(
    '''
    SELECT token FROM pp_sessions
    WHERE token = @token AND expires_at > NOW()
    LIMIT 1
    ''',
    parameters: QueryParameters.named({'token': token}),
  );
  return rows.isNotEmpty;
}

Future<void> deleteFinanceSession(Session session, Request request) async {
  final token = extractSessionToken(request);
  if (token == null || token.isEmpty) return;

  await session.db.unsafeExecute(
    'DELETE FROM pp_sessions WHERE token = @token',
    parameters: QueryParameters.named({'token': token}),
  );
}

Headers buildSessionCookieHeaders(String token) {
  return Headers.build((h) {
    h['set-cookie'] = [
      '$financeSessionCookieName=$token; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400',
    ];
  });
}

Headers buildClearSessionCookieHeaders() {
  return Headers.build((h) {
    h['set-cookie'] = [
      '$financeSessionCookieName=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0',
    ];
  });
}
