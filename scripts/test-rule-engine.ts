import { runTestSuite } from "../lib/rule-engine";
import { CreatePolicyInputSchema } from "../lib/policy-types";

const samplePolicy = CreatePolicyInputSchema.parse({
  name: "2026 Travel & Meals Policy",
  companyName: "Volopay Demo Co",
  currency: "USD",
  rules: [
    {
      id: "rule-meals",
      category: "Meals",
      maxAmount: 75,
      receiptRequiredAbove: 25,
      notes: "Daily meal allowance",
    },
    {
      id: "rule-software",
      category: "Software",
      maxAmount: 200,
      receiptRequiredAbove: 0,
      notes: "Receipt always required for software",
    },
    {
      id: "rule-local-transit",
      category: "Local Transit",
      maxAmount: 50,
      receiptRequiredAbove: null,
      notes: "No receipt required",
    },
  ],
  unsupportedClauses: [
    {
      id: "clause-alcohol",
      title: "Alcohol & Client Entertainment",
      triggerKeywords: ["alcohol", "bar", "wine", "beer"],
      reason: "Alcohol requires VP/Finance sign-off under company compliance.",
    },
  ],
  testClaims: [
    {
      id: "t1",
      label: "Meals at exact receipt boundary ($25.00, no receipt) -> APPROVED",
      category: "Meals",
      amount: 25,
      currency: "USD",
      hasReceipt: false,
      merchant: "Sweetgreen",
      description: "Team lunch",
      expectedDecision: "APPROVED",
    },
    {
      id: "t2",
      label: "Meals 1 cent over receipt boundary ($25.01, no receipt) -> REJECTED",
      category: "Meals",
      amount: 25.01,
      currency: "USD",
      hasReceipt: false,
      merchant: "Sweetgreen",
      description: "Team lunch",
      expectedDecision: "REJECTED",
    },
    {
      id: "t3",
      label: "Meals at exact max limit ($75.00, with receipt) -> APPROVED",
      category: "Meals",
      amount: 75,
      currency: "USD",
      hasReceipt: true,
      merchant: "Bistro",
      description: "Dinner during conference",
      expectedDecision: "APPROVED",
    },
    {
      id: "t4",
      label: "Meals 1 cent over max limit ($75.01, with receipt) -> REJECTED",
      category: "Meals",
      amount: 75.01,
      currency: "USD",
      hasReceipt: true,
      merchant: "Bistro",
      description: "Dinner during conference",
      expectedDecision: "REJECTED",
    },
    {
      id: "t5",
      label: "Software always requires receipt ($10.00, no receipt) -> REJECTED",
      category: "Software",
      amount: 10,
      currency: "USD",
      hasReceipt: false,
      merchant: "Figma",
      description: "Monthly plugin",
      expectedDecision: "REJECTED",
    },
    {
      id: "t6",
      label: "Local Transit never requires receipt ($40.00, no receipt) -> APPROVED",
      category: "Local Transit",
      amount: 40,
      currency: "USD",
      hasReceipt: false,
      merchant: "Uber",
      description: "Airport ride",
      expectedDecision: "APPROVED",
    },
    {
      id: "t7",
      label: "Unsupported clause trigger (wine at dinner) -> NEEDS_FINANCE_REVIEW",
      category: "Meals",
      amount: 45,
      currency: "USD",
      hasReceipt: true,
      merchant: "Steakhouse",
      description: "Client dinner with wine",
      expectedDecision: "NEEDS_FINANCE_REVIEW",
    },
    {
      id: "t8",
      label: "Uncovered category (Flights) -> NEEDS_FINANCE_REVIEW",
      category: "Flights",
      amount: 320,
      currency: "USD",
      hasReceipt: true,
      merchant: "Delta",
      description: "Domestic flight",
      expectedDecision: "NEEDS_FINANCE_REVIEW",
    },
    {
      id: "t9",
      label: "Foreign currency claim (EUR) -> NEEDS_FINANCE_REVIEW",
      category: "Meals",
      amount: 30,
      currency: "EUR",
      hasReceipt: true,
      merchant: "Cafe Paris",
      description: "Lunch in Paris",
      expectedDecision: "NEEDS_FINANCE_REVIEW",
    },
  ],
});

const summary = runTestSuite({
  policyCurrency: samplePolicy.currency,
  rules: samplePolicy.rules,
  unsupportedClauses: samplePolicy.unsupportedClauses,
  testClaims: samplePolicy.testClaims,
});

for (const item of summary.results) {
  const icon = item.passed ? "PASS" : "FAIL";
  console.log(`[${icon}] ${item.testClaim.label}`);
  console.log(`       Decision: ${item.actual.decision} | Reason: ${item.actual.reason}`);
}

console.log(`\nSummary: ${summary.passed}/${summary.total} passed.`);

if (summary.failed > 0) {
  process.exit(1);
}
