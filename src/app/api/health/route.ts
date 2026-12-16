import { NextResponse } from "next/server";
import { hasDatabaseConfigured } from "@/lib/db";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    aiConfigured:
      Boolean(process.env.GEMINI_API_KEY?.trim()) &&
      process.env.DISABLE_AI_INTAKE?.trim().toLowerCase() !== "true",
    dbConfigured: hasDatabaseConfigured(),
    emailConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
  });
}
