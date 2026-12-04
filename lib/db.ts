import postgres from "postgres";

const g = globalThis as unknown as { __sql?: postgres.Sql };

export const sql: postgres.Sql =
  g.__sql ??
  postgres(process.env.DATABASE_URL || "postgres://localhost/stripolis", {
    max: 5,
    // Neon pools connections (PgBouncer): named prepared statements break after schema changes
    prepare: false,
    idle_timeout: 20,
    onnotice: () => {},
  });

if (process.env.NODE_ENV !== "production") g.__sql = sql;
