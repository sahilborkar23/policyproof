import 'dart:convert';
import 'package:serverpod/serverpod.dart';

import '../../rule_engine/policy_rule_engine.dart';

const _defaultPocPolicyCurrency = 'USD';
const _defaultPocRules = [
  CategoryRule(
    id: 'rule-meals',
    category: 'Meals',
    maxAmount: 75.0,
    receiptRequiredAbove: 25.0,
    notes: 'Standard meal cap for CodeStorm PoC',
  ),
  CategoryRule(
    id: 'rule-travel',
    category: 'Travel',
    maxAmount: 250.0,
    receiptRequiredAbove: 0.0,
    notes: 'Receipt always required for travel',
  ),
];

const _defaultPocClauses = [
  UnsupportedClause(
    id: 'clause-alcohol',
    title: 'Alcohol & Wine Review',
    triggerKeywords: ['alcohol', 'wine', 'beer', 'bar', 'liquor'],
    reason: 'Alcohol expenses require manual finance approval.',
  ),
];

class HealthApiRoute extends Route {
  HealthApiRoute() : super(methods: {Method.get});

  @override
  Future<Result> handleCall(Session session, Request request) async {
    return Response.ok(
      body: Body.fromString(
        jsonEncode({
          'ok': true,
          'service': 'policyproof-serverpod',
          'runtime': 'dart-serverpod',
          'stage': 'poc',
          'timestamp': DateTime.now().toUtc().toIso8601String(),
        }),
        mimeType: MimeType.json,
      ),
    );
  }
}

class EvaluateApiRoute extends Route {
  EvaluateApiRoute() : super(methods: {Method.post});

  @override
  Future<Result> handleCall(Session session, Request request) async {
    try {
      final rawBody = await request.readAsString();
      if (rawBody.trim().isEmpty) {
        return Response.badRequest(
          body: Body.fromString(
            jsonEncode({'error': 'Request body is required'}),
            mimeType: MimeType.json,
          ),
        );
      }

      final payload = jsonDecode(rawBody);
      if (payload is! Map<String, dynamic>) {
        return Response.badRequest(
          body: Body.fromString(
            jsonEncode({'error': 'JSON object payload expected'}),
            mimeType: MimeType.json,
          ),
        );
      }

      final claimMap = payload['claim'];
      if (claimMap is! Map<String, dynamic>) {
        return Response.badRequest(
          body: Body.fromString(
            jsonEncode({'error': 'Missing "claim" object in request body'}),
            mimeType: MimeType.json,
          ),
        );
      }

      final claim = ClaimInput.fromJson(claimMap);
      if (claim.category.isEmpty || claim.amount <= 0 || claim.currency.length != 3) {
        return Response.badRequest(
          body: Body.fromString(
            jsonEncode({
              'error':
                  'Invalid claim: category (non-empty), amount (> 0), and 3-letter currency are required.',
            }),
            mimeType: MimeType.json,
          ),
        );
      }

      final policyCurrency =
          (payload['policyCurrency'] as String? ?? _defaultPocPolicyCurrency).trim();

      final rules = payload['rules'] is List
          ? (payload['rules'] as List)
              .map((r) => CategoryRule.fromJson(r as Map<String, dynamic>))
              .toList()
          : _defaultPocRules;

      final clauses = payload['unsupportedClauses'] is List
          ? (payload['unsupportedClauses'] as List)
              .map((c) => UnsupportedClause.fromJson(c as Map<String, dynamic>))
              .toList()
          : _defaultPocClauses;

      final result = evaluateClaim(
        policyCurrency: policyCurrency,
        rules: rules,
        unsupportedClauses: clauses,
        claim: claim,
      );

      return Response.ok(
        body: Body.fromString(
          jsonEncode({
            ...result.toJson(),
            'evaluatedBy': 'serverpod-dart-engine',
          }),
          mimeType: MimeType.json,
        ),
      );
    } catch (e) {
      return Response.badRequest(
        body: Body.fromString(
          jsonEncode({'error': 'Invalid request payload: $e'}),
          mimeType: MimeType.json,
        ),
      );
    }
  }
}
