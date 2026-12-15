import { PrismaClient } from '@prisma/client';
import { PGLITE_SCHEMA_SQL } from './pgliteSchema.js';

let prismaInstance = null;
let pgliteInstance = null;

export function getPrisma() {
  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error']
    });
  }
  return prismaInstance;
}

export async function initDatabase() {
  const forcePglite = process.env.USE_PGLITE === 'true';
  const allowFallback = process.env.USE_PGLITE !== 'false' && process.env.NODE_ENV !== 'test';

  if (!forcePglite) {
    try {
      await getPrisma().$connect();
      return prismaInstance;
    } catch (err) {
      if (!allowFallback) throw err;
      console.warn(
        `[FeelTok] PostgreSQL not reachable (${err.message.split('\n')[0]}). Falling back to in-process PGlite with demo seed data.`
      );
      if (prismaInstance) {
        await prismaInstance.$disconnect().catch(() => {});
        prismaInstance = null;
      }
    }
  }

  if (prismaInstance) return prismaInstance;

  const { PGlite } = await import('@electric-sql/pglite');
  const { PrismaPGlite } = await import('pglite-prisma-adapter');

  const db = new PGlite();
  await db.exec(PGLITE_SCHEMA_SQL);

  const rawAdapter = new PrismaPGlite(db);
  const adapter = {
    provider: rawAdapter.provider,
    adapterName: rawAdapter.adapterName,
    async connect() {
      const conn = await rawAdapter.connect();
      const origGetInfo = conn.getConnectionInfo?.bind(conn);
      conn.getConnectionInfo = () => ({
        ...(origGetInfo ? origGetInfo() : {}),
        supportsRelationJoins: false
      });
      return conn;
    }
  };

  const client = new PrismaClient({ adapter });
  await client.$connect();
  prismaInstance = client;
  pgliteInstance = db;

  const userCount = await client.user.count();
  if (userCount === 0) {
    const { seedDatabase } = await import('../../prisma/seed.js');
    await seedDatabase();
  }

  return prismaInstance;
}

export function setPrismaForTest(client) {
  prismaInstance = client;
}

export async function disconnectPrisma() {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
  if (pgliteInstance) {
    await pgliteInstance.close();
    pgliteInstance = null;
  }
}

export const prisma = new Proxy(
  {},
  {
    get(_target, prop) {
      return getPrisma()[prop];
    }
  }
);
