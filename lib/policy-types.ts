import { z } from "zod";

export const DecisionSchema = z.enum([
  "APPROVED",
  "REJECTED",
  "NEEDS_FINANCE_REVIEW",
]);

export type Decision = z.infer<typeof DecisionSchema>;

const CurrencyCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{3}$/, "Currency must be a 3-letter ISO code (e.g. USD)")
  .describe("3-letter ISO currency code such as USD, EUR, SGD, or INR");

export const CategoryRuleSchema = z.object({
  id: z.string().trim().min(1).describe("Unique identifier for this rule (e.g. rule-meals)"),
  category: z.string().trim().min(1, "Category name is required").describe("Expense category name (e.g. Meals, Lodging, Software)"),
  maxAmount: z
    .number()
    .positive("Max amount must be greater than 0")
    .describe("Maximum allowed expense amount (inclusive boundary)"),
  /**
   * Receipt threshold rule:
   * - null: receipt never required
   * - 0: receipt always required (for any amount > 0)
   * - N (> 0): receipt required when claim amount is strictly greater than N
   */
  receiptRequiredAbove: z
    .number()
    .min(0)
    .nullable()
    .describe(
      "Receipt threshold: null = never required, 0 = always required, N > 0 = required when amount > N"
    ),
  notes: z.string().trim().optional().default("").describe("Optional human-readable policy notes"),
});

export type CategoryRule = z.infer<typeof CategoryRuleSchema>;

export const UnsupportedClauseSchema = z.object({
  id: z.string().trim().min(1).describe("Unique identifier for this clause (e.g. clause-alcohol)"),
  title: z.string().trim().min(1, "Clause title is required").describe("Short clause title"),
  triggerKeywords: z
    .array(z.string().trim().min(1))
    .min(1, "At least one trigger keyword is required")
    .describe("Case-insensitive keywords that route matching claims to finance review"),
  reason: z
    .string()
    .trim()
    .min(1, "Reason is required")
    .describe("Explanation shown when a claim is routed to finance review"),
});

export type UnsupportedClause = z.infer<typeof UnsupportedClauseSchema>;

export const ClaimInputSchema = z.object({
  category: z.string().trim().min(1, "Category is required").describe("Expense category"),
  amount: z.number().positive("Amount must be greater than 0").describe("Claim amount"),
  currency: CurrencyCodeSchema,
  hasReceipt: z.boolean().describe("Whether a receipt is attached"),
  merchant: z.string().trim().optional().default("").describe("Merchant or vendor name"),
  description: z.string().trim().optional().default("").describe("Expense description"),
});

export type ClaimInput = z.infer<typeof ClaimInputSchema>;

export const TestClaimSchema = ClaimInputSchema.extend({
  id: z.string().trim().min(1).describe("Unique identifier for this test claim (e.g. test-1)"),
  label: z.string().trim().min(1, "Test label is required").describe("Short description of the test scenario"),
  expectedDecision: DecisionSchema.describe("Expected deterministic outcome: APPROVED, REJECTED, or NEEDS_FINANCE_REVIEW"),
});

export type TestClaim = z.infer<typeof TestClaimSchema>;

export const CreatePolicyInputSchema = z.object({
  name: z.string().trim().min(1, "Policy name is required").describe("Expense policy title"),
  companyName: z
    .string()
    .trim()
    .min(1)
    .optional()
    .default("Acme Corp")
    .describe("Company name for this policy"),
  currency: CurrencyCodeSchema.default("USD"),
  rules: z
    .array(CategoryRuleSchema)
    .min(1, "At least one category rule is required")
    .describe("Structured category spending limits and receipt thresholds"),
  unsupportedClauses: z
    .array(UnsupportedClauseSchema)
    .optional()
    .default([])
    .describe("Clauses that cannot be auto-approved and must route to finance review"),
  testClaims: z
    .array(TestClaimSchema)
    .optional()
    .default([])
    .describe("Boundary and scenario test claims to verify the policy before publishing"),
});

export type CreatePolicyInput = z.infer<typeof CreatePolicyInputSchema>;

export interface EvaluationResult {
  decision: Decision;
  reason: string;
  matchedRuleId: string | null;
  matchedClauseId: string | null;
}

export interface TestCaseResult {
  testClaim: TestClaim;
  actual: EvaluationResult;
  passed: boolean;
}

export interface TestSuiteSummary {
  total: number;
  passed: number;
  failed: number;
  results: TestCaseResult[];
}
