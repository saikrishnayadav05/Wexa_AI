import { withSession } from "./neo4j";
import type {
  BlastResult,
  DependencyKind,
  HealthStatus,
  ServiceLayer,
  ServiceSummary,
  ServiceTier,
  TopologyData,
} from "./types";

function toServiceLayer(value: unknown): ServiceLayer {
  const v = String(value);
  if (v === "edge" || v === "app" || v === "data" || v === "platform") return v;
  return "app";
}

function toServiceTier(value: unknown): ServiceTier {
  return String(value) === "critical" ? "critical" : "standard";
}

function toDependencyKind(value: unknown): DependencyKind {
  return String(value) === "async" ? "async" : "sync";
}

export async function checkHealth(): Promise<HealthStatus> {
  try {
    await withSession(async (session) => {
      await session.run("RETURN 1 AS ok");
    });
    return { ok: true, message: "Connected to CognoDB" };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Database unreachable";
    return { ok: false, message };
  }
}

export async function listServices(): Promise<ServiceSummary[]> {
  return withSession(async (session) => {
    const result = await session.run(`
      MATCH (s:Service)
      OPTIONAL MATCH (t:Team)-[:OWNS]->(s)
      RETURN s.id AS id, s.name AS name, s.layer AS layer, s.tier AS tier,
             s.description AS description, t.name AS teamName
      ORDER BY s.layer, s.name
    `);

    return result.records.map((record) => ({
      id: record.get("id") as string,
      name: record.get("name") as string,
      layer: toServiceLayer(record.get("layer")),
      tier: toServiceTier(record.get("tier")),
      description: (record.get("description") as string) ?? "",
      teamName: (record.get("teamName") as string) ?? "Unassigned",
    }));
  });
}

export async function getTopology(): Promise<TopologyData> {
  return withSession(async (session) => {
    const servicesResult = await session.run(`
      MATCH (s:Service)
      OPTIONAL MATCH (t:Team)-[:OWNS]->(s)
      RETURN s.id AS id, s.name AS name, s.layer AS layer, s.tier AS tier,
             s.description AS description, t.id AS teamId, t.name AS teamName
      ORDER BY s.layer, s.name
    `);

    const edgesResult = await session.run(`
      MATCH (a:Service)-[r:DEPENDS_ON]->(b:Service)
      RETURN a.id AS source, b.id AS target, r.kind AS kind
    `);

    return {
      services: servicesResult.records.map((record) => ({
        id: record.get("id") as string,
        name: record.get("name") as string,
        layer: toServiceLayer(record.get("layer")),
        tier: toServiceTier(record.get("tier")),
        description: (record.get("description") as string) ?? "",
        teamId: (record.get("teamId") as string) ?? "",
        teamName: (record.get("teamName") as string) ?? "Unassigned",
      })),
      edges: edgesResult.records.map((record) => ({
        id: `${record.get("source")}->${record.get("target")}`,
        source: record.get("source") as string,
        target: record.get("target") as string,
        kind: toDependencyKind(record.get("kind")),
      })),
    };
  });
}

export async function getBlastRadius(failedId: string): Promise<BlastResult | null> {
  return withSession(async (session) => {
    const failedResult = await session.run(
      `
      MATCH (failed:Service {id: $failedId})
      RETURN failed.id AS id, failed.name AS name, failed.layer AS layer,
             failed.tier AS tier, failed.description AS description
      `,
      { failedId },
    );

    if (failedResult.records.length === 0) return null;

    const failedRecord = failedResult.records[0];
    const failed = {
      id: failedRecord.get("id") as string,
      name: failedRecord.get("name") as string,
      layer: toServiceLayer(failedRecord.get("layer")),
      tier: toServiceTier(failedRecord.get("tier")),
      description: (failedRecord.get("description") as string) ?? "",
    };

    const pathsResult = await session.run(
      `
      MATCH path = (impacted:Service)-[:DEPENDS_ON*1..5]->(failed:Service {id: $failedId})
      WITH impacted, path, length(path) AS hops,
           [r IN relationships(path) | r.kind][0] AS firstKind
      OPTIONAL MATCH (t:Team)-[:OWNS]->(impacted)
      RETURN impacted.id AS id, impacted.name AS name, impacted.layer AS layer,
             hops, firstKind AS kind, t.name AS teamName
      ORDER BY hops, impacted.name
      `,
      { failedId },
    );

    const impactedMap = new Map<string, BlastResult["impacted"][number]>();
    for (const record of pathsResult.records) {
      const id = record.get("id") as string;
      const hops = Number(record.get("hops"));
      if (!impactedMap.has(id) || impactedMap.get(id)!.hops > hops) {
        impactedMap.set(id, {
          id,
          name: record.get("name") as string,
          layer: toServiceLayer(record.get("layer")),
          hops,
          kind: toDependencyKind(record.get("kind")),
          teamName: (record.get("teamName") as string) ?? "Unassigned",
        });
      }
    }

    const pathDetailsResult = await session.run(
      `
      MATCH path = (s:Service)-[:DEPENDS_ON*1..5]->(failed:Service {id: $failedId})
      RETURN [n IN nodes(path) | {id: n.id, name: n.name, layer: n.layer}] AS nodes,
             [r IN relationships(path) | r.kind] AS kinds,
             length(path) AS hops
      ORDER BY hops
      LIMIT 25
      `,
      { failedId },
    );

    const paths = pathDetailsResult.records.map((record) => ({
      nodes: (record.get("nodes") as Array<{ id: string; name: string; layer: string }>).map(
        (n) => ({
          id: n.id,
          name: n.name,
          layer: toServiceLayer(n.layer),
        }),
      ),
      kinds: (record.get("kinds") as string[]).map(toDependencyKind),
      hops: Number(record.get("hops")),
    }));

    const ownerResult = await session.run(
      `
      MATCH (failed:Service {id: $failedId})
      OPTIONAL MATCH (owner:Team)-[:OWNS]->(failed)
      OPTIONAL MATCH (pager:Person)-[:ON_CALL_FOR {shift: 'primary'}]->(owner)
      RETURN owner.id AS teamId, owner.name AS teamName, owner.slack AS slack,
             pager.id AS pagerId, pager.name AS pagerName, pager.role AS pagerRole,
             pager.handle AS pagerHandle
      LIMIT 1
      `,
      { failedId },
    );

    const ownerRecord = ownerResult.records[0];
    const owner = ownerRecord?.get("teamId")
      ? {
          id: ownerRecord.get("teamId") as string,
          name: ownerRecord.get("teamName") as string,
          slack: (ownerRecord.get("slack") as string) ?? "",
        }
      : null;

    const pager = ownerRecord?.get("pagerId")
      ? {
          id: ownerRecord.get("pagerId") as string,
          name: ownerRecord.get("pagerName") as string,
          role: (ownerRecord.get("pagerRole") as string) ?? "",
          handle: (ownerRecord.get("pagerHandle") as string) ?? "",
        }
      : null;

    const sharedFateResult = await session.run(
      `
      MATCH (a:Service)-[:DEPENDS_ON*1..3]->(shared:Service {id: $failedId})
      MATCH (b:Service)-[:DEPENDS_ON*1..3]->(shared)
      WHERE a.id < b.id
      RETURN a.id AS aId, a.name AS aName, a.layer AS aLayer,
             b.id AS bId, b.name AS bName, b.layer AS bLayer,
             shared.id AS sId, shared.name AS sName, shared.layer AS sLayer
      LIMIT 15
      `,
      { failedId },
    );

    const sharedFate = sharedFateResult.records.map((record) => ({
      serviceA: {
        id: record.get("aId") as string,
        name: record.get("aName") as string,
        layer: toServiceLayer(record.get("aLayer")),
      },
      serviceB: {
        id: record.get("bId") as string,
        name: record.get("bName") as string,
        layer: toServiceLayer(record.get("bLayer")),
      },
      shared: {
        id: record.get("sId") as string,
        name: record.get("sName") as string,
        layer: toServiceLayer(record.get("sLayer")),
      },
    }));

    const impacted = Array.from(impactedMap.values()).sort(
      (a, b) => a.hops - b.hops || a.name.localeCompare(b.name),
    );

    return {
      failed,
      impacted,
      paths,
      owner,
      pager,
      sharedFate,
      maxHops: impacted.reduce((max, s) => Math.max(max, s.hops), 0),
    };
  });
}
