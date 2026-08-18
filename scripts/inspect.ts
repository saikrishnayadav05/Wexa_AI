import { config } from "dotenv";
import { closeDriver, getDriver, withSession } from "../src/lib/neo4j";

config({ path: ".env.local" });

async function inspect() {
  console.log("Connecting to CognoDB...\n");
  await getDriver().verifyConnectivity();

  const counts = await withSession(async (session) => {
    const result = await session.run(`
      MATCH (s:Service) WITH count(s) AS services
      MATCH (t:Team) WITH services, count(t) AS teams
      MATCH (p:Person) WITH services, teams, count(p) AS people
      MATCH ()-[d:DEPENDS_ON]->() WITH services, teams, people, count(d) AS deps
      MATCH ()-[o:OWNS]->() WITH services, teams, people, deps, count(o) AS owns
      MATCH ()-[c:ON_CALL_FOR]->() RETURN services, teams, people, deps, owns, count(c) AS onCall
    `);
    return result.records[0];
  });

  console.log("=== Graph summary ===");
  console.log(`Services:      ${counts?.get("services")}`);
  console.log(`Teams:         ${counts?.get("teams")}`);
  console.log(`People:        ${counts?.get("people")}`);
  console.log(`DEPENDS_ON:    ${counts?.get("deps")}`);
  console.log(`OWNS:          ${counts?.get("owns")}`);
  console.log(`ON_CALL_FOR:   ${counts?.get("onCall")}`);

  console.log("\n=== All services (stored in CognoDB) ===");
  const services = await withSession(async (session) => {
    const result = await session.run(`
      MATCH (s:Service)
      OPTIONAL MATCH (t:Team)-[:OWNS]->(s)
      RETURN s.id AS id, s.name AS name, s.layer AS layer, s.tier AS tier, t.name AS team
      ORDER BY s.layer, s.name
    `);
    return result.records;
  });

  for (const r of services) {
    const tier = r.get("tier") === "critical" ? " [CRIT]" : "";
    console.log(`  ${r.get("id")} — ${r.get("name")} (${r.get("layer")})${tier} · ${r.get("team") ?? "no team"}`);
  }

  console.log("\n=== Dependencies (stored in CognoDB) ===");
  const deps = await withSession(async (session) => {
    const result = await session.run(`
      MATCH (a:Service)-[r:DEPENDS_ON]->(b:Service)
      RETURN a.name AS from, b.name AS to, r.kind AS kind
      ORDER BY a.name, b.name
    `);
    return result.records;
  });

  for (const r of deps) {
    const kind = r.get("kind") === "async" ? " (async)" : "";
    console.log(`  ${r.get("from")} → ${r.get("to")}${kind}`);
  }

  console.log("\n=== On-call (stored in CognoDB) ===");
  const onCall = await withSession(async (session) => {
    const result = await session.run(`
      MATCH (p:Person)-[:ON_CALL_FOR {shift: 'primary'}]->(t:Team)
      RETURN p.name AS person, t.name AS team, p.handle AS handle
      ORDER BY t.name
    `);
    return result.records;
  });

  for (const r of onCall) {
    console.log(`  ${r.get("person")} (${r.get("handle")}) — ${r.get("team")}`);
  }

  console.log("\nData is live in your CognoDB instance. The Pulse website reads this same graph.");
}

inspect()
  .catch((error) => {
    console.error("Inspect failed:", error.message ?? error);
    process.exit(1);
  })
  .finally(async () => {
    await closeDriver();
  });
