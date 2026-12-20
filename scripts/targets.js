// How many creatures an Auto-Fire hits, as seen by this client. Hidden tokens only count if the GM's setting says so.

import { countsHidden } from "./settings.js";

const CREATURES = ["character", "npc", "familiar"];

/** Creatures this client can see, without the shooter. countHidden adds the ones the GM has hidden. */
export function countTargets(tokens, shooterTokenId, countHidden = false) {
  return tokens.filter(
    (t) => t.id !== shooterTokenId && (t.hidden ? countHidden : t.visible) && CREATURES.includes(t.actorType)
  ).length;
}

/** Foundry's own token-in-region test (v13+). v12 only has the region's token list. */
const isInside = (token, region) =>
  typeof token.testInsideRegion === "function" ? token.testInsideRegion(region) : !!region.tokens?.has(token);

/** Count from the cone placed with this card's button, or null when there's none on the viewed scene. */
export function coneTargetCount(message) {
  const scene = canvas.scene;
  const region = [...(scene?.regions ?? [])].find((r) => r.flags?.[game.system.id]?.messageId === message.id);
  if (!region) return null;
  const inside = [...scene.tokens].filter((t) => isInside(t, region)).map((t) => ({
    id: t.id,
    actorType: t.actor?.type,
    hidden: t.hidden,
    visible: t.object?.visible ?? false
  }));
  return countTargets(inside, message.speaker?.token ?? null, countsHidden());
}

/** The cone's count, else the shooter's own targets, else null (unknown). */
export function targetCount(message) {
  const inCone = coneTargetCount(message);
  if (inCone !== null) return inCone;
  if (game.user.id !== message.author?.id) return null;
  const targets = [...game.user.targets].filter((t) => t.id !== message.speaker?.token);
  return targets.length || null;
}
