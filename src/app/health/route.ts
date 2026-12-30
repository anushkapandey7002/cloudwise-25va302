import { NextResponse } from "next/server";
import { PROJECT_INFO } from "@/lib/config";

export const dynamic = "force-dynamic";

/**
 * Mandatory hackathon health check endpoint.
 * Format required by Page 2:
 *   { "roll_no": "2300320100147", "problem": 2, "commit": "a1b2c3d" }
 */
export async function GET() {
  const commit = (
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GIT_COMMIT ||
    process.env.NEXT_PUBLIC_APP_COMMIT ||
    "dev"
  ).slice(0, 7);

  return NextResponse.json(
    {
      roll_no: PROJECT_INFO.rollNo,
      problem: PROJECT_INFO.problemNumber,
      commit,
    },
    { status: 200 }
  );
}
