import { getSupabaseAdmin } from "./supabase-admin";
import type {
  CategoryRule,
  ClaimInput,
  CreatePolicyInput,
  EvaluationResult,
  TestClaim,
  UnsupportedClause,
} from "./policy-types";

export interface PolicyRecord {
  id: string;
  name: string;
  companyName: string;
  currency: string;
  status: "draft" | "published";
  draftRules: CategoryRule[];
  draftUnsupportedClauses: UnsupportedClause[];
  draftTestClaims: TestClaim[];
  publishedRules: CategoryRule[] | null;
  publishedUnsupportedClauses: UnsupportedClause[] | null;
  publishedVersion: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublishedPolicyRecord {
  id: string;
  name: string;
  companyName: string;
  currency: string;
  publishedRules: CategoryRule[];
  publishedUnsupportedClauses: UnsupportedClause[];
  publishedVersion: number;
  publishedAt: string;
}

interface RawPolicyRow {
  id: string;
  name: string;
  company_name: string;
  currency: string;
  status: "draft" | "published";
  draft_rules: CategoryRule[];
  draft_unsupported_clauses: UnsupportedClause[];
  draft_test_claims: TestClaim[];
  published_rules: CategoryRule[] | null;
  published_unsupported_clauses: UnsupportedClause[] | null;
  published_version: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

function mapPolicyRow(row: RawPolicyRow): PolicyRecord {
  return {
    id: row.id,
    name: row.name,
    companyName: row.company_name,
    currency: row.currency,
    status: row.status,
    draftRules: row.draft_rules ?? [],
    draftUnsupportedClauses: row.draft_unsupported_clauses ?? [],
    draftTestClaims: row.draft_test_claims ?? [],
    publishedRules: row.published_rules ?? null,
    publishedUnsupportedClauses: row.published_unsupported_clauses ?? null,
    publishedVersion: row.published_version,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createPolicyInDb(
  input: CreatePolicyInput
): Promise<PolicyRecord> {
  const supabase = getSupabaseAdmin();
  const normalizedCurrency = input.currency.trim().toUpperCase();
  const normalizedTestClaims = input.testClaims.map((claim) => ({
    ...claim,
    currency: claim.currency.trim().toUpperCase(),
  }));

  const { data, error } = await supabase
    .from("policies")
    .insert({
      name: input.name,
      company_name: input.companyName,
      currency: normalizedCurrency,
      status: "draft",
      draft_rules: input.rules,
      draft_unsupported_clauses: input.unsupportedClauses,
      draft_test_claims: normalizedTestClaims,
      published_rules: null,
      published_unsupported_clauses: null,
      published_version: 0,
      published_at: null,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to create policy.");
  }

  return mapPolicyRow(data as RawPolicyRow);
}

export async function listPoliciesInDb(): Promise<PolicyRecord[]> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("policies")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as RawPolicyRow[]).map(mapPolicyRow);
}

export async function getPolicyByIdInDb(
  id: string
): Promise<PolicyRecord | null> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("policies")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? mapPolicyRow(data as RawPolicyRow) : null;
}

export async function updatePolicyDraftInDb(
  id: string,
  input: CreatePolicyInput
): Promise<PolicyRecord | null> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("policies")
    .update({
      name: input.name,
      company_name: input.companyName,
      currency: input.currency,
      draft_rules: input.rules,
      draft_unsupported_clauses: input.unsupportedClauses,
      draft_test_claims: input.testClaims,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? mapPolicyRow(data as RawPolicyRow) : null;
}

export async function publishPolicyInDb(
  id: string
): Promise<PolicyRecord | null> {
  const existing = await getPolicyByIdInDb(id);
  if (!existing) {
    return null;
  }

  const supabase = getSupabaseAdmin();
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from("policies")
    .update({
      status: "published",
      published_rules: existing.draftRules,
      published_unsupported_clauses: existing.draftUnsupportedClauses,
      published_version: existing.publishedVersion + 1,
      published_at: now,
      updated_at: now,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to publish policy.");
  }

  return mapPolicyRow(data as RawPolicyRow);
}

export async function listPublishedPoliciesInDb(): Promise<
  PublishedPolicyRecord[]
> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("policies")
    .select(
      "id, name, company_name, currency, published_rules, published_unsupported_clauses, published_version, published_at"
    )
    .eq("status", "published")
    .not("published_rules", "is", null)
    .order("published_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    companyName: row.company_name as string,
    currency: row.currency as string,
    publishedRules: (row.published_rules ?? []) as CategoryRule[],
    publishedUnsupportedClauses: (row.published_unsupported_clauses ??
      []) as UnsupportedClause[],
    publishedVersion: row.published_version as number,
    publishedAt: row.published_at as string,
  }));
}

export async function getPublishedPolicyByIdInDb(
  id: string
): Promise<PublishedPolicyRecord | null> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("policies")
    .select(
      "id, name, company_name, currency, published_rules, published_unsupported_clauses, published_version, published_at"
    )
    .eq("id", id)
    .eq("status", "published")
    .not("published_rules", "is", null)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) return null;

  return {
    id: data.id as string,
    name: data.name as string,
    companyName: data.company_name as string,
    currency: data.currency as string,
    publishedRules: (data.published_rules ?? []) as CategoryRule[],
    publishedUnsupportedClauses: (data.published_unsupported_clauses ??
      []) as UnsupportedClause[],
    publishedVersion: data.published_version as number,
    publishedAt: data.published_at as string,
  };
}

export async function recordClaimSubmissionInDb(params: {
  policyId: string;
  policyVersion: number;
  claim: ClaimInput;
  result: EvaluationResult;
}): Promise<void> {
  const supabase = getSupabaseAdmin();

  const { error } = await supabase.from("claim_submissions").insert({
    policy_id: params.policyId,
    policy_version: params.policyVersion,
    category: params.claim.category,
    amount: params.claim.amount,
    currency: params.claim.currency,
    has_receipt: params.claim.hasReceipt,
    merchant: params.claim.merchant ?? "",
    description: params.claim.description ?? "",
    decision: params.result.decision,
    reason: params.result.reason,
  });

  if (error) {
    throw new Error(error.message);
  }
}
