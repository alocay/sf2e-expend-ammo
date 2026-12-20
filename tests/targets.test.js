import { test } from "node:test";
import assert from "node:assert/strict";
import { countTargets, targetCount } from "../scripts/targets.js";

const t = (id, o = {}) => ({ id, actorType: "npc", hidden: false, visible: true, ...o });
test("countTargets: excludes the shooter", () => assert.equal(countTargets([t("a"), t("b"), t("me")], "me"), 2));
test("countTargets: hidden and not-visible tokens don't count", () =>
  assert.equal(countTargets([t("a", { hidden: true }), t("b", { visible: false }), t("c")], null), 1));
test("countTargets: non-creatures don't count", () =>
  assert.equal(countTargets([t("a", { actorType: "loot" }), t("b", { actorType: undefined }), t("c", { actorType: "character" })], null), 1));
test("countTargets: empty", () => assert.equal(countTargets([], "me"), 0));

// targetCount against a stubbed canvas
const token = (id, inside, o = {}) => ({ id, hidden: false, actor: { type: "npc" }, object: { visible: true }, testInsideRegion: () => inside, ...o });
const message = { id: "m1", author: { id: "u1" }, speaker: { token: "me" } };
function world({ regions = [], tokens = [], targets = [], userId = "u1", countHidden = false } = {}) {
  globalThis.game = { settings: { get: (_scope, key) => ({ countHidden })[key] }, system: { id: "sf2e" }, user: { id: userId, targets: new Set(targets) } };
  globalThis.canvas = { scene: { regions, tokens } };
}
const cone = (o = {}) => ({ flags: { sf2e: { messageId: "m1" } }, ...o });

test("targetCount: counts tokens inside this card's cone", () => {
  world({ regions: [{ flags: {} }, cone()], tokens: [token("a", true), token("b", false), token("me", true)] });
  assert.equal(targetCount(message), 1);
});
test("targetCount: uses region.tokens where Foundry has no point test", () => {
  const a = token("a", true, { testInsideRegion: undefined }), b = token("b", true, { testInsideRegion: undefined });
  world({ regions: [cone({ tokens: new Set([a]) })], tokens: [a, b] });
  assert.equal(targetCount(message), 1);
});
test("targetCount: no cone falls back to the shooter's own targets", () => {
  world({ targets: [{ id: "a" }, { id: "me" }] });
  assert.equal(targetCount(message), 1);
});
test("targetCount: unknown with no cone and no targets, or for another viewer", () => {
  world();
  assert.equal(targetCount(message), null);
  world({ userId: "gm", targets: [{ id: "a" }] });
  assert.equal(targetCount(message), null);
});
test("targetCount: no scene doesn't throw", () => {
  world(); globalThis.canvas = { scene: null };
  assert.equal(targetCount(message), null);
});
test("countTargets: the setting adds tokens the GM hid, not ones that are merely out of sight", () => {
  const tokens = [t("hid", { hidden: true, visible: false }), t("unseen", { visible: false }), t("seen"), t("loot", { hidden: true, actorType: "loot" })];
  assert.equal(countTargets(tokens, null, true), 2);
  assert.equal(countTargets(tokens, null, false), 1);
});
test("targetCount: follows the Count hidden tokens setting", () => {
  const tokens = [token("a", true), token("b", true, { hidden: true, object: { visible: false } })];
  for (const [countHidden, expected] of [[false, 1], [true, 2]]) {
    world({ regions: [cone()], tokens, countHidden });
    assert.equal(targetCount(message), expected);
  }
});
