import 'dart:convert';
import 'dart:math';

import 'package:serverpod/serverpod.dart';

import '../rule_engine/policy_rule_engine.dart';

bool _schemaInitialized = false;

String generateId(String prefix) {
  final rng = Random.secure();
  final hex = List<int>.generate(8, (_) => rng.nextInt(256))
      .map((b) => b.toRadixString(16).padLeft(2, '0'))
      .join();
  return '$prefix-$hex';
}

Future<void> ensurePolicyProofSchema(Session session) async {
  if (_schemaInitialized) return;

  await session.db.unsafeExecute('''
    CREATE TABLE IF NOT EXISTS pp_sessions (
      token TEXT PRIMARY KEY,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  ''');

  await session.db.unsafeExecute('''
    CREATE TABLE IF NOT EXISTS pp_policies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      company_name TEXT NOT NULL,
      currency TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      version INT NOT NULL DEFAULT 0,
      draft_rules_json TEXT NOT NULL,
      draft_clauses_json TEXT NOT NULL,
      draft_tests_json TEXT NOT NULL,
      published_snapshot_json TEXT,
      published_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  ''');

  await session.db.unsafeExecute('''
    CREATE TABLE IF NOT EXISTS pp_claim_checks (
      id TEXT PRIMARY KEY,
      policy_id TEXT NOT NULL,
      policy_version INT NOT NULL,
      claim_json TEXT NOT NULL,
      result_json TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  ''');

  // Seed one realistic dummy published policy if database is empty
  final existing = await session.db.unsafeQuery('SELECT COUNT(*) FROM pp_policies');
  final count = (existing.first.first as num?)?.toInt() ?? 0;
  if (count == 0) {
    final seedRules = [
      const CategoryRule(
        id: 'rule-meals',
        category: 'Meals',
        maxAmount: 75.0,
        receiptRequiredAbove: 25.0,
        notes: 'Team and client meals up to USD 75; receipt required strictly above USD 25.',
      ).toJson(),
      const CategoryRule(
        id: 'rule-travel',
        category: 'Travel',
        maxAmount: 250.0,
        receiptRequiredAbove: 0.0,
        notes: 'Local transit and rideshares; receipt always required.',
      ).toJson(),
    ];

    final seedClauses = [
      const UnsupportedClause(
        id: 'clause-alcohol',
        title: 'Alcohol & Wine Review',
        triggerKeywords: ['alcohol', 'wine', 'beer', 'bar', 'liquor'],
        reason: 'Alcohol purchases cannot be auto-approved and require manual finance review.',
      ).toJson(),
    ];

    final seedTests = [
      const TestClaim(
        id: 'test-1',
        label: 'Meals at exact receipt threshold (USD 25, no receipt)',
        claim: ClaimInput(
          category: 'Meals',
          amount: 25.0,
          currency: 'USD',
          hasReceipt: false,
          merchant: 'Sweetgreen',
          description: 'Team lunch',
        ),
        expectedDecision: 'APPROVED',
      ).toJson(),
      const TestClaim(
        id: 'test-2',
        label: 'Meals at exact cap (USD 75, with receipt)',
        claim: ClaimInput(
          category: 'Meals',
          amount: 75.0,
          currency: 'USD',
          hasReceipt: true,
          merchant: 'Bistro',
          description: 'Client lunch',
        ),
        expectedDecision: 'APPROVED',
      ).toJson(),
      const TestClaim(
        id: 'test-3',
        label: 'Meals over cap (USD 75.01, with receipt)',
        claim: ClaimInput(
          category: 'Meals',
          amount: 75.01,
          currency: 'USD',
          hasReceipt: true,
          merchant: 'Bistro',
          description: 'Over cap by 1 cent',
        ),
        expectedDecision: 'REJECTED',
      ).toJson(),
      const TestClaim(
        id: 'test-4',
        label: 'Meals missing receipt above USD 25 (USD 25.01)',
        claim: ClaimInput(
          category: 'Meals',
          amount: 25.01,
          currency: 'USD',
          hasReceipt: false,
          merchant: 'Cafe',
          description: 'No receipt attached',
        ),
        expectedDecision: 'REJECTED',
      ).toJson(),
      const TestClaim(
        id: 'test-5',
        label: 'Meals with alcohol/wine keyword',
        claim: ClaimInput(
          category: 'Meals',
          amount: 40.0,
          currency: 'USD',
          hasReceipt: true,
          merchant: 'Wine Bar',
          description: 'Client dinner with wine',
        ),
        expectedDecision: 'NEEDS_FINANCE_REVIEW',
      ).toJson(),
    ];

    final publishedSnapshot = {
      'version': 1,
      'name': 'CodeStorm Demo — Meals & Travel Policy',
      'companyName': 'Northstar Labs (Demo)',
      'currency': 'USD',
      'rules': seedRules,
      'unsupportedClauses': seedClauses,
      'publishedAt': DateTime.now().toUtc().toIso8601String(),
    };

    await session.db.unsafeExecute(
      '''
      INSERT INTO pp_policies (
        id, name, company_name, currency, status, version,
        draft_rules_json, draft_clauses_json, draft_tests_json,
        published_snapshot_json, published_at, created_at, updated_at
      ) VALUES (
        @id, @name, @companyName, @currency, 'published', 1,
        @rules, @clauses, @tests,
        @snapshot, NOW(), NOW(), NOW()
      )
      ''',
      parameters: QueryParameters.named({
        'id': 'demo-meals-travel',
        'name': 'CodeStorm Demo — Meals & Travel Policy',
        'companyName': 'Northstar Labs (Demo)',
        'currency': 'USD',
        'rules': jsonEncode(seedRules),
        'clauses': jsonEncode(seedClauses),
        'tests': jsonEncode(seedTests),
        'snapshot': jsonEncode(publishedSnapshot),
      }),
    );
  }

  _schemaInitialized = true;
}

Map<String, dynamic> _rowToPolicyMap(List<dynamic> row) {
  final publishedSnapshotRaw = row[9] as String?;
  final publishedAt = row[10];
  final createdAt = row[11];
  final updatedAt = row[12];
  return {
    'id': row[0] as String,
    'name': row[1] as String,
    'companyName': row[2] as String,
    'currency': row[3] as String,
    'status': row[4] as String,
    'version': (row[5] as num).toInt(),
    'rules': jsonDecode(row[6] as String),
    'unsupportedClauses': jsonDecode(row[7] as String),
    'testClaims': jsonDecode(row[8] as String),
    'publishedSnapshot':
        publishedSnapshotRaw == null ? null : jsonDecode(publishedSnapshotRaw),
    'publishedAt': publishedAt is DateTime ? publishedAt.toUtc().toIso8601String() : publishedAt?.toString(),
    'createdAt': createdAt is DateTime ? createdAt.toUtc().toIso8601String() : createdAt?.toString(),
    'updatedAt': updatedAt is DateTime ? updatedAt.toUtc().toIso8601String() : updatedAt?.toString(),
  };
}

const _policySelectColumns = '''
  id, name, company_name, currency, status, version,
  draft_rules_json, draft_clauses_json, draft_tests_json,
  published_snapshot_json, published_at, created_at, updated_at
''';

Future<List<Map<String, dynamic>>> listAllPolicies(Session session) async {
  await ensurePolicyProofSchema(session);
  final rows = await session.db.unsafeQuery(
    'SELECT $_policySelectColumns FROM pp_policies ORDER BY updated_at DESC',
  );
  return rows.map(_rowToPolicyMap).toList();
}

Future<List<Map<String, dynamic>>> listPublishedPolicies(Session session) async {
  await ensurePolicyProofSchema(session);
  final rows = await session.db.unsafeQuery('''
    SELECT $_policySelectColumns FROM pp_policies
    WHERE published_snapshot_json IS NOT NULL
    ORDER BY published_at DESC NULLS LAST, updated_at DESC
  ''');

  return rows.map((row) {
    final map = _rowToPolicyMap(row);
    final snapshot = map['publishedSnapshot'] as Map<String, dynamic>;
    return {
      'id': map['id'],
      'version': map['version'],
      'publishedAt': map['publishedAt'],
      'name': snapshot['name'],
      'companyName': snapshot['companyName'],
      'currency': snapshot['currency'],
      'rules': snapshot['rules'],
      'unsupportedClauses': snapshot['unsupportedClauses'],
    };
  }).toList();
}

Future<Map<String, dynamic>?> getPolicyById(Session session, String id) async {
  await ensurePolicyProofSchema(session);
  final rows = await session.db.unsafeQuery(
    'SELECT $_policySelectColumns FROM pp_policies WHERE id = @id LIMIT 1',
    parameters: QueryParameters.named({'id': id}),
  );
  if (rows.isEmpty) return null;
  return _rowToPolicyMap(rows.first);
}

Future<Map<String, dynamic>> createPolicyDraft(
  Session session, {
  required String name,
  required String companyName,
  required String currency,
  required List<CategoryRule> rules,
  required List<UnsupportedClause> unsupportedClauses,
  required List<TestClaim> testClaims,
}) async {
  await ensurePolicyProofSchema(session);
  final id = generateId('pol');
  await session.db.unsafeExecute(
    '''
    INSERT INTO pp_policies (
      id, name, company_name, currency, status, version,
      draft_rules_json, draft_clauses_json, draft_tests_json,
      created_at, updated_at
    ) VALUES (
      @id, @name, @companyName, @currency, 'draft', 0,
      @rules, @clauses, @tests,
      NOW(), NOW()
    )
    ''',
    parameters: QueryParameters.named({
      'id': id,
      'name': name.trim(),
      'companyName': companyName.trim(),
      'currency': currency.trim().toUpperCase(),
      'rules': jsonEncode(rules.map((r) => r.toJson()).toList()),
      'clauses': jsonEncode(unsupportedClauses.map((c) => c.toJson()).toList()),
      'tests': jsonEncode(testClaims.map((t) => t.toJson()).toList()),
    }),
  );
  return (await getPolicyById(session, id))!;
}

Future<Map<String, dynamic>?> updatePolicyDraft(
  Session session,
  String id, {
  required String name,
  required String companyName,
  required String currency,
  required List<CategoryRule> rules,
  required List<UnsupportedClause> unsupportedClauses,
  required List<TestClaim> testClaims,
}) async {
  await ensurePolicyProofSchema(session);
  final existing = await getPolicyById(session, id);
  if (existing == null) return null;

  await session.db.unsafeExecute(
    '''
    UPDATE pp_policies
    SET name = @name,
        company_name = @companyName,
        currency = @currency,
        draft_rules_json = @rules,
        draft_clauses_json = @clauses,
        draft_tests_json = @tests,
        updated_at = NOW()
    WHERE id = @id
    ''',
    parameters: QueryParameters.named({
      'id': id,
      'name': name.trim(),
      'companyName': companyName.trim(),
      'currency': currency.trim().toUpperCase(),
      'rules': jsonEncode(rules.map((r) => r.toJson()).toList()),
      'clauses': jsonEncode(unsupportedClauses.map((c) => c.toJson()).toList()),
      'tests': jsonEncode(testClaims.map((t) => t.toJson()).toList()),
    }),
  );
  return await getPolicyById(session, id);
}

Future<Map<String, dynamic>?> publishPolicy(Session session, String id) async {
  await ensurePolicyProofSchema(session);
  final existing = await getPolicyById(session, id);
  if (existing == null) return null;

  final nextVersion = (existing['version'] as int) + 1;
  final nowIso = DateTime.now().toUtc().toIso8601String();
  final snapshot = {
    'version': nextVersion,
    'name': existing['name'],
    'companyName': existing['companyName'],
    'currency': existing['currency'],
    'rules': existing['rules'],
    'unsupportedClauses': existing['unsupportedClauses'],
    'publishedAt': nowIso,
  };

  await session.db.unsafeExecute(
    '''
    UPDATE pp_policies
    SET status = 'published',
        version = @version,
        published_snapshot_json = @snapshot,
        published_at = NOW(),
        updated_at = NOW()
    WHERE id = @id
    ''',
    parameters: QueryParameters.named({
      'id': id,
      'version': nextVersion,
      'snapshot': jsonEncode(snapshot),
    }),
  );
  return await getPolicyById(session, id);
}

Future<bool> deletePolicyById(Session session, String id) async {
  await ensurePolicyProofSchema(session);
  final existing = await getPolicyById(session, id);
  if (existing == null) return false;
  await session.db.unsafeExecute(
    'DELETE FROM pp_claim_checks WHERE policy_id = @id',
    parameters: QueryParameters.named({'id': id}),
  );
  await session.db.unsafeExecute(
    'DELETE FROM pp_policies WHERE id = @id',
    parameters: QueryParameters.named({'id': id}),
  );
  return true;
}

Future<Map<String, dynamic>> recordClaimCheck(
  Session session, {
  required String policyId,
  required int policyVersion,
  required ClaimInput claim,
  required EvaluationResult result,
}) async {
  await ensurePolicyProofSchema(session);
  final checkId = generateId('chk');
  final nowIso = DateTime.now().toUtc().toIso8601String();
  await session.db.unsafeExecute(
    '''
    INSERT INTO pp_claim_checks (id, policy_id, policy_version, claim_json, result_json, created_at)
    VALUES (@id, @policyId, @policyVersion, @claimJson, @resultJson, NOW())
    ''',
    parameters: QueryParameters.named({
      'id': checkId,
      'policyId': policyId,
      'policyVersion': policyVersion,
      'claimJson': jsonEncode(claim.toJson()),
      'resultJson': jsonEncode(result.toJson()),
    }),
  );
  return {
    'id': checkId,
    'policyId': policyId,
    'policyVersion': policyVersion,
    'claim': claim.toJson(),
    'result': result.toJson(),
    'createdAt': nowIso,
  };
}

Future<List<Map<String, dynamic>>> listRecentClaimChecks(
  Session session,
  String policyId,
) async {
  await ensurePolicyProofSchema(session);
  final rows = await session.db.unsafeQuery(
    '''
    SELECT id, policy_id, policy_version, claim_json, result_json, created_at
    FROM pp_claim_checks
    WHERE policy_id = @policyId
    ORDER BY created_at DESC
    LIMIT 10
    ''',
    parameters: QueryParameters.named({'policyId': policyId}),
  );

  return rows.map((row) {
    final createdAt = row[5];
    return {
      'id': row[0] as String,
      'policyId': row[1] as String,
      'policyVersion': (row[2] as num).toInt(),
      'claim': jsonDecode(row[3] as String),
      'result': jsonDecode(row[4] as String),
      'createdAt': createdAt is DateTime ? createdAt.toUtc().toIso8601String() : createdAt?.toString(),
    };
  }).toList();
}
