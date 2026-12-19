import assert from "node:assert/strict";
import { test } from "node:test";
import { nameConnections } from "./connections.ts";

const grant = (id: string, clientName: string, createdAt: string) => ({ id, clientName, createdAt });

test("different apps keep their own names", () => {
  const names = nameConnections([grant("a", "Claude", "2026-12-19T10:00:00Z"), grant("b", "ChatGPT", "2026-12-19T11:00:00Z")]);
  assert.equal(names.get("a"), "Claude");
  assert.equal(names.get("b"), "ChatGPT");
});

test("the same app connected again is numbered, and the first keeps its plain name", () => {
  const names = nameConnections([
    grant("c", "Claude", "2026-12-19T12:00:00Z"),
    grant("a", "Claude", "2026-12-19T10:00:00Z"),
    grant("b", "ChatGPT", "2026-12-19T11:00:00Z"),
    grant("d", "Claude", "2026-12-19T13:00:00Z"),
  ]);
  assert.equal(names.get("a"), "Claude");
  assert.equal(names.get("c"), "Claude #2");
  assert.equal(names.get("d"), "Claude #3");
  assert.equal(names.get("b"), "ChatGPT");
});

test("a connection with no name is called Assistant", () => {
  assert.equal(nameConnections([grant("a", "  ", "2026-12-19T10:00:00Z")]).get("a"), "Assistant");
});
