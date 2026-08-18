# Pulse — Shoply blast radius

**Pulse** is a small ops console for a fake e-commerce company (**Shoply**). Pick a service that is down and instantly see blast radius, dependency paths, shared fate, and who to page.

Built for the Wexa AI CognoDB take-home assignment.

## Why a graph database?

Shoply is not a table of services. It is a **directed dependency graph**: Checkout depends on Payments, Payments depends on Redis, Web Store depends on Checkout, and so on.

When Redis fails, the interesting question is: *everything that can reach Redis by following `DEPENDS_ON` backwards, at unknown depth*. That is a natural graph traversal.

In SQL you would need recursive CTEs, repeated self-joins, and separate queries to reconstruct paths and find on-call owners. In Cypher, variable-length paths (`*1..5`), path unpacking, and pattern matching are first-class. Pulse uses that to answer:

- **Blast radius** — what upstream services fail or degrade
- **Paths** — the exact chain from impacted service to the failed node
- **Shared fate** — pairs of services that both depend on the same hidden dependency
- **Who to page** — owner team and primary on-call for the failed service

## Data model

```mermaid
flowchart LR
  Person -->|ON_CALL_FOR| Team
  Person -->|MEMBER_OF| Team
  Team -->|OWNS| Service
  Service -->|DEPENDS_ON| Service
```

- **Service** — `id`, `name`, `layer` (edge/app/data/platform), `tier`, `description`
- **Team** — `id`, `name`, `slack`
- **Person** — `id`, `name`, `role`, `handle`
- **DEPENDS_ON** — `kind`: `sync` (hard failure) or `async` (degraded)

## Data flow — where data lives

Pulse does **not** read `shoply.json` when you use the website. CognoDB is the runtime database.

```mermaid
flowchart LR
  JSON[data/shoply.json]
  Seed[npm run seed]
  DB[(CognoDB Cloud)]
  API[Next.js API routes]
  UI[Pulse UI]

  JSON --> Seed --> DB
  DB --> API --> UI
```

| Step | What happens |
|------|----------------|
| 1. **Seed** | `npm run seed` reads `data/shoply.json` and **writes** nodes and relationships into your CognoDB instance. |
| 2. **Store** | Services, teams, people, and `DEPENDS_ON` links **live in CognoDB** on Wexa's cloud (not in the repo). |
| 3. **Query** | When you click a service, the API runs **parameterized Cypher** against CognoDB. |
| 4. **Display** | The UI shows blast radius, paths, and on-call info from those query results. |

Re-run `npm run seed` any time you change `shoply.json`. Local dev and Vercel both use the **same** CognoDB instance (via `NEO4J_*` env vars).

### View data inside CognoDB

**Option A — Terminal (recommended)**

```bash
npm run inspect
```

Prints a summary of everything stored in your CognoDB graph: service count, dependencies, on-call roster.

**Option B — CognoDB Console**

1. Open [console.cognodb.com](https://console.cognodb.com)
2. Select your **c0** instance
3. Use the **query / explorer** panel (if available) and run:

```cypher
MATCH (s:Service) RETURN s LIMIT 25
```

```cypher
MATCH (a:Service)-[r:DEPENDS_ON]->(b:Service) RETURN a.name, r.kind, b.name
```

**Option C — The live app**

If https://wexa-ai-eight.vercel.app shows services and blast radius, the data is in CognoDB and the app is reading it successfully.

## Setup

### 1. Create CognoDB Cloud instance

1. Sign up at [console.cognodb.com](https://console.cognodb.com/signup)
2. Create a free **c0** instance
3. Copy the Bolt URI (`bolt+s://…`) and the generated password for user `cognodb` (shown once)

### 2. Configure environment

```bash
cp .env.example .env.local
```

Fill in:

```env
NEO4J_URI=bolt+s://YOUR-INSTANCE.databases.cognodb.cloud
NEO4J_USERNAME=cognodb
NEO4J_PASSWORD=your-generated-password
```

### 3. Install and seed

Requires Node.js 18+.

```bash
npm install
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Main Cypher queries

### Blast radius (multi-hop)

```cypher
MATCH path = (impacted:Service)-[:DEPENDS_ON*1..5]->(failed:Service {id: $failedId})
RETURN impacted, length(path) AS hops
```

### Path visualization

```cypher
MATCH path = (s:Service)-[:DEPENDS_ON*1..5]->(failed:Service {id: $failedId})
RETURN [n IN nodes(path) | {id: n.id, name: n.name}] AS nodes, length(path) AS hops
```

### Shared fate (awkward in SQL)

```cypher
MATCH (a:Service)-[:DEPENDS_ON*1..3]->(shared:Service {id: $failedId})
MATCH (b:Service)-[:DEPENDS_ON*1..3]->(shared)
WHERE a.id < b.id
RETURN a, b, shared
```

### Who to page

```cypher
MATCH (failed:Service {id: $failedId})
MATCH (owner:Team)-[:OWNS]->(failed)
MATCH (pager:Person)-[:ON_CALL_FOR {shift: 'primary'}]->(owner)
RETURN pager, owner
```

All queries are **parameterized** via the official Neo4j driver (`neo4j-driver`).

## Project structure

```
src/
  app/           Next.js App Router + API routes
  components/    Pulse UI (rail, topology, impact drawer)
  lib/           Neo4j driver, Cypher queries, types
data/shoply.json   Seed source (loaded into CognoDB once)
scripts/seed.ts    Writes graph into CognoDB
scripts/inspect.ts Prints what's stored in CognoDB
```

## Deploy

Deploy to Vercel and set the same `NEO4J_*` environment variables in the project settings. Keep your CognoDB instance running until you hear back from Wexa.

## Demo

Live: **https://wexa-ai-eight.vercel.app**

Try clicking **Payments** or **Catalog** to see blast radius and on-call details.

Suggested URLs:

- `/?fail=payments`
- `/?fail=catalog`

## Screenshots

### Payments failure — checkout path and on-call

![Payments blast radius — Checkout, Web Store, and Mobile API impacted; Riya Sharma on-call](./public/screenshots/payments.png)

### Catalog failure — multi-hop blast across commerce services

![Catalog blast radius — Inventory, Search, Checkout, and edge services impacted; Sara Chen on-call](./public/screenshots/catalog.png)

## License

MIT
