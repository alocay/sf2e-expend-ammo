import { test } from "node:test";
import assert from "node:assert/strict";
import { makeAmmo, makeMessage, setWorld } from "./foundry-stub.js";
const { cardInfo, suggestedCost, canUse, cardHtml } = await import("../scripts/area-fire-ammo.js");

const expended = { "sf2e-area-fire-ammo": { expended: { amount: 6, ammoUuid: "Ammo.1", by: "u1", unit: "charges" } } };
const crit = { "sf2e-glitching-items": { applied: { result: "criticalFailure" } } };

test("cardInfo: player Area Fire and Auto-Fire cards only", () => {
  setWorld();
  assert.equal(cardInfo(makeMessage()).remaining, 20);
  assert.equal(cardInfo(makeMessage({ type: "area-fire" })).kind, "area-fire");
  assert.equal(cardInfo(makeMessage({ type: "attack-roll" })), null);
  assert.equal(cardInfo(makeMessage({ actorType: "npc" })), null);
});
test("cardInfo: no button for built-in ammo or weapons without ammo (grenades)", () => {
  setWorld();
  assert.equal(cardInfo(makeMessage({ ammoData: { builtIn: true } })), null);
  assert.equal(cardInfo(makeMessage({ ammoData: null, ammo: null })), null);
});
test("cardInfo: deleted weapon gives null, even if the item getter throws", () => {
  setWorld();
  const m = makeMessage();
  Object.defineProperty(m, "item", { get() { throw new Error("stale"); } });
  assert.equal(cardInfo(m), null);
});
test("suggestedCost: 2 per target, the weapon's expend, or 0 when glitched", () => {
  setWorld({ targets: ["a", "b", "c"] });
  const cost = (o) => { const m = makeMessage(o); return suggestedCost(cardInfo(m), m); };
  assert.deepEqual(cost(), { cost: 6, targets: 3 });
  assert.deepEqual(cost({ type: "area-fire", expend: 4 }), { cost: 4, targets: null });
  assert.deepEqual(cost({ flags: crit }), { cost: 0, targets: 0 });
  setWorld();
  assert.deepEqual(cost(), { cost: null, targets: null });
});
test("canUse: author and GM", () => {
  setWorld(); assert.equal(canUse(makeMessage()), true);
  setWorld({ userId: "u2" }); assert.equal(canUse(makeMessage()), false);
  setWorld({ userId: "u2", isGM: true }); assert.equal(canUse(makeMessage()), true);
});
test("cardHtml: label and short-ammo notice", () => {
  setWorld({ targets: ["a", "b", "c"] });
  const html = cardHtml(makeMessage({ ammo: makeAmmo({ value: 4 }) }));
  assert.match(html, /Expend ammo \(6 charges for 3 targets\)/);
  assert.match(html, /⚠ only 4 available/);
});
test("cardHtml: nothing loaded warns even when the count is unknown", () => {
  setWorld();
  assert.match(cardHtml(makeMessage({ ammo: null })), /⚠ only 0 loaded/);
  assert.doesNotMatch(cardHtml(makeMessage()), /⚠/);
});
test("cardHtml: other players see it disabled", () => {
  setWorld({ userId: "u2" });
  assert.match(cardHtml(makeMessage()), /<button[^>]*data-afa-expend[^>]* disabled/);
});
test("cardHtml: expended card shows the amount, Undo only for author and GM", () => {
  setWorld();
  const html = cardHtml(makeMessage({ flags: expended }));
  assert.match(html, /Expended 6 charges/); assert.match(html, /data-afa-undo/);
  setWorld({ userId: "u2" });
  assert.doesNotMatch(cardHtml(makeMessage({ flags: expended })), /data-afa-undo/);
});
