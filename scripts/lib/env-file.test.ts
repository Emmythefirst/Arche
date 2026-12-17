import assert from "node:assert/strict";
import { test } from "node:test";
import { upsertEnv } from "./env-file.ts";

test("fills an empty key and keeps comments and other keys", () => {
  const before = "# note\nOWNER_SECRET=\nOTHER=1\n";
  assert.equal(upsertEnv(before, { OWNER_SECRET: "S1" }), "# note\nOWNER_SECRET=S1\nOTHER=1\n");
});

test("appends a missing key", () => {
  assert.equal(upsertEnv("A=1\n", { B: "2" }), "A=1\nB=2\n");
});

test("works on an empty file", () => {
  assert.equal(upsertEnv("", { A: "1" }), "A=1\n");
});

test("does not confuse keys that share a prefix", () => {
  assert.equal(upsertEnv("A_B=1\n", { A: "2" }), "A_B=1\nA=2\n");
});
