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
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    result[key] = value;
  }

  return result;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function parseMcpResponseBody(res: Response): Promise<Record<string, unknown>> {
  const contentType = res.headers.get("content-type") ?? "";
  const text = await res.text();

  if (contentType.includes("text/event-stream")) {
    const dataLines = text
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    assert(dataLines.length > 0, `Empty SSE response body: ${text}`);
    return JSON.parse(dataLines[dataLines.length - 1]) as Record<string, unknown>;
  }

  return JSON.parse(text) as Record<string, unknown>;
}

async function run() {
  const env = loadEnvLocal();
  const baseUrl = (process.env.MCP_TEST_BASE_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    ""
  );
  const mcpUrl = `${baseUrl}/api/mcp`;
  const mcpApiKey = env.MCP_API_KEY;
  const financePassword = env.FINANCE_ADMIN_PASSWORD;

  assert(mcpApiKey, "MCP_API_KEY must be set in .env.local");
  assert(financePassword, "FINANCE_ADMIN_PASSWORD must be set in .env.local");

  let passed = 0;
  async function step(name: string, fn: () => Promise<void>) {
    await fn();
    passed += 1;
    console.log(`[PASS] ${name}`);
  }

  // 1. Milestone 1 regression: /api/health
  await step("Milestone 1 regression: GET /api/health writes & reads Supabase", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const body = (await res.json()) as { ok?: boolean; totalRows?: number };
    assert(body.ok === true, "Expected ok: true from /api/health");
    assert((body.totalRows ?? 0) >= 1, "Expected totalRows >= 1");
  });

  // 2. Milestone 3 regression: Finance route rejects unauthenticated requests
  await step("Milestone 3 regression: GET /api/finance/policies blocks unauthenticated caller (401)", async () => {
    const res = await fetch(`${baseUrl}/api/finance/policies`);
    assert(res.status === 401, `Expected 401, got ${res.status}`);
  });

  // 3. MCP auth: Missing Authorization header -> 401
  await step("MCP security: missing Authorization header rejected (401)", async () => {
    const res = await fetch(mcpUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      }),
    });
    assert(res.status === 401, `Expected 401, got ${res.status}`);
  });

  // 4. MCP auth: Invalid Bearer token -> 401
  await step("MCP security: invalid Bearer token rejected (401)", async () => {
    const res = await fetch(mcpUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: "Bearer invalid-token-12345",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/list",
        params: {},
      }),
    });
    assert(res.status === 401, `Expected 401, got ${res.status}`);
  });

  // 5. MCP Origin protection: untrusted Origin header -> 403
  await step("MCP security: untrusted Origin header rejected (403)", async () => {
    const untrustedOrigin = `${"https"}://${"untrusted-origin.invalid"}`;
    const res = await fetch(mcpUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: `Bearer ${mcpApiKey}`,
        Origin: untrustedOrigin,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/list",
        params: {},
      }),
    });
    assert(res.status === 403, `Expected 403, got ${res.status}`);
  });

  const authHeaders = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    Authorization: `Bearer ${mcpApiKey}`,
  };

  // 6. MCP initialize
  await step("MCP protocol: initialize returns PolicyProof server info", async () => {
    const res = await fetch(mcpUrl, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 4,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "policyproof-test-client", version: "1.0.0" },
        },
      }),
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const body = await parseMcpResponseBody(res);
    const result = body.result as { serverInfo?: { name?: string } } | undefined;
    assert(
      result?.serverInfo?.name === "policyproof",
      `Unexpected initialize result: ${JSON.stringify(body)}`
    );
  });

  // 7. MCP tools/list discovery
  await step("MCP protocol: tools/list exposes create_policy with inputSchema", async () => {
    const res = await fetch(mcpUrl, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 5,
        method: "tools/list",
        params: {},
      }),
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const body = await parseMcpResponseBody(res);
    const result = body.result as {
      tools?: Array<{ name: string; inputSchema?: Record<string, unknown> }>;
    };
    const createPolicyTool = result?.tools?.find((t) => t.name === "create_policy");
    assert(createPolicyTool, "create_policy tool not found in tools/list");
    assert(
      createPolicyTool.inputSchema && createPolicyTool.inputSchema.type === "object",
      "create_policy inputSchema missing or invalid"
    );
  });

  // 8. MCP create_policy with invalid input -> rejected safely
  await step("MCP validation: create_policy rejects invalid input safely", async () => {
    const res = await fetch(mcpUrl, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 6,
        method: "tools/call",
        params: {
          name: "create_policy",
          arguments: {
            name: "",
            currency: "INVALID",
            rules: [],
          },
        },
      }),
    });
    assert(res.status === 200, `Expected JSON-RPC 200, got ${res.status}`);
    const body = await parseMcpResponseBody(res);
    const hasJsonRpcError = Boolean(body.error);
    const hasToolError = Boolean(
      (body.result as { isError?: boolean } | undefined)?.isError
    );
    assert(
      hasJsonRpcError || hasToolError,
      `Expected validation error for invalid input, got: ${JSON.stringify(body)}`
    );
  });

  // 9. MCP create_policy with valid input -> persists to Supabase & returns financeUrl + testSummary
  let createdPolicyId = "";
  await step("MCP tool call: create_policy saves draft to Supabase and evaluates test claims", async () => {
    const res = await fetch(mcpUrl, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 7,
        method: "tools/call",
        params: {
          name: "create_policy",
          arguments: {
            name: "MCP Automated Test Policy",
            companyName: "Volopay Demo Co",
            currency: "usd",
            rules: [
              {
                id: "rule-meals",
                category: "Meals",
                maxAmount: 75,
                receiptRequiredAbove: 25,
                notes: "Daily meal cap",
              },
            ],
            unsupportedClauses: [
              {
                id: "clause-alcohol",
                title: "Alcohol Review",
                triggerKeywords: ["wine", "alcohol"],
                reason: "Alcohol purchases require Finance approval.",
              },
            ],
            testClaims: [
              {
                id: "tc-1",
                label: "Lunch within limit without receipt ($25)",
                category: "Meals",
                amount: 25,
                currency: "USD",
                hasReceipt: false,
                merchant: "Cafe",
                description: "Team lunch",
                expectedDecision: "APPROVED",
              },
              {
                id: "tc-2",
                label: "Dinner over limit ($80)",
                category: "Meals",
                amount: 80,
                currency: "USD",
                hasReceipt: true,
                merchant: "Bistro",
                description: "Dinner",
                expectedDecision: "REJECTED",
              },
              {
                id: "tc-3",
                label: "Client dinner with wine ($45)",
                category: "Meals",
                amount: 45,
                currency: "USD",
                hasReceipt: true,
                merchant: "Steakhouse",
                description: "Client dinner with wine",
                expectedDecision: "NEEDS_FINANCE_REVIEW",
              },
            ],
          },
        },
      }),
    });
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    const body = await parseMcpResponseBody(res);
    const result = body.result as {
      isError?: boolean;
      content?: Array<{ type: string; text?: string }>;
      structuredContent?: {
        policyId: string;
        status: string;
        currency: string;
        financeUrl: string;
        testSummary: { total: number; passed: number; failed: number };
      };
    };

    assert(!result?.isError, `Unexpected tool error: ${JSON.stringify(body)}`);
    const payload =
      result.structuredContent ??
      (JSON.parse(result.content?.[0]?.text ?? "{}") as {
        policyId: string;
        status: string;
        currency: string;
        financeUrl: string;
        testSummary: { total: number; passed: number; failed: number };
      });

    assert(payload.policyId, "Missing policyId in tool response");
    assert(payload.status === "draft", `Expected status draft, got ${payload.status}`);
    assert(payload.currency === "USD", `Expected normalized currency USD, got ${payload.currency}`);
    assert(
      payload.financeUrl.endsWith(`/finance/${payload.policyId}`),
      `Unexpected financeUrl: ${payload.financeUrl}`
    );
    assert(
      payload.testSummary.total === 3 && payload.testSummary.passed === 3,
      `Expected 3/3 tests passed, got ${JSON.stringify(payload.testSummary)}`
    );

    createdPolicyId = payload.policyId;
  });

  // 10. Confirm unpublished MCP policy is NOT usable on public employee endpoint
  await step("Persistence & safety: public employee endpoint blocks unpublished MCP draft (404)", async () => {
    const res = await fetch(`${baseUrl}/api/public/policies/${createdPolicyId}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "Meals",
        amount: 20,
        currency: "USD",
        hasReceipt: false,
        merchant: "Cafe",
        description: "Lunch",
      }),
    });
    assert(res.status === 404, `Expected 404 for unpublished draft, got ${res.status}`);
  });

  // 11. Finance login, read persisted policy, publish, and verify public employee check
  await step("End-to-end persistence: Finance reads, publishes, and Employee evaluates MCP-created policy", async () => {
    const loginRes = await fetch(`${baseUrl}/api/finance/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: financePassword }),
    });
    assert(loginRes.status === 200, `Finance login failed: ${loginRes.status}`);
    const setCookie = loginRes.headers.get("set-cookie");
    assert(setCookie, "Missing Set-Cookie from Finance login");
    const cookieHeader = setCookie.split(";")[0];

    const getRes = await fetch(`${baseUrl}/api/finance/policies/${createdPolicyId}`, {
      headers: { Cookie: cookieHeader },
    });
    assert(getRes.status === 200, `Failed to read persisted policy: ${getRes.status}`);
    const getBody = (await getRes.json()) as {
      policy: { id: string; name: string; status: string };
    };
    assert(getBody.policy.id === createdPolicyId, "Persisted policy ID mismatch");
    assert(getBody.policy.name === "MCP Automated Test Policy", "Persisted policy name mismatch");

    const pubRes = await fetch(
      `${baseUrl}/api/finance/policies/${createdPolicyId}/publish`,
      {
        method: "POST",
        headers: { Cookie: cookieHeader },
      }
    );
    assert(pubRes.status === 200, `Failed to publish policy: ${pubRes.status}`);

    const checkRes = await fetch(
      `${baseUrl}/api/public/policies/${createdPolicyId}/check`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "Meals",
          amount: 45,
          currency: "USD",
          hasReceipt: true,
          merchant: "Steakhouse",
          description: "Client dinner with wine",
        }),
      }
    );
    assert(checkRes.status === 200, `Employee check failed: ${checkRes.status}`);
    const checkBody = (await checkRes.json()) as {
      result: { decision: string };
    };
    assert(
      checkBody.result.decision === "NEEDS_FINANCE_REVIEW",
      `Expected NEEDS_FINANCE_REVIEW, got ${checkBody.result.decision}`
    );
  });

  console.log(`\nAll ${passed}/${passed} Milestone 4 & regression checks passed! (Persisted policyId: ${createdPolicyId})`);
}

run().catch((err) => {
  console.error("TEST FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
