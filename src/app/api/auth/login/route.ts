import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieOptions,
  verifyPassword,
} from "@/lib/auth";
import { DatabaseNotConfiguredError, ensureSchema, getSql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT id, email, name, password_hash, role
      FROM users
      WHERE email = ${email}
      LIMIT 1
    `;

    if (rows.length === 0 || !verifyPassword(password, String(rows[0].password_hash))) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const user = {
      id: String(rows[0].id),
      email: String(rows[0].email),
      name: String(rows[0].name),
      role: (rows[0].role === "evaluator" ? "evaluator" : "user") as "user" | "evaluator",
    };
    const token = createSessionToken(user);
    const res = NextResponse.json({ user }, { status: 200 });
    res.cookies.set(getSessionCookieOptions().name, token, getSessionCookieOptions());
    return res;
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("POST /api/auth/login failed:", error);
    return NextResponse.json({ error: "Sign in failed. Check server configuration." }, { status: 500 });
  }
}
