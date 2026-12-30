import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieOptions,
  hashPassword,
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
  const name = typeof body.name === "string" ? body.name.trim() : "";

  if (!email || !email.includes("@") || email.length > 120) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });
  }
  if (name.length < 2 || name.length > 60) {
    return NextResponse.json({ error: "Name must be between 2 and 60 characters." }, { status: 400 });
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const existing = await sql`SELECT id FROM users WHERE email = ${email} LIMIT 1`;
    if (existing.length > 0) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const id = "usr_" + crypto.randomBytes(6).toString("hex");
    const passwordHash = hashPassword(password);
    await sql`
      INSERT INTO users (id, email, name, password_hash, role)
      VALUES (${id}, ${email}, ${name}, ${passwordHash}, 'user')
    `;

    const user = { id, email, name, role: "user" as const };
    const token = createSessionToken(user);
    const res = NextResponse.json({ user }, { status: 201 });
    res.cookies.set(getSessionCookieOptions().name, token, getSessionCookieOptions());
    return res;
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("POST /api/auth/register failed:", error);
    return NextResponse.json({ error: "Registration failed. Check server configuration." }, { status: 500 });
  }
}
