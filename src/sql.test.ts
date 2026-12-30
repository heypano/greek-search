import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { greekSql } from "./sql";

const FILE = join(__dirname, "..", "greek.sql");

test("greek.sql is in step with the tables (npm run sql writes it)", () => {
  if (process.env.UPDATE_SQL) {
    writeFileSync(FILE, greekSql());
  }
  expect(readFileSync(FILE, "utf8")).toBe(greekSql());
});
