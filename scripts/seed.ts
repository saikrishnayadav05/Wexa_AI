import { config } from "dotenv";
import { readFileSync } from "fs";
import { join } from "path";
import { closeDriver, getDriver, withWriteSession } from "../src/lib/neo4j";

config({ path: ".env.local" });

interface SeedData {
  teams: Array<{ id: string; name: string; slack: string }>;
  people: Array<{ id: string; name: string; role: string; handle: string }>;
  memberships: Array<{ personId: string; teamId: string }>;
  onCall: Array<{ personId: string; teamId: string; shift: string }>;
  services: Array<{
    id: string;
    name: string;
    layer: string;
    tier: string;
    description: string;
    teamId: string;
  }>;
  dependencies: Array<{ from: string; to: string; kind: string }>;
}

async function seed() {
  const dataPath = join(process.cwd(), "data", "shoply.json");
  const data: SeedData = JSON.parse(readFileSync(dataPath, "utf-8"));

  console.log("Connecting to CognoDB...");
  await getDriver().verifyConnectivity();
  console.log("Connected. Clearing and seeding Shoply graph...");

  await withWriteSession(async (session) => {
    await session.run("MATCH (n) DETACH DELETE n");

    await session.run(`
      CREATE CONSTRAINT service_id IF NOT EXISTS FOR (s:Service) REQUIRE s.id IS UNIQUE
    `);
    await session.run(`
      CREATE CONSTRAINT team_id IF NOT EXISTS FOR (t:Team) REQUIRE t.id IS UNIQUE
    `);
    await session.run(`
      CREATE CONSTRAINT person_id IF NOT EXISTS FOR (p:Person) REQUIRE p.id IS UNIQUE
    `);
    await session.run(`
      CREATE INDEX service_name IF NOT EXISTS FOR (s:Service) ON (s.name)
    `);
    await session.run(`
      CREATE INDEX service_tier IF NOT EXISTS FOR (s:Service) ON (s.tier)
    `);

    for (const team of data.teams) {
      await session.run(
        `CREATE (t:Team {id: $id, name: $name, slack: $slack})`,
        team,
      );
    }

    for (const person of data.people) {
      await session.run(
        `CREATE (p:Person {id: $id, name: $name, role: $role, handle: $handle})`,
        person,
      );
    }

    for (const m of data.memberships) {
      await session.run(
        `
        MATCH (p:Person {id: $personId}), (t:Team {id: $teamId})
        CREATE (p)-[:MEMBER_OF]->(t)
        `,
        m,
      );
    }

    for (const oc of data.onCall) {
      await session.run(
        `
        MATCH (p:Person {id: $personId}), (t:Team {id: $teamId})
        CREATE (p)-[:ON_CALL_FOR {shift: $shift}]->(t)
        `,
        oc,
      );
    }

    for (const service of data.services) {
      await session.run(
        `
        CREATE (s:Service {
          id: $id, name: $name, layer: $layer, tier: $tier, description: $description
        })
        WITH s
        MATCH (t:Team {id: $teamId})
        CREATE (t)-[:OWNS]->(s)
        `,
        service,
      );
    }

    for (const dep of data.dependencies) {
      await session.run(
        `
        MATCH (a:Service {id: $from}), (b:Service {id: $to})
        CREATE (a)-[:DEPENDS_ON {kind: $kind}]->(b)
        `,
        dep,
      );
    }
  });

  const counts = await withWriteSession(async (session) => {
    const result = await session.run(`
      MATCH (s:Service) WITH count(s) AS services
      MATCH ()-[r:DEPENDS_ON]->() WITH services, count(r) AS deps
      MATCH (p:Person) RETURN services, deps, count(p) AS people
    `);
    return result.records[0];
  });

  console.log(
    `Seed complete: ${counts?.get("services")} services, ${counts?.get("deps")} dependencies, ${counts?.get("people")} people.`,
  );
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await closeDriver();
  });
