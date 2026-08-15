import { NextResponse } from "next/server";
import { isDatabaseError } from "@/lib/neo4j";
import { getTopology, listServices } from "@/lib/queries";

export async function GET() {
  try {
    const [services, topology] = await Promise.all([
      listServices(),
      getTopology(),
    ]);
    return NextResponse.json({ services, topology });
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
