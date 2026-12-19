import { test } from "node:test";
import assert from "node:assert/strict";
import { hooks, makeMessage, setWorld, rerendered } from "./foundry-stub.js";
await import("../scripts/area-fire-ammo.js");
const fire = (name, ...args) => (hooks[name] ?? []).forEach((fn) => fn(...args));
const done = { "sf2e-area-fire-ammo": { expended: { amount: 2, unit: "rounds" } } };
const seen = () => rerendered.splice(0);

test("a cone re-renders its own card only", () => {
  setWorld({ messages: [makeMessage({ id: "a" }), makeMessage({ id: "b" })] });
  for (const hook of ["createRegion", "updateRegion", "deleteRegion"]) {
    fire(hook, { flags: { sf2e: { messageId: "b" } } });
    assert.deepEqual(seen(), ["b"], hook);
  }
  fire("createRegion", { flags: {} });
  assert.deepEqual(seen(), []);
});
test("moving or hiding a token re-renders unspent Auto-Fire cards only", () => {
  setWorld({ messages: [makeMessage({ id: "auto" }), makeMessage({ id: "area", type: "area-fire" }), makeMessage({ id: "spent", flags: done }), makeMessage({ id: "npc", actorType: "npc" })] });
  fire("updateToken", {}, { x: 5 }); assert.deepEqual(seen(), ["auto"]);
  fire("updateToken", {}, { hidden: true }); assert.deepEqual(seen(), ["auto"]);
  fire("updateToken", {}, { name: "Bob" }); assert.deepEqual(seen(), []);
});
test("tokens added or removed, and the canvas loading, re-render too", () => {
  setWorld({ messages: [makeMessage({ id: "auto" })] });
  for (const hook of ["createToken", "deleteToken", "canvasReady"]) { fire(hook, {}); assert.deepEqual(seen(), ["auto"], hook); }
});
test("targeting re-renders the current user's own cards", () => {
  const other = makeMessage({ id: "other" }); other.author = { id: "u2" };
  setWorld({ messages: [makeMessage({ id: "mine" }), other] });
  fire("targetToken", { id: "u2" }); assert.deepEqual(seen(), []);
  fire("targetToken", { id: "u1" }); assert.deepEqual(seen(), ["mine"]);
});
test("only the last 20 messages are looked at", () => {
  setWorld({ messages: Array.from({ length: 25 }, (_, i) => makeMessage({ id: `m${i}` })) });
  fire("canvasReady", {}); assert.equal(seen().length, 20);
});
