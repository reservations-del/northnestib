import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

// Next.js reads .env.local automatically at runtime; the Prisma CLI does
// not, so load it explicitly here for migrate/generate/studio commands.
config({ path: ".env.local" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // Prisma CLI (migrate/studio) needs the *unpooled* Neon connection —
    // the pooled one is used at runtime instead, in src/lib/prisma.ts.
    // Name matches what `neon link` / `neon deploy` write to .env.local.
    url: env("DATABASE_URL_UNPOOLED"),
  },
});
