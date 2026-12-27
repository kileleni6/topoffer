import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { resolve } from "node:path";

const cli = resolve(process.argv[2]);
function query(sql) {
  const result = execFileSync(process.execPath, [
    "--use-system-ca", cli, "d1", "execute", "topoffer-staging", "--remote", "--json", "--command", sql,
  ], { encoding: "utf8", maxBuffer: 8000000 });
  return JSON.parse(result)[0].results;
}
const base = process.env.VITE_SUPABASE_URL;
const headers = { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY, Prefer: "count=exact" };
// Private tables require admin exports. RLS may silently return an empty result.
for (const table of ["offers"]) {
  const response = await fetch(base + "/rest/v1/" + table + "?select=*&order=id.asc", { headers });
  if (!response.ok) {
    console.log(table, "source unavailable", response.status);
    process.exitCode = 1;
    continue;
  }
  const rows = await response.json();
  assert.equal(rows.length, Number(response.headers.get("content-range").split("/")[1]));
  const copy = query("SELECT * FROM " + table + " ORDER BY id");
  const differences = rows.filter((row,i) => Object.keys(row).some(k => row[k] !== copy[i]?.[k]));
  console.log(table, { source: rows.length, staging: copy.length, differences: differences.length });
  if (differences.length || rows.length !== copy.length) process.exitCode = 1;
}
console.log("Private tables require independent admin snapshot verification");
assert.equal(query("PRAGMA quick_check")[0].quick_check, "ok");
assert.equal(query("PRAGMA foreign_key_check").length, 0);
console.log("D1 integrity and foreign keys OK");
