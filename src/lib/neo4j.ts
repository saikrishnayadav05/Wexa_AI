import neo4j, { Driver, Session } from "neo4j-driver";

let driver: Driver | null = null;

function getConfig() {
  const uri = process.env.NEO4J_URI;
  const username = process.env.NEO4J_USERNAME ?? "cognodb";
  const password = process.env.NEO4J_PASSWORD;

  if (!uri || !password) {
    throw new Error(
      "Missing NEO4J_URI or NEO4J_PASSWORD. Copy .env.example to .env.local and fill in your CognoDB credentials.",
    );
  }

  return { uri, username, password };
}

export function getDriver(): Driver {
  if (!driver) {
    const { uri, username, password } = getConfig();
    driver = neo4j.driver(uri, neo4j.auth.basic(username, password), {
      maxConnectionPoolSize: 10,
      connectionAcquisitionTimeout: 10_000,
    });
  }
  return driver;
}

export async function verifyConnectivity(): Promise<void> {
  const d = getDriver();
  await d.verifyConnectivity();
}

export async function withSession<T>(
  work: (session: Session) => Promise<T>,
): Promise<T> {
  const session = getDriver().session({ defaultAccessMode: neo4j.session.READ });
  try {
    return await work(session);
  } finally {
    await session.close();
  }
}

export async function withWriteSession<T>(
  work: (session: Session) => Promise<T>,
): Promise<T> {
  const session = getDriver().session({ defaultAccessMode: neo4j.session.WRITE });
  try {
    return await work(session);
  } finally {
    await session.close();
  }
}

export function isDatabaseError(error: unknown): boolean {
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes("connect") ||
      msg.includes("neo4j") ||
      msg.includes("service unavailable") ||
      msg.includes("missing neo4j")
    );
  }
  return false;
}

export async function closeDriver(): Promise<void> {
  if (driver) {
    await driver.close();
    driver = null;
  }
}
