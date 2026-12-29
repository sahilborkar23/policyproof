import { NextResponse } from "next/server";
import { ClaimInputSchema } from "@/lib/policy-types";
import {
  getPublishedPolicyByIdInDb,
  recordClaimSubmissionInDb,
} from "@/lib/policy-store";
import { evaluateClaim } from "@/lib/rule-engine";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
};

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: "Invalid policy ID." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Malformed JSON request body." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const publishedPolicy = await getPublishedPolicyByIdInDb(id);
    if (!publishedPolicy) {
      return NextResponse.json(
        { error: "Published policy not found. Ask Finance to publish it first." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const parsed = ClaimInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid expense claim input.",
          details: parsed.error.flatten(),
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const normalizedClaim = {
      ...parsed.data,
      currency: parsed.data.currency.trim().toUpperCase(),
    };

    const result = evaluateClaim({
      policyCurrency: publishedPolicy.currency,
      rules: publishedPolicy.publishedRules,
      unsupportedClauses: publishedPolicy.publishedUnsupportedClauses,
      claim: normalizedClaim,
    });

    await recordClaimSubmissionInDb({
      policyId: publishedPolicy.id,
      policyVersion: publishedPolicy.publishedVersion,
      claim: normalizedClaim,
      result,
    });

    const matchedRuleRecord = result.matchedRuleId
      ? publishedPolicy.publishedRules.find(
          (rule) => rule.id === result.matchedRuleId
        ) ?? null
      : null;

    const matchedClauseRecord = result.matchedClauseId
      ? publishedPolicy.publishedUnsupportedClauses.find(
          (clause) => clause.id === result.matchedClauseId
        ) ?? null
      : null;

    return NextResponse.json(
      {
        policyId: publishedPolicy.id,
        policyName: publishedPolicy.name,
        companyName: publishedPolicy.companyName,
        policyCurrency: publishedPolicy.currency,
        policyVersion: publishedPolicy.publishedVersion,
        result,
        matchedRule: matchedRuleRecord
          ? {
              category: matchedRuleRecord.category,
              maxAmount: matchedRuleRecord.maxAmount,
              receiptRequiredAbove: matchedRuleRecord.receiptRequiredAbove,
              notes: matchedRuleRecord.notes,
            }
          : null,
        matchedClause: matchedClauseRecord
          ? {
              title: matchedClauseRecord.title,
              reason: matchedClauseRecord.reason,
            }
          : null,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to evaluate your expense right now. Please try again." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
