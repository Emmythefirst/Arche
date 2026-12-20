import assert from "node:assert/strict";
import { test } from "node:test";
import { appOf, groupByApp, nameConnections } from "./connections.ts";

const grant = (id: string, clientName: string, createdAt: string) => ({ id, clientName, createdAt });

test("different apps keep their own names", () => {
  const names = nameConnections([grant("a", "Claude", "2026-12-19T10:00:00Z"), grant("b", "ChatGPT", "2026-12-19T11:00:00Z")]);
  assert.equal(names.get("a"), "Claude");
  assert.equal(names.get("b"), "ChatGPT");
});

test("different apps that give themselves the same name are numbered, and the first keeps its plain name", () => {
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

const info = (id: string, clientId: string, clientName: string, createdAt: string) => ({ id, clientId, clientName, createdAt });

test("a website that signs in for the person is the app, not the name it gives itself", () => {
  assert.equal(appOf(info("a", "c1", "Claude", "t"), ["https://claude.ai/api/mcp/auth_callback"]), "site:claude.ai");
  assert.equal(appOf(info("b", "c2", "Anything at all", "t"), ["https://Claude.AI/other"]), "site:claude.ai", "any name from the same website");
  assert.notEqual(appOf(info("c", "c3", "Claude", "t"), ["https://claude.evil.example/cb"]), "site:claude.ai", "a stranger called Claude is not Claude");
  assert.equal(appOf(info("d", "c4", "Claude Code (arche)", "t"), ["http://localhost:51234/callback"]), "local:claude code (arche)");
  assert.equal(appOf(info("e", "c5", "Claude Code (arche)", "t"), ["http://127.0.0.1:9999/cb"]), "local:claude code (arche)", "a new port is still the same app");
  assert.equal(appOf(info("tok", "access-token", "Claude", "t"), []), "token:tok", "a token is its own app, whatever it is called");
  assert.equal(appOf(info("f", "c6", "X", "t"), ["not an address"]), "local:x");
});

test("connecting the same app again joins it, and a different one does not", () => {
  const uris = (clientId: string) =>
    ({ a: ["https://claude.ai/cb"], b: ["https://chatgpt.com/cb"], c: ["https://claude.ai/cb"], d: ["https://elsewhere.example/cb"] })[clientId] ?? [];
  const groups = groupByApp(
    [
      info("g3", "c", "Claude", "2026-12-20T12:00:00Z"),
      info("g1", "a", "Claude", "2026-12-20T10:00:00Z"),
      info("g2", "b", "ChatGPT", "2026-12-20T11:00:00Z"),
      info("g4", "d", "Claude", "2026-12-20T13:00:00Z"),
    ],
    uris,
  );
  assert.deepEqual(groups.map((group) => [group.first.id, group.members.map((member) => member.id)]), [
    ["g1", ["g1", "g3"]],
    ["g2", ["g2"]],
    ["g4", ["g4"]],
  ]);
  // The name is numbered only for the other app that also calls itself Claude.
  const names = nameConnections(groups.map((group) => group.first));
  assert.deepEqual([names.get("g1"), names.get("g2"), names.get("g4")], ["Claude", "ChatGPT", "Claude #2"]);
});
