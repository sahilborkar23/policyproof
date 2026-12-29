import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();

    const { data: inserted, error: insertError } = await supabase
      .from("connection_checks")
      .insert({ message: "PolicyProof Milestone 1 connection check" })
      .select("id, message, created_at")
      .single();

    if (insertError) {
      return NextResponse.json(
        { ok: false, step: "insert", error: insertError.message },
        { status: 500 }
      );
    }

    const { data: recentRows, count, error: readError } = await supabase
      .from("connection_checks")
      .select("id, message, created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .limit(5);

    if (readError) {
      return NextResponse.json(
        { ok: false, step: "read", error: readError.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        inserted,
        totalRows: count ?? recentRows.length,
        recentRows,
      },
      { status: 200 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown server error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
