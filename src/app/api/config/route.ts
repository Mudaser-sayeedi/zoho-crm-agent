/**
 * GET /api/config
 * Returns server-side env var defaults for the UI to pre-populate.
 * Does NOT expose the Gemini API key or MCP credentials — those stay backend-only.
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.0-flash",
  });
}
