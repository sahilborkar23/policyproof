import { NextResponse } from "next/server";
import { isFinanceAuthenticated } from "@/lib/finance-auth";
import { getPolicyByIdInDb, publishPolicyInDb } from "@/lib/policy-store";
import { runTestSuite } from "@/lib/rule-engine";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isFinanceAuthenticated())) {
    return NextResponse.json(
      { error: "Unauthorized: finance login required." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid policy ID." }, { status: 400 });
  }

  try {
    const existing = await getPolicyByIdInDb(id);
    if (!existing) {
      return NextResponse.json({ error: "Policy not found." }, { status: 404 });
    }

    if (existing.draftRules.length === 0) {
      return NextResponse.json(
        { error: "Cannot publish a policy without at least one category rule." },
        { status: 400 }
      );
    }

    const summary = runTestSuite({
      policyCurrency: existing.currency,
      rules: existing.draftRules,
      unsupportedClauses: existing.draftUnsupportedClauses,
      testClaims: existing.draftTestClaims,
    });

    if (summary.failed > 0) {
      return NextResponse.json(
        {
          error: `Cannot publish: ${summary.failed} of ${summary.total} test claim(s) failed. Fix the rules or tests before publishing.`,
          testSummary: summary,
        },
        { status: 400 }
      );
    }

    const policy = await publishPolicyInDb(id);
    return NextResponse.json({ policy, draftTestSummary: summary });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to publish policy.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
