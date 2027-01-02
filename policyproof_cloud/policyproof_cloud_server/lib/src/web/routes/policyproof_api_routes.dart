import 'dart:convert';
import 'package:serverpod/serverpod.dart';

import '../../auth/finance_auth.dart';
import '../../rule_engine/policy_rule_engine.dart';
import '../../store/policy_store.dart';

Response _jsonOk(Object data, {Headers? headers}) => Response.ok(
      body: Body.fromString(jsonEncode(data), mimeType: MimeType.json),
      headers: headers,
    );

Response _jsonError(int statusCode, String message) => Response(
      statusCode,
      body: Body.fromString(
        jsonEncode({'error': message}),
        mimeType: MimeType.json,
      ),
    );

Future<Map<String, dynamic>?> _readJsonMap(Request request) async {
  final raw = await request.readAsString();
  if (raw.trim().isEmpty) return null;
  final decoded = jsonDecode(raw);
  return decoded is Map<String, dynamic> ? decoded : null;
}

class FullHealthApiRoute extends Route {
  FullHealthApiRoute() : super(methods: {Method.get});

  @override
  Future<Result> handleCall(Session session, Request request) async {
    try {
      await ensurePolicyProofSchema(session);
      final countRes = await session.db.unsafeQuery('SELECT COUNT(*) FROM pp_policies');
      final policyCount = (countRes.first.first as num?)?.toInt() ?? 0;
      return _jsonOk({
        'ok': true,
        'service': 'policyproof-serverpod',
        'runtime': 'dart-serverpod-4.2',
        'database': 'serverpod-postgres',
        'policyCount': policyCount,
        'timestamp': DateTime.now().toUtc().toIso8601String(),
      });
    } catch (e) {
      return _jsonError(500, 'Database health check failed: $e');
    }
  }
}

class FinanceAuthRoute extends Route {
  FinanceAuthRoute() : super(methods: {Method.get, Method.post, Method.delete});

  @override
  Future<Result> handleCall(Session session, Request request) async {
    await ensurePolicyProofSchema(session);

    if (request.method == Method.get) {
      final authenticated = await isFinanceAuthenticated(session, request);
      return _jsonOk({'authenticated': authenticated});
    }

    if (request.method == Method.delete) {
      await deleteFinanceSession(session, request);
      return _jsonOk(
        {'authenticated': false},
        headers: buildClearSessionCookieHeaders(),
      );
    }

    // POST login
    try {
      final body = await _readJsonMap(request);
      final password = (body?['password'] as String? ?? '').trim();
      final expected = getConfiguredFinancePassword(session);
      if (password.isEmpty || !constantTimeEquals(password, expected)) {
        return _jsonError(401, 'Invalid finance workspace password.');
      }

      final token = await createFinanceSession(session);
      return _jsonOk(
        {'authenticated': true, 'sessionToken': token},
        headers: buildSessionCookieHeaders(token),
      );
    } catch (e) {
      return _jsonError(400, 'Invalid auth request: $e');
    }
  }
}

class FinancePoliciesRoute extends Route {
  FinancePoliciesRoute() : super(methods: {Method.get, Method.post});

  @override
  Future<Result> handleCall(Session session, Request request) async {
    await ensurePolicyProofSchema(session);
    if (!await isFinanceAuthenticated(session, request)) {
      return _jsonError(401, 'Finance authentication required.');
    }

    if (request.method == Method.get) {
      final policies = await listAllPolicies(session);
      return _jsonOk({'policies': policies});
    }

    // POST create draft policy
    try {
      final body = await _readJsonMap(request);
      if (body == null) return _jsonError(400, 'JSON body required.');

      final name = (body['name'] as String? ?? '').trim();
      final companyName = (body['companyName'] as String? ?? 'Acme Corp').trim();
      final currency = (body['currency'] as String? ?? 'USD').trim().toUpperCase();
      final rawRules = body['rules'] as List<dynamic>? ?? const [];
      final rawClauses = body['unsupportedClauses'] as List<dynamic>? ?? const [];
      final rawTests = body['testClaims'] as List<dynamic>? ?? const [];

      if (name.isEmpty) {
        return _jsonError(400, 'Policy name is required.');
      }
      if (currency.length != 3) {
        return _jsonError(400, 'Currency must be a 3-letter ISO code.');
      }
      if (rawRules.isEmpty) {
        return _jsonError(400, 'At least one category rule is required.');
      }

      final rules = rawRules
          .map((r) => CategoryRule.fromJson(r as Map<String, dynamic>))
          .toList();
      final clauses = rawClauses
          .map((c) => UnsupportedClause.fromJson(c as Map<String, dynamic>))
          .toList();
      final tests = rawTests
          .map((t) => TestClaim.fromJson(t as Map<String, dynamic>))
          .toList();

      final created = await createPolicyDraft(
        session,
        name: name,
        companyName: companyName.isEmpty ? 'Acme Corp' : companyName,
        currency: currency,
        rules: rules,
        unsupportedClauses: clauses,
        testClaims: tests,
      );

      final testSummary = runTestSuite(
        policyCurrency: currency,
        rules: rules,
        unsupportedClauses: clauses,
        testClaims: tests,
      );

      return _jsonOk({
        'policy': created,
        'testSummary': testSummary.toJson(),
      });
    } catch (e) {
      return _jsonError(400, 'Invalid policy payload: $e');
    }
  }
}

class FinancePolicyDetailRoute extends Route {
  FinancePolicyDetailRoute() : super(methods: {Method.get, Method.put, Method.delete});

  @override
  Future<Result> handleCall(Session session, Request request) async {
    await ensurePolicyProofSchema(session);
    if (!await isFinanceAuthenticated(session, request)) {
      return _jsonError(401, 'Finance authentication required.');
    }

    final id = request.pathParameters.raw[#id];
    if (id == null || id.isEmpty) {
      return _jsonError(400, 'Policy ID is required.');
    }

    if (request.method == Method.get) {
      final policy = await getPolicyById(session, id);
      if (policy == null) return _jsonError(404, 'Policy not found.');
      return _jsonOk({'policy': policy});
    }

    if (request.method == Method.delete) {
      final deleted = await deletePolicyById(session, id);
      if (!deleted) return _jsonError(404, 'Policy not found.');
      return _jsonOk({'deleted': true, 'id': id});
    }

    // PUT update draft
    try {
      final body = await _readJsonMap(request);
      if (body == null) return _jsonError(400, 'JSON body required.');

      final name = (body['name'] as String? ?? '').trim();
      final companyName = (body['companyName'] as String? ?? 'Acme Corp').trim();
      final currency = (body['currency'] as String? ?? 'USD').trim().toUpperCase();
      final rawRules = body['rules'] as List<dynamic>? ?? const [];
      final rawClauses = body['unsupportedClauses'] as List<dynamic>? ?? const [];
      final rawTests = body['testClaims'] as List<dynamic>? ?? const [];

      if (name.isEmpty || currency.length != 3 || rawRules.isEmpty) {
        return _jsonError(
          400,
          'Policy name, 3-letter currency, and at least one category rule are required.',
        );
      }

      final rules = rawRules
          .map((r) => CategoryRule.fromJson(r as Map<String, dynamic>))
          .toList();
      final clauses = rawClauses
          .map((c) => UnsupportedClause.fromJson(c as Map<String, dynamic>))
          .toList();
      final tests = rawTests
          .map((t) => TestClaim.fromJson(t as Map<String, dynamic>))
          .toList();

      final updated = await updatePolicyDraft(
        session,
        id,
        name: name,
        companyName: companyName.isEmpty ? 'Acme Corp' : companyName,
        currency: currency,
        rules: rules,
        unsupportedClauses: clauses,
        testClaims: tests,
      );
      if (updated == null) return _jsonError(404, 'Policy not found.');

      return _jsonOk({'policy': updated});
    } catch (e) {
      return _jsonError(400, 'Failed to update policy: $e');
    }
  }
}

class FinancePolicyTestRoute extends Route {
  FinancePolicyTestRoute() : super(methods: {Method.post});

  @override
  Future<Result> handleCall(Session session, Request request) async {
    await ensurePolicyProofSchema(session);
    if (!await isFinanceAuthenticated(session, request)) {
      return _jsonError(401, 'Finance authentication required.');
    }

    final id = request.pathParameters.raw[#id];
    if (id == null || id.isEmpty) {
      return _jsonError(400, 'Policy ID is required.');
    }

    final policy = await getPolicyById(session, id);
    if (policy == null) return _jsonError(404, 'Policy not found.');

    final rules = (policy['rules'] as List<dynamic>)
        .map((r) => CategoryRule.fromJson(r as Map<String, dynamic>))
        .toList();
    final clauses = (policy['unsupportedClauses'] as List<dynamic>)
        .map((c) => UnsupportedClause.fromJson(c as Map<String, dynamic>))
        .toList();
    final tests = (policy['testClaims'] as List<dynamic>)
        .map((t) => TestClaim.fromJson(t as Map<String, dynamic>))
        .toList();

    final summary = runTestSuite(
      policyCurrency: policy['currency'] as String,
      rules: rules,
      unsupportedClauses: clauses,
      testClaims: tests,
    );

    return _jsonOk({
      'policyId': id,
      'testSummary': summary.toJson(),
      'evaluatedBy': 'serverpod-dart-engine',
    });
  }
}

class FinancePolicyPublishRoute extends Route {
  FinancePolicyPublishRoute() : super(methods: {Method.post});

  @override
  Future<Result> handleCall(Session session, Request request) async {
    await ensurePolicyProofSchema(session);
    if (!await isFinanceAuthenticated(session, request)) {
      return _jsonError(401, 'Finance authentication required.');
    }

    final id = request.pathParameters.raw[#id];
    if (id == null || id.isEmpty) {
      return _jsonError(400, 'Policy ID is required.');
    }

    final published = await publishPolicy(session, id);
    if (published == null) return _jsonError(404, 'Policy not found.');

    return _jsonOk({
      'policy': published,
      'published': true,
    });
  }
}

class PublicPoliciesRoute extends Route {
  PublicPoliciesRoute() : super(methods: {Method.get});

  @override
  Future<Result> handleCall(Session session, Request request) async {
    final policies = await listPublishedPolicies(session);
    return _jsonOk({'policies': policies});
  }
}

class PublicPolicyDetailRoute extends Route {
  PublicPolicyDetailRoute() : super(methods: {Method.get});

  @override
  Future<Result> handleCall(Session session, Request request) async {
    final id = request.pathParameters.raw[#id];
    if (id == null || id.isEmpty) {
      return _jsonError(400, 'Policy ID is required.');
    }

    final policy = await getPolicyById(session, id);
    if (policy == null || policy['publishedSnapshot'] == null) {
      return _jsonError(404, 'Published policy not found.');
    }

    final snapshot = policy['publishedSnapshot'] as Map<String, dynamic>;
    final recentChecks = await listRecentClaimChecks(session, id);

    return _jsonOk({
      'policy': {
        'id': policy['id'],
        'version': policy['version'],
        'publishedAt': policy['publishedAt'],
        'name': snapshot['name'],
        'companyName': snapshot['companyName'],
        'currency': snapshot['currency'],
        'rules': snapshot['rules'],
        'unsupportedClauses': snapshot['unsupportedClauses'],
      },
      'recentChecks': recentChecks,
    });
  }
}

class PublicPolicyCheckRoute extends Route {
  PublicPolicyCheckRoute() : super(methods: {Method.post});

  @override
  Future<Result> handleCall(Session session, Request request) async {
    final id = request.pathParameters.raw[#id];
    if (id == null || id.isEmpty) {
      return _jsonError(400, 'Policy ID is required.');
    }

    final policy = await getPolicyById(session, id);
    if (policy == null || policy['publishedSnapshot'] == null) {
      return _jsonError(404, 'Published policy not found.');
    }

    try {
      final body = await _readJsonMap(request);
      if (body == null) return _jsonError(400, 'JSON claim body required.');

      final claimMap =
          body['claim'] is Map<String, dynamic> ? body['claim'] as Map<String, dynamic> : body;
      final claim = ClaimInput.fromJson(claimMap);

      if (claim.category.isEmpty || claim.amount <= 0 || claim.currency.length != 3) {
        return _jsonError(
          400,
          'Invalid claim: category, positive amount, and 3-letter currency are required.',
        );
      }

      final snapshot = policy['publishedSnapshot'] as Map<String, dynamic>;
      final rules = (snapshot['rules'] as List<dynamic>)
          .map((r) => CategoryRule.fromJson(r as Map<String, dynamic>))
          .toList();
      final clauses = (snapshot['unsupportedClauses'] as List<dynamic>)
          .map((c) => UnsupportedClause.fromJson(c as Map<String, dynamic>))
          .toList();

      final result = evaluateClaim(
        policyCurrency: snapshot['currency'] as String,
        rules: rules,
        unsupportedClauses: clauses,
        claim: claim,
      );

      final persisted = await recordClaimCheck(
        session,
        policyId: id,
        policyVersion: (policy['version'] as int),
        claim: claim,
        result: result,
      );

      return _jsonOk({
        'evaluation': result.toJson(),
        'check': persisted,
        'policyVersion': policy['version'],
        'evaluatedBy': 'serverpod-dart-engine',
      });
    } catch (e) {
      return _jsonError(400, 'Failed to evaluate claim: $e');
    }
  }
}
