import Link from "next/link";
import AdvisorWorkspace from "@/components/AdvisorWorkspace";
import { DatabaseNotConfiguredError, ensureSchema, getSql } from "@/lib/db";
import type { WorkloadInput } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ScenarioDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const id = params.id?.trim();

  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT id, name, workload_json, created_at
      FROM scenarios
      WHERE id = ${id}
      LIMIT 1
    `;

    if (rows.length === 0) {
      return (
        <div className="card" style={{ textAlign: "center", padding: 48 }}>
          <h1 className="section-title" style={{ fontSize: "1.4rem" }}>
            Scenario not found
          </h1>
          <p className="section-sub" style={{ marginBottom: 18 }}>
            No saved scenario exists with ID <span className="mono">{id}</span>.
          </p>
          <Link href="/" className="btn btn-primary">
            Back to Advisor
          </Link>
        </div>
      );
    }

    const workload = rows[0].workload_json as WorkloadInput;
    return (
      <AdvisorWorkspace
        initialWorkload={workload}
        readOnly
        scenarioId={String(rows[0].id)}
        scenarioSharePath={`/scenario/${String(rows[0].id)}`}
      />
    );
  } catch (error) {
    const message =
      error instanceof DatabaseNotConfiguredError
        ? error.message
        : "Unable to load this scenario from the database right now.";
    return (
      <div className="card" style={{ padding: 36 }}>
        <h1 className="section-title">Database unavailable</h1>
        <p className="section-sub" style={{ marginBottom: 16 }}>
          {message}
        </p>
        <Link href="/" className="btn btn-primary">
          Back to Advisor
        </Link>
      </div>
    );
  }
}
