import { PrismaClient } from "@prisma/client";

// One client per process. In development, hot reload would otherwise open new connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"] });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export function databaseConfigured(): boolean {
  return !!process.env.DATABASE_URL;
}
