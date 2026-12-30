import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { estimateWorkload, validateWorkloadInput } from "@/lib/calculator";
import { getCurrentUser } from "@/lib/auth";
import { DatabaseNotConfiguredError, ensureSchema, getSql } from "@/lib/db";
import type { EstimateResponse, SavedScenario, WorkloadInput } from "@/lib/types";

export const dynamic = "force-dynamic";

function mapRow(row: Record<string, unknown>): SavedScenario {
  return {
    id: String(row.id),
    name: String(row.name),
    workload: row.workload_json as WorkloadInput,
    estimate: row.estimate_json as EstimateResponse,
    ownerId: row.owner_id ? String(row.owner_id) : null,
    ownerName: row.owner_name ? String(row.owner_name) : null,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export async function GET(request: NextRequest) {
  try {
    await ensureSchema();
    const sql = getSql();
    const mineOnly = request.nextUrl.searchParams.get("mine") === "true";
    const user = getCurrentUser();

    const rows = mineOnly && user
      ? await sql`
          SELECT s.id, s.name, s.workload_json, s.estimate_json, s.owner_id, s.created_at,
                 u.name AS owner_name
          FROM scenarios s
          LEFT JOIN users u ON u.id = s.owner_id
          WHERE s.owner_id = ${user.id}
          ORDER BY s.created_at DESC
          LIMIT 50
        `
      : await sql`
          SELECT s.id, s.name, s.workload_json, s.estimate_json, s.owner_id, s.created_at,
                 u.name AS owner_name
          FROM scenarios s
          LEFT JOIN users u ON u.id = s.owner_id
          ORDER BY s.created_at DESC
          LIMIT 50
        `;

    return NextResponse.json({ scenarios: rows.map(mapRow) });
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: error.message, scenarios: [] }, { status: 503 });
    }
    console.error("GET /api/scenarios failed:", error);
    return NextResponse.json({ error: "Failed to load saved scenarios." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = validateWorkloadInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const user = getCurrentUser();
    const estimate = estimateWorkload(parsed.data);
    const id = crypto.randomBytes(6).toString("base64url");
    const name = parsed.data.name;

    await sql`
      INSERT INTO scenarios (id, name, workload_json, estimate_json, owner_id)
      VALUES (
        ${id},
        ${name},
        ${JSON.stringify(parsed.data)}::jsonb,
        ${JSON.stringify(estimate)}::jsonb,
        ${user?.id ?? null}
      )
    `;

    return NextResponse.json(
      {
        id,
        shareUrl: `/scenario/${id}`,
        name,
        workload: parsed.data,
        estimate,
        ownerId: user?.id ?? null,
        ownerName: user?.name ?? null,
        createdAt: new Date().toISOString(),
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("POST /api/scenarios failed:", error);
    return NextResponse.json({ error: "Failed to save scenario to database." }, { status: 500 });
  }
}
