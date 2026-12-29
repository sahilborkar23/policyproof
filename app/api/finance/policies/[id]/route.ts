import { NextResponse } from "next/server";
import { isFinanceAuthenticated } from "@/lib/finance-auth";
import { CreatePolicyInputSchema } from "@/lib/policy-types";
import {
  getPolicyByIdInDb,
  updatePolicyDraftInDb,
} from "@/lib/policy-store";
import { runTestSuite } from "@/lib/rule-engine";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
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
    const policy = await getPolicyByIdInDb(id);
    if (!policy) {
      return NextResponse.json({ error: "Policy not found." }, { status: 404 });
    }

    const draftTestSummary = runTestSuite({
      policyCurrency: policy.currency,
      rules: policy.draftRules,
      unsupportedClauses: policy.draftUnsupportedClauses,
      testClaims: policy.draftTestClaims,
    });

    return NextResponse.json({ policy, draftTestSummary });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load policy.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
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
    const body = await request.json();
    const parsed = CreatePolicyInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid policy draft.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const policy = await updatePolicyDraftInDb(id, parsed.data);
    if (!policy) {
      return NextResponse.json({ error: "Policy not found." }, { status: 404 });
    }

    const draftTestSummary = runTestSuite({
      policyCurrency: policy.currency,
      rules: policy.draftRules,
      unsupportedClauses: policy.draftUnsupportedClauses,
      testClaims: policy.draftTestClaims,
    });

    return NextResponse.json({ policy, draftTestSummary });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update policy.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
