import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { DatabaseNotConfiguredError, ensureSchema, getSql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: { id: string } }
) {
  const id = context.params.id?.trim();
  if (!id || id.length > 64) {
    return NextResponse.json({ error: "Invalid scenario ID." }, { status: 400 });
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT s.id, s.name, s.workload_json, s.estimate_json, s.owner_id, s.created_at,
             u.name AS owner_name
      FROM scenarios s
      LEFT JOIN users u ON u.id = s.owner_id
      WHERE s.id = ${id}
      LIMIT 1
    `;

    if (rows.length === 0) {
      return NextResponse.json({ error: "Scenario not found." }, { status: 404 });
    }

    const row = rows[0];
    return NextResponse.json({
      id: String(row.id),
      name: String(row.name),
      workload: row.workload_json,
      estimate: row.estimate_json,
      ownerId: row.owner_id ? String(row.owner_id) : null,
      ownerName: row.owner_name ? String(row.owner_name) : null,
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    });
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("GET /api/scenarios/[id] failed:", error);
    return NextResponse.json({ error: "Failed to fetch scenario." }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: { id: string } }
) {
  const id = context.params.id?.trim();
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to delete scenarios." }, { status: 401 });
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`SELECT owner_id FROM scenarios WHERE id = ${id} LIMIT 1`;
    if (rows.length === 0) {
      return NextResponse.json({ error: "Scenario not found." }, { status: 404 });
    }

    const ownerId = rows[0].owner_id ? String(rows[0].owner_id) : null;
    if (user.role !== "evaluator" && ownerId !== user.id) {
      return NextResponse.json(
        { error: "You can only delete scenarios that belong to your account." },
        { status: 403 }
      );
    }

    await sql`DELETE FROM scenarios WHERE id = ${id}`;
    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("DELETE /api/scenarios/[id] failed:", error);
    return NextResponse.json({ error: "Failed to delete scenario." }, { status: 500 });
  }
}
