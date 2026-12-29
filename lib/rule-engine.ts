import type {
  CategoryRule,
  ClaimInput,
  EvaluationResult,
  TestClaim,
  TestSuiteSummary,
  UnsupportedClause,
} from "./policy-types";

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function formatMoney(currency: string, amount: number): string {
  return `${currency.toUpperCase()} ${amount.toFixed(2)}`;
}

/**
 * Deterministic expense claim evaluator (zero AI).
 *
 * Evaluation order:
 * 1. Unsupported / manual-review clauses (keyword match against category, merchant, description)
 *    -> NEEDS_FINANCE_REVIEW
 * 2. Currency mismatch against policy currency
 *    -> NEEDS_FINANCE_REVIEW
 * 3. Category not found in policy rules
 *    -> NEEDS_FINANCE_REVIEW
 * 4. Amount strictly greater than category maxAmount (amount === maxAmount is allowed)
 *    -> REJECTED
 * 5. Receipt required (receiptRequiredAbove !== null && amount > receiptRequiredAbove) and missing
 *    -> REJECTED
 * 6. Otherwise
 *    -> APPROVED
 */
export function evaluateClaim(params: {
  policyCurrency: string;
  rules: CategoryRule[];
  unsupportedClauses: UnsupportedClause[];
  claim: ClaimInput;
}): EvaluationResult {
  const { policyCurrency, rules, unsupportedClauses, claim } = params;
  const normalizedPolicyCurrency = policyCurrency.trim().toUpperCase();
  const normalizedClaimCurrency = claim.currency.trim().toUpperCase();

  // 1. Check unsupported clauses first
  const searchableText = normalizeText(
    `${claim.category} ${claim.merchant ?? ""} ${claim.description ?? ""}`
  );

  for (const clause of unsupportedClauses) {
    const matchedKeyword = clause.triggerKeywords.find((kw) => {
      const normalizedKw = normalizeText(kw);
      return normalizedKw.length > 0 && searchableText.includes(normalizedKw);
    });

    if (matchedKeyword) {
      return {
        decision: "NEEDS_FINANCE_REVIEW",
        reason: `Flagged by "${clause.title}" (matched "${matchedKeyword}"): ${clause.reason}`,
        matchedRuleId: null,
        matchedClauseId: clause.id,
      };
    }
  }

  // 2. Check currency match
  if (normalizedClaimCurrency !== normalizedPolicyCurrency) {
    return {
      decision: "NEEDS_FINANCE_REVIEW",
      reason: `Claim currency (${normalizedClaimCurrency}) differs from policy currency (${normalizedPolicyCurrency}). Finance review required for FX conversion.`,
      matchedRuleId: null,
      matchedClauseId: null,
    };
  }

  // 3. Find matching category rule (case-insensitive)
  const normalizedClaimCategory = normalizeText(claim.category);
  const matchedRule = rules.find(
    (rule) => normalizeText(rule.category) === normalizedClaimCategory
  );

  if (!matchedRule) {
    return {
      decision: "NEEDS_FINANCE_REVIEW",
      reason: `Category "${claim.category}" is not covered by this policy. Routed to finance for manual review.`,
      matchedRuleId: null,
      matchedClauseId: null,
    };
  }

  // 4. Check category spending limit (inclusive boundary: amount === maxAmount is allowed)
  if (claim.amount > matchedRule.maxAmount) {
    return {
      decision: "REJECTED",
      reason: `Amount ${formatMoney(normalizedClaimCurrency, claim.amount)} exceeds the ${matchedRule.category} limit of ${formatMoney(normalizedPolicyCurrency, matchedRule.maxAmount)}.`,
      matchedRuleId: matchedRule.id,
      matchedClauseId: null,
    };
  }

  // 5. Check receipt requirement (strictly greater than threshold requires receipt)
  if (
    matchedRule.receiptRequiredAbove !== null &&
    claim.amount > matchedRule.receiptRequiredAbove &&
    !claim.hasReceipt
  ) {
    const thresholdText =
      matchedRule.receiptRequiredAbove === 0
        ? "all expenses"
        : `expenses over ${formatMoney(normalizedPolicyCurrency, matchedRule.receiptRequiredAbove)}`;

    return {
      decision: "REJECTED",
      reason: `Receipt is required for ${matchedRule.category} ${thresholdText}.`,
      matchedRuleId: matchedRule.id,
      matchedClauseId: null,
    };
  }

  // 6. Approved
  const receiptNote = claim.hasReceipt
    ? "receipt attached"
    : "no receipt required at this amount";

  return {
    decision: "APPROVED",
    reason: `Within the ${matchedRule.category} limit of ${formatMoney(normalizedPolicyCurrency, matchedRule.maxAmount)} (${receiptNote}).`,
    matchedRuleId: matchedRule.id,
    matchedClauseId: null,
  };
}

export function runTestSuite(params: {
  policyCurrency: string;
  rules: CategoryRule[];
  unsupportedClauses: UnsupportedClause[];
  testClaims: TestClaim[];
}): TestSuiteSummary {
  const results = params.testClaims.map((testClaim) => {
    const actual = evaluateClaim({
      policyCurrency: params.policyCurrency,
      rules: params.rules,
      unsupportedClauses: params.unsupportedClauses,
      claim: testClaim,
    });

    return {
      testClaim,
      actual,
      passed: actual.decision === testClaim.expectedDecision,
    };
  });

  const passed = results.filter((r) => r.passed).length;

  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    results,
  };
}
