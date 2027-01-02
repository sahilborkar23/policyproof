class CategoryRule {
  final String id;
  final String category;
  final double maxAmount;
  final double? receiptRequiredAbove;
  final String notes;

  const CategoryRule({
    required this.id,
    required this.category,
    required this.maxAmount,
    required this.receiptRequiredAbove,
    this.notes = '',
  });

  factory CategoryRule.fromJson(Map<String, dynamic> json) {
    final rawThreshold = json['receiptRequiredAbove'];
    return CategoryRule(
      id: (json['id'] as String? ?? '').trim(),
      category: (json['category'] as String? ?? '').trim(),
      maxAmount: (json['maxAmount'] as num).toDouble(),
      receiptRequiredAbove:
          rawThreshold == null ? null : (rawThreshold as num).toDouble(),
      notes: (json['notes'] as String? ?? '').trim(),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'category': category,
        'maxAmount': maxAmount,
        'receiptRequiredAbove': receiptRequiredAbove,
        'notes': notes,
      };
}

class UnsupportedClause {
  final String id;
  final String title;
  final List<String> triggerKeywords;
  final String reason;

  const UnsupportedClause({
    required this.id,
    required this.title,
    required this.triggerKeywords,
    required this.reason,
  });

  factory UnsupportedClause.fromJson(Map<String, dynamic> json) {
    final rawKeywords = (json['triggerKeywords'] as List<dynamic>? ?? const []);
    return UnsupportedClause(
      id: (json['id'] as String? ?? '').trim(),
      title: (json['title'] as String? ?? '').trim(),
      triggerKeywords: rawKeywords
          .map((kw) => kw.toString().trim())
          .where((s) => s.isNotEmpty)
          .toList(),
      reason: (json['reason'] as String? ?? '').trim(),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': title,
        'triggerKeywords': triggerKeywords,
        'reason': reason,
      };
}

class ClaimInput {
  final String category;
  final double amount;
  final String currency;
  final bool hasReceipt;
  final String merchant;
  final String description;

  const ClaimInput({
    required this.category,
    required this.amount,
    required this.currency,
    required this.hasReceipt,
    this.merchant = '',
    this.description = '',
  });

  factory ClaimInput.fromJson(Map<String, dynamic> json) {
    return ClaimInput(
      category: (json['category'] as String? ?? '').trim(),
      amount: (json['amount'] as num).toDouble(),
      currency: (json['currency'] as String? ?? '').trim(),
      hasReceipt: json['hasReceipt'] as bool? ?? false,
      merchant: (json['merchant'] as String? ?? '').trim(),
      description: (json['description'] as String? ?? '').trim(),
    );
  }

  Map<String, dynamic> toJson() => {
        'category': category,
        'amount': amount,
        'currency': currency,
        'hasReceipt': hasReceipt,
        'merchant': merchant,
        'description': description,
      };
}

class TestClaim {
  final String id;
  final String label;
  final ClaimInput claim;
  final String expectedDecision;

  const TestClaim({
    required this.id,
    required this.label,
    required this.claim,
    required this.expectedDecision,
  });

  factory TestClaim.fromJson(Map<String, dynamic> json) {
    return TestClaim(
      id: (json['id'] as String? ?? '').trim(),
      label: (json['label'] as String? ?? '').trim(),
      claim: ClaimInput.fromJson(json),
      expectedDecision:
          (json['expectedDecision'] as String? ?? 'APPROVED').trim(),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'label': label,
        ...claim.toJson(),
        'expectedDecision': expectedDecision,
      };
}

class EvaluationResult {
  final String decision; // APPROVED | REJECTED | NEEDS_FINANCE_REVIEW
  final String reason;
  final String? matchedRuleId;
  final String? matchedClauseId;

  const EvaluationResult({
    required this.decision,
    required this.reason,
    required this.matchedRuleId,
    required this.matchedClauseId,
  });

  Map<String, dynamic> toJson() => {
        'decision': decision,
        'reason': reason,
        'matchedRuleId': matchedRuleId,
        'matchedClauseId': matchedClauseId,
      };
}

class TestCaseResult {
  final TestClaim testClaim;
  final EvaluationResult actual;
  final bool passed;

  const TestCaseResult({
    required this.testClaim,
    required this.actual,
    required this.passed,
  });

  Map<String, dynamic> toJson() => {
        'testClaim': testClaim.toJson(),
        'actual': actual.toJson(),
        'passed': passed,
      };
}

class TestSuiteSummary {
  final int total;
  final int passed;
  final int failed;
  final List<TestCaseResult> results;

  const TestSuiteSummary({
    required this.total,
    required this.passed,
    required this.failed,
    required this.results,
  });

  Map<String, dynamic> toJson() => {
        'total': total,
        'passed': passed,
        'failed': failed,
        'results': results.map((r) => r.toJson()).toList(),
      };
}

String _normalizeText(String value) => value.trim().toLowerCase();

String _formatMoney(String currency, double amount) =>
    '${currency.toUpperCase()} ${amount.toStringAsFixed(2)}';

/// Deterministic 4-gate expense claim evaluator (zero AI).
/// 1-to-1 Dart port of PolicyProof's lib/rule-engine.ts.
EvaluationResult evaluateClaim({
  required String policyCurrency,
  required List<CategoryRule> rules,
  required List<UnsupportedClause> unsupportedClauses,
  required ClaimInput claim,
}) {
  final normalizedPolicyCurrency = policyCurrency.trim().toUpperCase();
  final normalizedClaimCurrency = claim.currency.trim().toUpperCase();

  // 1. Check unsupported / manual-review clauses first
  final searchableText = _normalizeText(
    '${claim.category} ${claim.merchant} ${claim.description}',
  );

  for (final clause in unsupportedClauses) {
    String? matchedKeyword;
    for (final kw in clause.triggerKeywords) {
      final normalizedKw = _normalizeText(kw);
      if (normalizedKw.isNotEmpty && searchableText.contains(normalizedKw)) {
        matchedKeyword = kw;
        break;
      }
    }

    if (matchedKeyword != null) {
      return EvaluationResult(
        decision: 'NEEDS_FINANCE_REVIEW',
        reason:
            'Flagged by "${clause.title}" (matched "$matchedKeyword"): ${clause.reason}',
        matchedRuleId: null,
        matchedClauseId: clause.id,
      );
    }
  }

  // 2. Check currency match
  if (normalizedClaimCurrency != normalizedPolicyCurrency) {
    return EvaluationResult(
      decision: 'NEEDS_FINANCE_REVIEW',
      reason:
          'Claim currency ($normalizedClaimCurrency) differs from policy currency ($normalizedPolicyCurrency). Finance review required for FX conversion.',
      matchedRuleId: null,
      matchedClauseId: null,
    );
  }

  // 3. Find matching category rule (case-insensitive)
  final normalizedClaimCategory = _normalizeText(claim.category);
  CategoryRule? matchedRule;
  for (final rule in rules) {
    if (_normalizeText(rule.category) == normalizedClaimCategory) {
      matchedRule = rule;
      break;
    }
  }

  if (matchedRule == null) {
    return EvaluationResult(
      decision: 'NEEDS_FINANCE_REVIEW',
      reason:
          'Category "${claim.category}" is not covered by this policy. Routed to finance for manual review.',
      matchedRuleId: null,
      matchedClauseId: null,
    );
  }

  // 4. Check category spending limit (inclusive boundary: amount == maxAmount is allowed)
  if (claim.amount > matchedRule.maxAmount) {
    return EvaluationResult(
      decision: 'REJECTED',
      reason:
          'Amount ${_formatMoney(normalizedClaimCurrency, claim.amount)} exceeds the ${matchedRule.category} limit of ${_formatMoney(normalizedPolicyCurrency, matchedRule.maxAmount)}.',
      matchedRuleId: matchedRule.id,
      matchedClauseId: null,
    );
  }

  // 5. Check receipt requirement (strictly greater than threshold requires receipt)
  final threshold = matchedRule.receiptRequiredAbove;
  if (threshold != null && claim.amount > threshold && !claim.hasReceipt) {
    final thresholdText = threshold == 0
        ? 'all expenses'
        : 'expenses over ${_formatMoney(normalizedPolicyCurrency, threshold)}';

    return EvaluationResult(
      decision: 'REJECTED',
      reason: 'Receipt is required for ${matchedRule.category} $thresholdText.',
      matchedRuleId: matchedRule.id,
      matchedClauseId: null,
    );
  }

  // 6. Approved
  final receiptNote = claim.hasReceipt
      ? 'receipt attached'
      : 'no receipt required at this amount';

  return EvaluationResult(
    decision: 'APPROVED',
    reason:
        'Within the ${matchedRule.category} limit of ${_formatMoney(normalizedPolicyCurrency, matchedRule.maxAmount)} ($receiptNote).',
    matchedRuleId: matchedRule.id,
    matchedClauseId: null,
  );
}

TestSuiteSummary runTestSuite({
  required String policyCurrency,
  required List<CategoryRule> rules,
  required List<UnsupportedClause> unsupportedClauses,
  required List<TestClaim> testClaims,
}) {
  final results = testClaims.map((testClaim) {
    final actual = evaluateClaim(
      policyCurrency: policyCurrency,
      rules: rules,
      unsupportedClauses: unsupportedClauses,
      claim: testClaim.claim,
    );
    return TestCaseResult(
      testClaim: testClaim,
      actual: actual,
      passed: actual.decision == testClaim.expectedDecision,
    );
  }).toList();

  final passedCount = results.where((r) => r.passed).length;
  return TestSuiteSummary(
    total: results.length,
    passed: passedCount,
    failed: results.length - passedCount,
    results: results,
  );
}
