import { NextResponse } from "next/server";
import { isFinanceAuthenticated } from "@/lib/finance-auth";
import { CreatePolicyInputSchema } from "@/lib/policy-types";
import { createPolicyInDb, listPoliciesInDb } from "@/lib/policy-store";
import { runTestSuite } from "@/lib/rule-engine";

export async function GET() {
  if (!(await isFinanceAuthenticated())) {
    return NextResponse.json(
      { error: "Unauthorized: finance login required." },
      { status: 401 }
    );
  }

  try {
    const policies = await listPoliciesInDb();
    return NextResponse.json({ policies });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load policies.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await isFinanceAuthenticated())) {
    return NextResponse.json(
      { error: "Unauthorized: finance login required." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = CreatePolicyInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid policy input.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const policy = await createPolicyInDb(parsed.data);
    const draftTestSummary = runTestSuite({
      policyCurrency: policy.currency,
      rules: policy.draftRules,
      unsupportedClauses: policy.draftUnsupportedClauses,
      testClaims: policy.draftTestClaims,
    });

    return NextResponse.json({ policy, draftTestSummary }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create policy.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

