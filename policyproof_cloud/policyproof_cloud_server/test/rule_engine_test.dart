import 'package:policyproof_cloud_server/src/rule_engine/policy_rule_engine.dart';
import 'package:test/test.dart';

void main() {
  const rules = [
    CategoryRule(
      id: 'rule-meals',
      category: 'Meals',
      maxAmount: 75.0,
      receiptRequiredAbove: 25.0,
    ),
    CategoryRule(
      id: 'rule-travel',
      category: 'Travel',
      maxAmount: 250.0,
      receiptRequiredAbove: 0.0,
    ),
    CategoryRule(
      id: 'rule-misc',
      category: 'Supplies',
      maxAmount: 50.0,
      receiptRequiredAbove: null,
    ),
  ];

  const clauses = [
    UnsupportedClause(
      id: 'clause-alcohol',
      title: 'Alcohol & Wine Review',
      triggerKeywords: ['alcohol', 'wine'],
      reason: 'Requires manual finance approval.',
    ),
  ];

  test('exact receipt threshold without receipt is APPROVED', () {
    final res = evaluateClaim(
      policyCurrency: 'USD',
      rules: rules,
      unsupportedClauses: clauses,
      claim: const ClaimInput(
        category: 'Meals',
        amount: 25.0,
        currency: 'USD',
        hasReceipt: false,
      ),
    );
    expect(res.decision, 'APPROVED');
  });

  test('above receipt threshold without receipt is REJECTED', () {
    final res = evaluateClaim(
      policyCurrency: 'USD',
      rules: rules,
      unsupportedClauses: clauses,
      claim: const ClaimInput(
        category: 'Meals',
        amount: 25.01,
        currency: 'USD',
        hasReceipt: false,
      ),
    );
    expect(res.decision, 'REJECTED');
  });

  test('exact cap boundary with receipt is APPROVED', () {
    final res = evaluateClaim(
      policyCurrency: 'USD',
      rules: rules,
      unsupportedClauses: clauses,
      claim: const ClaimInput(
        category: 'Meals',
        amount: 75.0,
        currency: 'USD',
        hasReceipt: true,
      ),
    );
    expect(res.decision, 'APPROVED');
  });

  test('over cap boundary is REJECTED', () {
    final res = evaluateClaim(
      policyCurrency: 'USD',
      rules: rules,
      unsupportedClauses: clauses,
      claim: const ClaimInput(
        category: 'Meals',
        amount: 75.01,
        currency: 'USD',
        hasReceipt: true,
      ),
    );
    expect(res.decision, 'REJECTED');
  });

  test('always-required receipt (0 threshold) rejects missing receipt', () {
    final res = evaluateClaim(
      policyCurrency: 'USD',
      rules: rules,
      unsupportedClauses: clauses,
      claim: const ClaimInput(
        category: 'Travel',
        amount: 10.0,
        currency: 'USD',
        hasReceipt: false,
      ),
    );
    expect(res.decision, 'REJECTED');
  });

  test('null receipt threshold approves without receipt', () {
    final res = evaluateClaim(
      policyCurrency: 'USD',
      rules: rules,
      unsupportedClauses: clauses,
      claim: const ClaimInput(
        category: 'Supplies',
        amount: 50.0,
        currency: 'USD',
        hasReceipt: false,
      ),
    );
    expect(res.decision, 'APPROVED');
  });

  test('manual-review clause triggers NEEDS_FINANCE_REVIEW', () {
    final res = evaluateClaim(
      policyCurrency: 'USD',
      rules: rules,
      unsupportedClauses: clauses,
      claim: const ClaimInput(
        category: 'Meals',
        amount: 40.0,
        currency: 'USD',
        hasReceipt: true,
        description: 'Client dinner with wine',
      ),
    );
    expect(res.decision, 'NEEDS_FINANCE_REVIEW');
    expect(res.matchedClauseId, 'clause-alcohol');
  });

  test('currency mismatch triggers NEEDS_FINANCE_REVIEW', () {
    final res = evaluateClaim(
      policyCurrency: 'USD',
      rules: rules,
      unsupportedClauses: clauses,
      claim: const ClaimInput(
        category: 'Meals',
        amount: 20.0,
        currency: 'EUR',
        hasReceipt: true,
      ),
    );
    expect(res.decision, 'NEEDS_FINANCE_REVIEW');
  });

  test('uncovered category triggers NEEDS_FINANCE_REVIEW', () {
    final res = evaluateClaim(
      policyCurrency: 'USD',
      rules: rules,
      unsupportedClauses: clauses,
      claim: const ClaimInput(
        category: 'Software',
        amount: 20.0,
        currency: 'USD',
        hasReceipt: true,
      ),
    );
    expect(res.decision, 'NEEDS_FINANCE_REVIEW');
  });
}
