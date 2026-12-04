// Foundry VTT macro (script type) for `pnpm scheda`: downloads each player
// character as a dnd5e actor export plus a `cronache` block holding the values
// Foundry derives at runtime (saves, skills, AC, HP, spell DC, attack bonuses,
// slots, uses), so effects, feats and multiclassing come out as Foundry has them.
// Exports the selected tokens' characters, or every player-owned character.
// `pnpm foundry schede` runs this same code headless and takes the data it returns.

const actors = canvas.tokens?.controlled.map((t) => t.actor).filter((a) => a?.type === 'character') ?? [];
const targets = actors.length ? actors : game.actors.filter((a) => a.type === 'character' && a.hasPlayerOwner);
const save = foundry.utils.saveDataToFile ?? saveDataToFile;
const number = (v) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : null);

const exported = targets.map((actor) => ({ ...actor.toObject(), cronache: derivedValues(actor) }));
if (globalThis.cronacheHeadless) return exported;
for (const data of exported) save(JSON.stringify(data, null, 2), 'text/json', `fvtt-Actor-${data.name.slugify()}-${data._id}.json`);
ui.notifications.info(`Cronache: ${exported.length} character(s) exported.`);

function derivedValues(actor) {
  const s = actor.system;
  const movement = s.attributes.movement ?? {};
  const senses = s.attributes.senses ?? {};
  const ranges = senses.ranges ?? senses;
  const spells = s.spells ?? {};
  return {
    systemVersion: game.system.version,
    prof: s.attributes.prof,
    abilities: Object.fromEntries(
      Object.entries(s.abilities).map(([k, a]) => [k, { value: a.value, mod: a.mod, save: a.save?.value ?? a.save, proficient: a.proficient }])
    ),
    skills: Object.fromEntries(
      Object.entries(s.skills).map(([k, sk]) => [k, { total: sk.total, passive: sk.passive, proficient: sk.value ?? sk.proficient ?? 0 }])
    ),
    hp: s.attributes.hp.max,
    ac: s.attributes.ac.value,
    init: s.attributes.init.total,
    speed: { walk: number(movement.walk ?? movement.speeds?.walk), units: movement.units ?? 'ft' },
    senses: {
      ranges: Object.fromEntries(['darkvision', 'blindsight', 'tremorsense', 'truesight'].map((k) => [k, number(ranges[k])]).filter(([, v]) => v)),
      units: senses.units ?? 'ft',
      special: senses.special ?? '',
    },
    spellcasting: { ability: s.attributes.spellcasting, dc: s.attributes.spell?.dc, attack: s.attributes.spell?.attack },
    slots: Object.fromEntries(
      Array.from({ length: 9 }, (_, i) => [String(i + 1), spells[`spell${i + 1}`]?.max ?? 0]).filter(([, max]) => max > 0)
    ),
    pact: spells.pact?.max ? { level: spells.pact.level, max: spells.pact.max } : null,
    items: Object.fromEntries(actor.items.map((item) => [item.id, itemValues(item)]).filter(([, v]) => v)),
  };
}

function itemValues(item) {
  const uses = number(item.system.uses?.max);
  const attacks = [...(item.system.activities ?? [])]
    .filter((a) => a.type === 'attack')
    .map((a) => ({
      name: a.name,
      toHit: number(a.labels?.toHit),
      damage: (a.getDamageConfig?.().rolls ?? []).map((roll, i) => ({
        formula: a.labels?.damage?.[i]?.formula ?? roll.parts.join(' + '),
        types: roll.options?.types ?? [],
      })),
    }));
  if (!uses && !attacks.length) return null;
  return { ...(uses ? { uses } : {}), ...(attacks.length ? { attacks } : {}) };
}
