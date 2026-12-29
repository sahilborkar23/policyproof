import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { CreatePolicyInputSchema } from "./policy-types";
import { createPolicyInDb } from "./policy-store";
import { runTestSuite } from "./rule-engine";
import {
  resolveAppBaseUrl,
  validateMcpOrigin,
  verifyMcpBearerToken,
} from "./mcp-auth";

const baseMcpHandler = createMcpHandler(
  (server) => {
    server.registerTool(
      "create_policy",
      {
        title: "Create Expense Policy Draft",
        description:
          "Validate and save a structured expense policy draft with category spending limits, receipt thresholds, unsupported clauses (routed to finance review), and boundary test claims. Runs deterministic rule checks and returns the Finance dashboard URL for review and publishing.",
        inputSchema: CreatePolicyInputSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      async (args, ctx) => {
        const parsed = CreatePolicyInputSchema.safeParse(args);
        if (!parsed.success) {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    error: "Invalid policy input.",
                    fieldErrors: parsed.error.flatten().fieldErrors,
                  },
                  null,
                  2
                ),
              },
            ],
          };
        }

        try {
          const policy = await createPolicyInDb(parsed.data);

          const testSummary = runTestSuite({
            policyCurrency: policy.currency,
            rules: policy.draftRules,
            unsupportedClauses: policy.draftUnsupportedClauses,
            testClaims: policy.draftTestClaims,
          });

          const baseUrl = resolveAppBaseUrl(ctx.http?.req);
          const financeUrl = `${baseUrl}/finance/${policy.id}`;
          const employeeCheckUrl = `${baseUrl}/check/${policy.id}`;

          const payload = {
            policyId: policy.id,
            name: policy.name,
            companyName: policy.companyName,
            currency: policy.currency,
            status: policy.status,
            financeUrl,
            employeeCheckUrl,
            note: "Policy saved as a draft. Open financeUrl to edit rules, rerun tests, and publish. employeeCheckUrl activates only after Finance publishes.",
            counts: {
              rules: policy.draftRules.length,
              unsupportedClauses: policy.draftUnsupportedClauses.length,
              testClaims: policy.draftTestClaims.length,
            },
            testSummary: {
              total: testSummary.total,
              passed: testSummary.passed,
              failed: testSummary.failed,
              results: testSummary.results.map((item) => ({
                id: item.testClaim.id,
                label: item.testClaim.label,
                expectedDecision: item.testClaim.expectedDecision,
                actualDecision: item.actual.decision,
                passed: item.passed,
                reason: item.actual.reason,
              })),
            },
          };

          return {
            structuredContent: payload,
            content: [
              {
                type: "text",
                text: JSON.stringify(payload, null, 2),
              },
            ],
          };
        } catch {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: "Unable to save the policy right now. Please try again later.",
              },
            ],
          };
        }
      }
    );
  },
  {
    serverInfo: {
      name: "policyproof",
      version: "1.0.0",
    },
    instructions:
      "PolicyProof MCP server. Use create_policy to save structured expense policy drafts (category limits, receipt thresholds, unsupported clauses, and boundary test claims) for Finance review and publishing.",
    maxSubscriptions: 0,
  }
);

const authenticatedMcpHandler = withMcpAuth(
  baseMcpHandler,
  verifyMcpBearerToken,
  {
    required: true,
  }
);

function withSecurityHeaders(
  response: Response,
  allowedOrigin: string | null
): Response {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  if (allowedOrigin) {
    headers.set("Access-Control-Allow-Origin", allowedOrigin);
    headers.set("Vary", "Origin");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function handleMcpRequest(req: Request): Promise<Response> {
  const originCheck = validateMcpOrigin(req);
  if (!originCheck.ok) {
    return new Response(
      JSON.stringify({
        error: "Forbidden: untrusted Origin header.",
      }),
      {
        status: 403,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const response = await authenticatedMcpHandler(req);
  return withSecurityHeaders(response, originCheck.origin);
}

export function handleMcpOptions(req: Request): Response {
  const originCheck = validateMcpOrigin(req);
  if (!originCheck.ok) {
    return new Response(null, { status: 403 });
  }

  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      "Authorization, Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id",
    "Access-Control-Max-Age": "600",
    "Cache-Control": "no-store",
  });

  if (originCheck.origin) {
    headers.set("Access-Control-Allow-Origin", originCheck.origin);
    headers.set("Vary", "Origin");
  }

  return new Response(null, { status: 204, headers });
}
