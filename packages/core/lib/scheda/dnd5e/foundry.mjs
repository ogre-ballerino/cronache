// Turns a Foundry VTT dnd5e actor export, as written by scripts/foundry-macro.js,
// into the compact sheet the site stores: only what a player reads on a sheet.
// The numbers (saves, skills, AC, HP, spell DC, attack bonuses, slots, uses)
// come from the macro's `cronache` block, i.e. as Foundry derived them.

import { ARMOR, CLASSES, LANGUAGES, RECOVERY, SENSES, TOOLS, WEAPONS, label } from './labels.mjs';
import { spellDetails } from './spells.mjs';
import { isSrdFeature, plainText } from './srd.mjs';

// Plutonium and the SRD add these as race "features"; they only restate the race.
const FILLER_FEATURES = new Set(['Age', 'Alignment', 'Size', 'Speed', 'Languages', 'Skills', 'Feat', 'Ability Score Increase', 'Ability Score Improvement']);

const FEATURE_SOURCE = { class: 'classe', subclass: 'classe', race: 'razza', background: 'background', feat: 'talento' };

/**
 * @param {any} actor an actor export from scripts/foundry-macro.js
 * @param {{ data: string, sessione?: number }} meta
 */
export function fromFoundry(actor, { data, sessione }) {
  const derived = actor.cronache;
  if (!derived) throw new Error('No derived values in this export: export it with the macro in scripts/foundry-macro.js.');
  const classes = actor.items
    .filter((i) => i.type === 'class')
    .map((item) => ({
      item,
      subclass: actor.items.find((s) => s.type === 'subclass' && s.system.classIdentifier === item.system.identifier),
    }));
  const ctx = { derived, uses: (item) => derived.items?.[item._id]?.uses };
  return {
    livello: classes.reduce((sum, { item }) => sum + item.system.levels, 0),
    data,
    ...(sessione ? { sessione } : {}),
    classi: classes.map(({ item, subclass }) => ({
      nome: label(CLASSES, item.system.identifier),
      ...(subclass ? { sottoclasse: subclass.name } : {}),
      livelli: item.system.levels,
      dadoVita: Number(item.system.hd.denomination.slice(1)),
    })),
    razza: actor.items.find((i) => i.type === 'race')?.name ?? '',
    background: actor.items.find((i) => i.type === 'background')?.name ?? '',
    allineamento: actor.system.details.alignment ?? '',
    pe: actor.system.details.xp?.value ?? 0,
    competenza: derived.prof,
    caratteristiche: Object.fromEntries(
      Object.entries(derived.abilities).map(([k, a]) => [k, { valore: a.value, mod: a.mod, salvezza: a.save, competente: a.proficient >= 1 }])
    ),
    abilita: Object.fromEntries(Object.entries(derived.skills).map(([k, sk]) => [k, { bonus: sk.total, competenza: sk.proficient }])),
    pf: derived.hp,
    ca: derived.ac,
    iniziativa: derived.init,
    velocita: derived.speed.walk ? `${derived.speed.walk} ${derived.speed.units}` : '',
    sensi: senses(derived.senses),
    dadiVita: classes.map(({ item }) => `${item.system.levels}${item.system.hd.denomination}`).join(' + '),
    percezionePassiva: derived.skills.prc.passive,
    attacchi: attacks(actor, derived),
    incantesimi: spellcasting(actor, ctx),
    privilegi: features(actor, ctx),
    competenze: proficiencies(actor),
    equipaggiamento: inventory(actor),
    monete: coins(actor.system.currency),
  };
}

function senses({ ranges, units, special }) {
  const list = Object.entries(ranges).map(([k, v]) => `${label(SENSES, k)} ${v} ${units}`);
  return special ? [...list, special] : list;
}

// "1d8 + 4" and ["piercing"] → "1d8+4 piercing"
const damageText = (formula, types) => `${formula.replace(/\s+/g, '')}${types?.length ? ` ${types.join('/')}` : ''}`;

// One die size up, as Foundry does for a versatile weapon with no versatile die of its own.
const STEP_UP = { 4: 6, 6: 8, 8: 10, 10: 12, 12: 12 };

function versatileText(weapon, base) {
  const dice = base.formula.match(/(\d+)d(\d+)/);
  if (!dice) return '';
  const own = weapon.system.damage?.versatile ?? {};
  return damageText(base.formula.replace(dice[0], `${own.number || dice[1]}d${own.denomination || STEP_UP[dice[2]]}`), base.types);
}

function attacks(actor, derived) {
  return actor.items
    .filter((i) => i.type === 'weapon' && i.system.equipped && i.name !== 'Unarmed Strike')
    .flatMap((weapon) => {
      const attack = derived.items?.[weapon._id]?.attacks?.[0];
      if (attack?.toHit == null) return [];
      const danni = attack.damage.map((d) => damageText(d.formula, d.types)).join(' + ');
      const versatile = attack.damage.length === 1 && (weapon.system.properties ?? []).includes('ver') ? versatileText(weapon, attack.damage[0]) : '';
      return [{ nome: weapon.name, bonus: attack.toHit, danni: danni + (versatile ? ` (${versatile} two-handed)` : '') }];
    });
}

function spellcasting(actor, ctx) {
  const spells = actor.items.filter((i) => i.type === 'spell').filter(listedSpell);
  if (spells.length === 0) return null;
  const { spellcasting: casting, slots, pact } = ctx.derived;
  return {
    caratteristica: casting.ability || 'int',
    cd: casting.dc,
    attacco: casting.attack,
    slot: slots,
    patto: pact ? { livello: pact.level, slot: pact.max } : null,
    elenco: spells
      .map((s) => ({
        nome: s.name,
        livello: s.system.level,
        preparato: (s.system.prepared ?? 0) >= 1,
        sempre: s.system.level > 0 && (s.system.prepared === 2 || ['innate', 'atwill'].includes(s.system.method)),
        ...usesText(s, ctx),
        dettagli: spellDetails(s),
      }))
      .sort((a, b) => a.livello - b.livello || a.nome.localeCompare(b.nome)),
  };
}

// A cleric's sheet holds the whole class list: only what's prepared, granted
// or written in a wizard's spellbook is worth showing.
function listedSpell(spell) {
  const { prepared = 0, method = 'spell', sourceItem = '' } = spell.system;
  return prepared >= 1 || method !== 'spell' || sourceItem.startsWith('race:') || sourceItem === 'class:wizard';
}

function usesText(item, ctx) {
  const max = ctx.uses(item);
  if (!max || max <= 0) return {};
  const period = item.system.uses?.recovery?.[0]?.period;
  return { usi: period ? `${max}/${label(RECOVERY, period)}` : String(max) };
}

function features(actor, ctx) {
  return actor.items
    .filter((i) => i.type === 'feat' && FEATURE_SOURCE[i.system.type?.value] && !FILLER_FEATURES.has(i.name))
    .map((i) => {
      const descrizione = isSrdFeature(i) ? plainText(i.system.description?.value) : '';
      return {
        nome: i.name,
        fonte: FEATURE_SOURCE[i.system.type.value],
        ...usesText(i, ctx),
        ...(descrizione ? { descrizione } : {}),
      };
    });
}

function proficiencies(actor) {
  const { traits, tools } = actor.system;
  const custom = (s) => (s ? s.split(/[;,]/).map((x) => x.trim()).filter(Boolean) : []);
  return {
    armature: [...traits.armorProf.value.map((k) => label(ARMOR, k)), ...custom(traits.armorProf.custom)],
    armi: [...traits.weaponProf.value.map((k) => label(WEAPONS, k)), ...custom(traits.weaponProf.custom)],
    strumenti: Object.entries(tools ?? {})
      .filter(([, t]) => t.value >= 1)
      .map(([k]) => label(TOOLS, k)),
    lingue: [...traits.languages.value.map((k) => label(LANGUAGES, k)), ...custom(traits.languages.custom)],
  };
}

const INVENTORY_TYPES = new Set(['weapon', 'equipment', 'consumable', 'tool', 'loot', 'container']);

// Class and background packs often both add a backpack, a tinderbox…: one
// line per name, quantities summed.
function inventory(actor) {
  const byName = new Map();
  for (const i of actor.items) {
    if (!INVENTORY_TYPES.has(i.type) || i.name === 'Unarmed Strike') continue;
    const quantity = i.system.quantity ?? 1;
    const seen = byName.get(i.name);
    if (seen) {
      seen.quantita += quantity;
      continue;
    }
    byName.set(i.name, {
      nome: i.name,
      quantita: quantity,
      magico: (i.system.properties ?? []).includes('mgc'),
      ...(i.system.attunement === 'required' ? { sintonia: Boolean(i.system.attuned) } : {}),
    });
  }
  return [...byName.values()];
}

const coins = (c = {}) => ({ mp: c.pp ?? 0, mo: c.gp ?? 0, me: c.ep ?? 0, ma: c.sp ?? 0, mr: c.cp ?? 0 });
