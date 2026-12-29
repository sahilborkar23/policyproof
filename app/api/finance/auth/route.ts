import { NextResponse } from "next/server";
import { z } from "zod";
import {
  clearFinanceSessionCookie,
  isFinanceAuthenticated,
  setFinanceSessionCookie,
  verifyFinancePassword,
} from "@/lib/finance-auth";

const LoginSchema = z.object({
  password: z.string().min(1, "Password is required"),
});

export async function GET() {
  const authenticated = await isFinanceAuthenticated();
  return NextResponse.json({ authenticated });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = LoginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Password is required." },
        { status: 400 }
      );
    }

    if (!verifyFinancePassword(parsed.data.password)) {
      return NextResponse.json(
        { ok: false, error: "Invalid finance password." },
        { status: 401 }
      );
    }

    await setFinanceSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Login failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function DELETE() {
  await clearFinanceSessionCookie();
  return NextResponse.json({ ok: true });
}
