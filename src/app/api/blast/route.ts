import { NextRequest, NextResponse } from "next/server";
import { isDatabaseError } from "@/lib/neo4j";
import { getBlastRadius } from "@/lib/queries";

export async function GET(request: NextRequest) {
  const failedId = request.nextUrl.searchParams.get("serviceId");

  if (!failedId) {
    return NextResponse.json({ error: "serviceId is required" }, { status: 400 });
  }

  try {
    const blast = await getBlastRadius(failedId);

    if (!blast) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }

    return NextResponse.json(blast);
  } catch (error) {
    if (isDatabaseError(error)) {
      return NextResponse.json(
        { error: "Database unreachable. Check CognoDB credentials and that the instance is running." },
        { status: 503 },
      );
    }
    throw error;
  }
}
