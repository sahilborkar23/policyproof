import fs from "node:fs";
import path from "node:path";

function loadEnvLocal(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const raw = fs.readFileSync(envPath, "utf8");
  const result: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    result[trimmed.slice(0, eqIndex).trim()] = trimmed.slice(eqIndex + 1).trim();
  }
  return result;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

interface PublicPolicy {
  id: string;
  name: string;
  companyName: string;
  currency: string;
  publishedVersion: number;
  publishedRules: Array<{
    id: string;
    category: string;
    maxAmount: number;
    receiptRequiredAbove: number | null;
    notes: string;
  }>;
  publishedUnsupportedClauses: Array<{
    id: string;
    title: string;
    triggerKeywords: string[];
    reason: string;
  }>;
  [key: string]: unknown;
}

interface CheckResponse {
  policyId: string;
  policyName: string;
  companyName: string;
  policyCurrency: string;
  policyVersion: number;
  result: {
    decision: "APPROVED" | "REJECTED" | "NEEDS_FINANCE_REVIEW";
    reason: string;
    matchedRuleId?: string;
    matchedClauseId?: string;
  };
  matchedRule: {
    category: string;
    maxAmount: number;
    receiptRequiredAbove: number | null;
    notes: string;
  } | null;
  matchedClause: {
    title: string;
    reason: string;
  } | null;
}

async function run() {
  const env = loadEnvLocal();
  const baseUrl = "http://localhost:3000";

  let passed = 0;
  async function step(name: string, fn: () => Promise<void>) {
    await fn();
    passed += 1;
    console.log(`[PASS] ${name}`);
  }

  await step("Public home page (/) returns HTTP 200 with PolicyProof hero", async () => {
    const res = await fetch(`${baseUrl}/`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const html = await res.text();
    assert(html.includes("PolicyProof"), "Missing PolicyProof brand text");
    assert(
      html.includes("Know where your expense stands."),
      "Missing hero headline on /"
    );
  });

  await step("Public checker page (/check) returns HTTP 200", async () => {
    const res = await fetch(`${baseUrl}/check`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const html = await res.text();
    assert(html.includes("PolicyProof"), "Missing PolicyProof brand text on /check");
  });

  let publishedPolicies: PublicPolicy[] = [];
  await step("GET /api/public/policies returns only published policies with Cache-Control: no-store and no draft fields", async () => {
    const res = await fetch(`${baseUrl}/api/public/policies`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const cc = res.headers.get("cache-control") ?? "";
    assert(cc.includes("no-store"), `Expected Cache-Control: no-store, got "${cc}"`);

    const body = (await res.json()) as { policies: PublicPolicy[] };
    assert(Array.isArray(body.policies) && body.policies.length >= 1, "Expected at least 1 published policy");
    publishedPolicies = body.policies;

    for (const p of publishedPolicies) {
      assert(!("draftRules" in p), `Draft field draftRules leaked in public policy ${p.id}`);
      assert(!("draftTestClaims" in p), `Draft field draftTestClaims leaked in public policy ${p.id}`);
      assert(!("draftUnsupportedClauses" in p), `Draft field draftUnsupportedClauses leaked in public policy ${p.id}`);
      assert(Array.isArray(p.publishedRules) && p.publishedRules.length >= 1, `Published policy ${p.id} has no publishedRules`);
    }
  });

  const targetPolicy =
    publishedPolicies.find(
      (p) =>
        p.publishedRules.some((r) => r.receiptRequiredAbove !== null && r.receiptRequiredAbove < r.maxAmount) &&
        p.publishedUnsupportedClauses.some((c) => c.triggerKeywords.length > 0)
    ) ?? publishedPolicies[0];

  const targetRule =
    targetPolicy.publishedRules.find(
      (r) => r.receiptRequiredAbove !== null && r.receiptRequiredAbove < r.maxAmount
    ) ?? targetPolicy.publishedRules[0];

  await step(`Direct policy route (/check/${targetPolicy.id}) returns HTTP 200`, async () => {
    const res = await fetch(`${baseUrl}/check/${targetPolicy.id}`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  await step("POST /api/public/policies/[id]/check returns APPROVED for compliant expense", async () => {
    const amount = Math.min(targetRule.maxAmount, Math.max(1, Number((targetRule.maxAmount * 0.5).toFixed(2))));
    const res = await fetch(`${baseUrl}/api/public/policies/${targetPolicy.id}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: targetRule.category,
        amount,
        currency: targetPolicy.currency,
        hasReceipt: true,
        merchant: "Blue Bottle Coffee",
        description: "Routine business expense within limit",
      }),
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const body = (await res.json()) as CheckResponse;
    assert(body.result.decision === "APPROVED", `Expected APPROVED, got ${body.result.decision}: ${body.result.reason}`);
    assert(body.matchedRule?.category === targetRule.category, "Expected matchedRule in response");
    assert(body.companyName === targetPolicy.companyName, "Expected companyName in response");
  });

  await step("POST /api/public/policies/[id]/check returns REJECTED when exceeding max limit", async () => {
    const amount = Number((targetRule.maxAmount + 25).toFixed(2));
    const res = await fetch(`${baseUrl}/api/public/policies/${targetPolicy.id}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: targetRule.category,
        amount,
        currency: targetPolicy.currency,
        hasReceipt: true,
        merchant: "Upscale Bistro",
        description: "Over-limit business expense",
      }),
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const body = (await res.json()) as CheckResponse;
    assert(body.result.decision === "REJECTED", `Expected REJECTED, got ${body.result.decision}: ${body.result.reason}`);
    assert(body.matchedRule?.category === targetRule.category, "Expected matchedRule in response");
  });

  if (targetRule.receiptRequiredAbove !== null && targetRule.receiptRequiredAbove < targetRule.maxAmount) {
    await step("POST /api/public/policies/[id]/check returns REJECTED when receipt is missing above threshold", async () => {
      const amount = Number(
        Math.min(targetRule.maxAmount, targetRule.receiptRequiredAbove! + 1).toFixed(2)
      );
      const res = await fetch(`${baseUrl}/api/public/policies/${targetPolicy.id}/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: targetRule.category,
          amount,
          currency: targetPolicy.currency,
          hasReceipt: false,
          merchant: "Corner Cafe",
          description: "Missing receipt above threshold",
        }),
      });
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      const body = (await res.json()) as CheckResponse;
      assert(body.result.decision === "REJECTED", `Expected REJECTED, got ${body.result.decision}: ${body.result.reason}`);
    });
  }

  await step("POST /api/public/policies/[id]/check returns NEEDS_FINANCE_REVIEW for uncovered category", async () => {
    const res = await fetch(`${baseUrl}/api/public/policies/${targetPolicy.id}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "Chartered Helicopter",
        amount: 45,
        currency: targetPolicy.currency,
        hasReceipt: true,
        merchant: "HeliJet",
        description: "Uncovered category test",
      }),
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const body = (await res.json()) as CheckResponse;
    assert(
      body.result.decision === "NEEDS_FINANCE_REVIEW",
      `Expected NEEDS_FINANCE_REVIEW, got ${body.result.decision}`
    );
  });

  await step("POST /api/public/policies/[id]/check returns NEEDS_FINANCE_REVIEW for foreign currency", async () => {
    const foreignCurrency = targetPolicy.currency === "USD" ? "EUR" : "USD";
    const res = await fetch(`${baseUrl}/api/public/policies/${targetPolicy.id}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: targetRule.category,
        amount: 15,
        currency: foreignCurrency,
        hasReceipt: true,
        merchant: "Paris Cafe",
        description: "Foreign currency expense",
      }),
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const body = (await res.json()) as CheckResponse;
    assert(
      body.result.decision === "NEEDS_FINANCE_REVIEW",
      `Expected NEEDS_FINANCE_REVIEW, got ${body.result.decision}`
    );
  });

  const targetClause = targetPolicy.publishedUnsupportedClauses.find(
    (c) => c.triggerKeywords.length > 0
  );
  if (targetClause) {
    await step("POST /api/public/policies/[id]/check returns NEEDS_FINANCE_REVIEW for unsupported clause keyword", async () => {
      const keyword = targetClause.triggerKeywords[0];
      const res = await fetch(`${baseUrl}/api/public/policies/${targetPolicy.id}/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: targetRule.category,
          amount: Math.min(10, targetRule.maxAmount),
          currency: targetPolicy.currency,
          hasReceipt: true,
          merchant: "Client Lounge",
          description: `Dinner with ${keyword} for visiting client`,
        }),
      });
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      const body = (await res.json()) as CheckResponse;
      assert(
        body.result.decision === "NEEDS_FINANCE_REVIEW",
        `Expected NEEDS_FINANCE_REVIEW, got ${body.result.decision}`
      );
      assert(body.matchedClause?.title === targetClause.title, "Expected matchedClause in response");
    });
  }

  await step("Input validation rejects malformed JSON (400), invalid payload (400), and invalid UUID (400)", async () => {
    const badJson = await fetch(`${baseUrl}/api/public/policies/${targetPolicy.id}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad-json",
    });
    assert(badJson.status === 400, `Expected 400 on malformed JSON, got ${badJson.status}`);

    const badPayload = await fetch(`${baseUrl}/api/public/policies/${targetPolicy.id}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: "", amount: -10, currency: "US", hasReceipt: true }),
    });
    assert(badPayload.status === 400, `Expected 400 on invalid claim, got ${badPayload.status}`);

    const badUuid = await fetch(`${baseUrl}/api/public/policies/not-a-uuid/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "Meals",
        amount: 20,
        currency: "USD",
        hasReceipt: true,
      }),
    });
    assert(badUuid.status === 400, `Expected 400 on invalid UUID, got ${badUuid.status}`);
  });

  if (env.FINANCE_ADMIN_PASSWORD) {
    await step("Unpublished draft policy is excluded from public listing and returns 404 on /check", async () => {
      const loginRes = await fetch(`${baseUrl}/api/finance/auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: env.FINANCE_ADMIN_PASSWORD }),
      });
      assert(loginRes.status === 200, `Finance login failed: ${loginRes.status}`);
      const cookie = (loginRes.headers.get("set-cookie") ?? "").split(";")[0];

      const listRes = await fetch(`${baseUrl}/api/finance/policies`, {
        headers: { Cookie: cookie },
      });
      const listBody = (await listRes.json()) as {
        policies: Array<{ id: string; status: string }>;
      };
      const draftPolicy = listBody.policies.find((p) => p.status === "draft");

      if (draftPolicy) {
        assert(
          !publishedPolicies.some((p) => p.id === draftPolicy.id),
          `Draft policy ${draftPolicy.id} leaked into GET /api/public/policies`
        );
        const checkDraftRes = await fetch(
          `${baseUrl}/api/public/policies/${draftPolicy.id}/check`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              category: "Meals",
              amount: 20,
              currency: "USD",
              hasReceipt: true,
            }),
          }
        );
        assert(
          checkDraftRes.status === 404,
          `Expected 404 for unpublished draft policy, got ${checkDraftRes.status}`
        );
      }

      await fetch(`${baseUrl}/api/finance/auth`, {
        method: "DELETE",
        headers: { Cookie: cookie },
      });
    });
  }

  console.log(`\nAll ${passed}/${passed} Milestone 6 public checker tests passed! (targetPolicy: ${targetPolicy.name})`);
}

run().catch((err) => {
  console.error("TEST FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
