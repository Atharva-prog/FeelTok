import { PrismaClient } from '@prisma/client';

let prismaInstance = null;

export function getPrisma() {
  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error']
    });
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
}

export const prisma = new Proxy(
  {},
  {
    get(_target, prop) {
      return getPrisma()[prop];
    }
  }
);
