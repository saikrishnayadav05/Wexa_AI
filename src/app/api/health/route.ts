import { NextResponse } from "next/server";
import { checkHealth } from "@/lib/queries";

export async function GET() {
  const status = await checkHealth();
  return NextResponse.json(status, { status: status.ok ? 200 : 503 });
}
