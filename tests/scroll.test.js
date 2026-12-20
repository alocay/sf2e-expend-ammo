import { test } from "node:test";
import assert from "node:assert/strict";
import { hooks, makeMessage, setWorld } from "./foundry-stub.js";
await import("../scripts/area-fire-ammo.js");
setWorld();
hooks.init.forEach((fn) => fn());

/** Render a card, let it land in the log, and report whether the log was scrolled. */
function render({ isAtBottom, inLog = true }) {
  setWorld();
  let resized, disconnected = false, scrolled = 0;
  globalThis.ResizeObserver = class {
    constructor(fn) { resized = fn; }
    observe() {}
    disconnect() { disconnected = true; }
  };
  const content = { insertAdjacentHTML() {}, querySelector: () => null };
  const root = { querySelector: () => content };
  Object.assign(ui.chat, { isAtBottom, element: { contains: (el) => inLog && el === root }, scrollBottom: () => scrolled++ });
  hooks.renderChatMessageHTML.forEach((fn) => fn(makeMessage(), root));
  assert.equal(scrolled, 0, "not before the card is in the log");
  resized();
  assert.equal(disconnected, true);
  return scrolled;
}

test("a re-rendered card keeps the chat at the bottom", () => assert.equal(render({ isAtBottom: true }), 1));
test("a player scrolled up isn't moved", () => assert.equal(render({ isAtBottom: false }), 0));
test("a card outside the chat log doesn't scroll it", () => assert.equal(render({ isAtBottom: true, inLog: false }), 0));
