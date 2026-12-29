import { NextResponse } from "next/server";
import { listPublishedPoliciesInDb } from "@/lib/policy-store";

export async function GET() {
  try {
    const policies = await listPublishedPoliciesInDb();
    return NextResponse.json(
      { policies },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load published policies right now." },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
