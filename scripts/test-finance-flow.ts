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

async function run() {
  const env = loadEnvLocal();
  const baseUrl = "http://localhost:3000";
  const password = env.FINANCE_ADMIN_PASSWORD;
  assert(password, "FINANCE_ADMIN_PASSWORD missing in .env.local");

  let passed = 0;
  async function step(name: string, fn: () => Promise<void>) {
    await fn();
    passed += 1;
    console.log(`[PASS] ${name}`);
  }

  await step("Route /finance renders HTTP 200", async () => {
    const res = await fetch(`${baseUrl}/finance`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const html = await res.text();
    assert(html.includes("PolicyProof"), "Expected PolicyProof branding in /finance HTML");
  });

  let cookieHeader = "";
  await step("Finance login succeeds and issues HttpOnly session cookie", async () => {
    const badRes = await fetch(`${baseUrl}/api/finance/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "wrong-password-check" }),
    });
    assert(badRes.status === 401, `Expected 401 on wrong password, got ${badRes.status}`);

    const res = await fetch(`${baseUrl}/api/finance/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    assert(res.status === 200, `Expected 200 on valid login, got ${res.status}`);
    const setCookie = res.headers.get("set-cookie");
    assert(setCookie && setCookie.toLowerCase().includes("httponly"), "Expected HttpOnly cookie");
    cookieHeader = setCookie.split(";")[0];
  });

  await step("Finance policy listing loads real Supabase policies", async () => {
    const res = await fetch(`${baseUrl}/api/finance/policies`, {
      headers: { Cookie: cookieHeader },
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const body = (await res.json()) as { policies: unknown[] };
    assert(Array.isArray(body.policies) && body.policies.length >= 1, "Expected >= 1 policy");
  });

  let policyId = "";
  await step("Create new draft policy via Finance API", async () => {
    const res = await fetch(`${baseUrl}/api/finance/policies`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader,
      },
      body: JSON.stringify({
        name: "Milestone 5 UI Verification Policy",
        companyName: "Volopay Demo Co",
        currency: "USD",
        rules: [
          {
            id: "r-meals",
            category: "Meals",
            maxAmount: 50,
            receiptRequiredAbove: 25,
            notes: "Initial meal cap",
          },
        ],
        unsupportedClauses: [
          {
            id: "c-alc",
            title: "Alcohol Review",
            triggerKeywords: ["wine", "alcohol"],
            reason: "Requires Finance review",
          },
        ],
        testClaims: [
          {
            id: "tc-1",
            label: "Dinner $60 (currently fails because limit is $50)",
            category: "Meals",
            amount: 60,
            currency: "USD",
            hasReceipt: true,
            merchant: "Bistro",
            description: "Team dinner",
            expectedDecision: "APPROVED",
          },
        ],
      }),
    });
    assert(res.status === 201, `Expected 201, got ${res.status}`);
    const body = (await res.json()) as {
      policy: { id: string };
      draftTestSummary: { failed: number };
    };
    assert(body.policy.id, "Missing policy id");
    assert(body.draftTestSummary.failed === 1, "Expected 1 failing test initially");
    policyId = body.policy.id;
  });

  await step("Route /finance/[id] renders HTTP 200 for created policy", async () => {
    const res = await fetch(`${baseUrl}/finance/${policyId}`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  await step("Publish is blocked (400) when draft test claims are failing", async () => {
    const res = await fetch(`${baseUrl}/api/finance/policies/${policyId}/publish`, {
      method: "POST",
      headers: { Cookie: cookieHeader },
    });
    assert(res.status === 400, `Expected 400 when tests fail, got ${res.status}`);
  });

  await step("Edit rule limit + add clause + save draft makes all tests pass", async () => {
    const res = await fetch(`${baseUrl}/api/finance/policies/${policyId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader,
      },
      body: JSON.stringify({
        name: "Milestone 5 UI Verification Policy (Updated)",
        companyName: "Volopay Demo Co",
        currency: "USD",
        rules: [
          {
            id: "r-meals",
            category: "Meals",
            maxAmount: 75,
            receiptRequiredAbove: 25,
            notes: "Raised meal cap to $75",
          },
        ],
        unsupportedClauses: [
          {
            id: "c-alc",
            title: "Alcohol Review",
            triggerKeywords: ["wine", "alcohol", "bar"],
            reason: "Requires Finance review",
          },
        ],
        testClaims: [
          {
            id: "tc-1",
            label: "Dinner $60 (now passes with $75 limit)",
            category: "Meals",
            amount: 60,
            currency: "USD",
            hasReceipt: true,
            merchant: "Bistro",
            description: "Team dinner",
            expectedDecision: "APPROVED",
          },
        ],
      }),
    });
    assert(res.status === 200, `Expected 200 on PUT, got ${res.status}`);
    const body = (await res.json()) as { draftTestSummary: { passed: number; failed: number } };
    assert(body.draftTestSummary.passed === 1 && body.draftTestSummary.failed === 0, "Expected 1/1 passing");
  });

  await step("Publish succeeds (200) once all tests pass and increments publishedVersion", async () => {
    const res = await fetch(`${baseUrl}/api/finance/policies/${policyId}/publish`, {
      method: "POST",
      headers: { Cookie: cookieHeader },
    });
    assert(res.status === 200, `Expected 200 on publish, got ${res.status}`);
    const body = (await res.json()) as {
      policy: { status: string; publishedVersion: number };
    };
    assert(body.policy.status === "published", "Expected status published");
    assert(body.policy.publishedVersion === 1, "Expected publishedVersion 1");
  });

  await step("Logout clears Finance session", async () => {
    const res = await fetch(`${baseUrl}/api/finance/auth`, {
      method: "DELETE",
      headers: { Cookie: cookieHeader },
    });
    assert(res.status === 200, `Expected 200 on logout, got ${res.status}`);
    const setCookie = res.headers.get("set-cookie") ?? "";
    assert(setCookie.includes("Max-Age=0"), "Expected cookie Max-Age=0 on logout");
  });

  console.log(`\nAll ${passed}/${passed} Milestone 5 Finance flow tests passed! (policyId: ${policyId})`);
}

run().catch((err) => {
  console.error("TEST FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
