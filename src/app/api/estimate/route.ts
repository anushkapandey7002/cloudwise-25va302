import { NextRequest, NextResponse } from "next/server";
import { estimateWorkload, validateWorkloadInput } from "@/lib/calculator";

export const dynamic = "force-dynamic";

/**
 * REST API: POST /api/estimate
 * Accepts workload JSON and returns full recommendation, monthly cost breakdown,
 * 24-hour elasticity simulation, mixed plan optimizer, and break-even analysis.
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body. Please send valid application/json." },
      { status: 400 }
    );
  }

  const parsed = validateWorkloadInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const estimate = estimateWorkload(parsed.data);
  return NextResponse.json(estimate, { status: 200 });
}

export async function GET() {
  return NextResponse.json(
    {
      message: "Send a POST request with workload JSON to calculate ABES Cloud costs.",
      exampleRequest: {
        name: "CampusBite Food Delivery",
        users: 250,
        trafficCurve: [
          30, 18, 12, 8, 8, 14, 28, 48, 72, 95, 130, 260,
          420, 380, 175, 110, 95, 145, 295, 490, 460, 310, 145, 68,
        ],
        storageGb: 220,
        dataOutGb: 850,
        osControlNeeded: false,
        dataOnCampus: false,
        context: "startup",
        vmSize: "auto",
      },
    },
    { status: 200 }
  );
}
