import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const schema = readFileSync("drizzle/migrations/0000_create_user_data.sql", "utf8");
const grants = readFileSync("drizzle/migrations/0001_restrict_user_data_grants.sql", "utf8");

describe("user_data schema and access rules", () => {
  it("uses one UUID-keyed row per user", () => {
    expect(schema).toMatch(/user_id\s+uuid\s+PRIMARY KEY/i);
  });
  it("requires JSON data", () => {
    expect(schema).toMatch(/data\s+jsonb\s+NOT NULL/i);
  });
  it("defaults updated_at to the current timestamp", () => {
    expect(schema).toMatch(/updated_at\s+timestamptz\s+DEFAULT now\(\)/i);
  });
  it("enables row-level security", () => {
    expect(schema).toMatch(/ALTER TABLE public\.user_data ENABLE ROW LEVEL SECURITY/i);
  });
  it.each(["SELECT", "DELETE"])("restricts %s to the signed-in owner", (command) => {
    expect(schema).toMatch(
      new RegExp(
        `FOR ${command} TO authenticated USING \\(\\(SELECT auth\\.uid\\(\\)\\) = user_id\\)`,
        "i",
      ),
    );
  });
  it("requires the signed-in owner for inserts", () => {
    expect(schema).toMatch(
      /FOR INSERT TO authenticated WITH CHECK \(\(SELECT auth\.uid\(\)\) = user_id\)/i,
    );
  });
  it("checks both the existing and replacement owner on update", () => {
    expect(schema).toMatch(
      /FOR UPDATE TO authenticated USING \(\(SELECT auth\.uid\(\)\) = user_id\) WITH CHECK \(\(SELECT auth\.uid\(\)\) = user_id\)/i,
    );
  });
  it("grants authenticated CRUD and removes anonymous access", () => {
    expect(schema).toMatch(
      /GRANT SELECT, INSERT, UPDATE, DELETE ON public\.user_data TO authenticated/i,
    );
    expect(grants).toMatch(/REVOKE ALL ON TABLE public\.user_data FROM PUBLIC, anon/i);
  });
});
