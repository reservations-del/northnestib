import { PrismaClient } from "@/generated/prisma";
import { PrismaNeon } from "@prisma/adapter-neon";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const adapter = new PrismaNeon({
  connectionString: process.env.DATABASE_URL!,
});

// Reuse the dev-cached client only if it came from the current generated
// class: after `prisma generate` the class is re-evaluated, and a client
// cached from the old one would be missing any newly added models.
const cached = globalForPrisma.prisma;
export const prisma = cached instanceof PrismaClient ? cached : new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
