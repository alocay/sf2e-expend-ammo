// How many creatures an Auto-Fire hits, as seen by this client. Hidden creatures are never counted.

const CREATURES = ["character", "npc", "familiar"];

/** Creatures this client can see, without the shooter. */
export function countTargets(tokens, shooterTokenId) {
  return tokens.filter(
    (t) => t.id !== shooterTokenId && t.hidden === false && t.visible === true && CREATURES.includes(t.actorType)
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
  return countTargets(inside, message.speaker?.token ?? null);
}

/** The cone's count, else the shooter's own targets, else null (unknown). */
export function targetCount(message) {
  const inCone = coneTargetCount(message);
  if (inCone !== null) return inCone;
  if (game.user.id !== message.author?.id) return null;
  const targets = [...game.user.targets].filter((t) => t.id !== message.speaker?.token);
  return targets.length || null;
}
