import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { fromFoundry } from '../lib/scheda/dnd5e/foundry.mjs';
import { fillSheetPdf } from '../lib/scheda/dnd5e/pdf.mjs';
import { spellDetails } from '../lib/scheda/dnd5e/spells.mjs';
import { isSrdFeature, plainText } from '../lib/scheda/dnd5e/srd.mjs';
import { diffSheets } from '../lib/scheda/dnd5e/storico.mjs';

const abilities = (scores) =>
  Object.fromEntries(Object.entries(scores).map(([k, [value, proficient]]) => [k, { value, proficient: proficient ? 1 : 0 }]));

const hpAdvancement = (levels) => ({
  a1: { type: 'HitPoints', value: Object.fromEntries(Array.from({ length: levels }, (_, i) => [i + 1, i === 0 ? 'max' : 'avg'])) },
});

const SKILL_KEYS = ['acr', 'ani', 'arc', 'ath', 'dec', 'his', 'ins', 'itm', 'inv', 'med', 'nat', 'prc', 'prf', 'per', 'rel', 'slt', 'ste', 'sur'];

// The `cronache` block scripts/foundry-macro.js adds: values as Foundry derives them.
function derived({ level, items }) {
  const hp = 8 + 5 * (level - 1) + 2 * level;
  return {
    systemVersion: '6.1.1',
    prof: level >= 5 ? 3 : 2,
    abilities: {
      str: { value: 8, mod: -1, save: -1, proficient: 0 },
      dex: { value: 16, mod: 3, save: 3, proficient: 0 },
      con: { value: 14, mod: 2, save: 2, proficient: 0 },
      int: { value: 10, mod: 0, save: 0, proficient: 0 },
      wis: { value: 10, mod: 0, save: 3, proficient: 1 },
      cha: { value: 18, mod: 4, save: 7, proficient: 1 },
    },
    skills: Object.fromEntries(
      SKILL_KEYS.map((k) => [k, { dec: { total: 7, passive: 17, proficient: 1 }, ste: { total: 9, passive: 19, proficient: 2 } }[k] ?? { total: 0, passive: 10, proficient: 0 }])
    ),
    hp,
    ac: 14,
    init: 3,
    speed: { walk: 30, units: 'ft' },
    senses: { ranges: { darkvision: 120 }, units: 'ft', special: '' },
    spellcasting: { ability: 'cha', dc: 16, attack: 7 },
    slots: {},
    pact: { level: 3, max: 2 },
    items: {
      rapier: { attacks: [{ name: 'Attack', toHit: 7, damage: [{ formula: '1d8 + 4', types: ['piercing'] }] }] },
      darkness: { uses: 1 },
      ...items,
    },
  };
}

function warlock({ level = 6, extraItems = [], derivedItems = {} } = {}) {
  return {
    name: 'Test',
    cronache: derived({ level, items: derivedItems }),
    type: 'character',
    system: {
      abilities: abilities({ str: [8], dex: [16], con: [14], int: [10], wis: [10, true], cha: [18, true] }),
      attributes: { hp: { max: null }, ac: {}, init: {}, movement: { speeds: {} }, senses: {}, spellcasting: 'cha' },
      details: { alignment: '', xp: { value: 14000 } },
      skills: { dec: { value: 1 }, ste: { value: 2 } },
      traits: {
        armorProf: { value: ['lgt'] },
        weaponProf: { value: ['sim', 'rapier'] },
        languages: { value: ['common', 'elvish'], custom: 'Segni' },
      },
      tools: {},
      currency: { gp: 12 },
    },
    items: [
      { type: 'race', name: 'Elf (Drow)', system: { movement: { speeds: { walk: '30' }, units: 'ft' }, senses: { ranges: { darkvision: 120 } } } },
      {
        type: 'class',
        name: 'Warlock',
        system: { identifier: 'warlock', levels: level, hd: { denomination: 'd8' }, spellcasting: { progression: 'pact' }, advancement: hpAdvancement(level) },
      },
      { type: 'equipment', name: 'Leather Armor', system: { equipped: true, type: { value: 'light' }, armor: { value: 11 } } },
      {
        _id: 'rapier',
        type: 'weapon',
        name: '+1 Rapier',
        system: {
          equipped: true,
          magicalBonus: '+1',
          properties: ['fin', 'mgc'],
          type: { value: 'martialM', baseItem: 'rapier' },
          damage: { base: { number: 1, denomination: 8, types: ['piercing'] } },
        },
      },
      {
        type: 'equipment',
        name: 'Rod',
        system: { equipped: true, attunement: 'required', attuned: true, type: { value: 'rod' }, properties: ['mgc'] },
        effects: [{ transfer: true, system: { changes: [{ key: 'system.bonuses.spell.dc', value: '+1' }] } }],
      },
      { type: 'loot', name: 'Rope', system: { quantity: 1 } },
      { type: 'loot', name: 'Rope', system: { quantity: 2 } },
      { type: 'feat', name: 'Dash', system: { type: { value: '' } } },
      { type: 'feat', name: 'Agonizing Blast', system: { type: { value: 'class' } } },
      { type: 'spell', name: 'Eldritch Blast', system: { level: 0, prepared: 2, method: 'spell', sourceItem: 'class:warlock' } },
      { type: 'spell', name: 'Fireball', system: { level: 3, prepared: 1, method: 'pact', sourceItem: 'class:warlock' } },
      {
        _id: 'darkness',
        type: 'spell',
        name: 'Darkness',
        system: { level: 2, prepared: 2, method: 'spell', sourceItem: 'race:elf-drow', uses: { max: '1', recovery: [{ period: 'lr' }] } },
      },
      { type: 'spell', name: 'Bane', system: { level: 1, prepared: 0, method: 'spell', sourceItem: 'class:cleric' } },
      ...extraItems,
    ],
  };
}

describe('fromFoundry', () => {
  const sheet = fromFoundry(warlock(), { data: '2026-11-24', sessione: 13 });

  it('takes the derived numbers from the macro', () => {
    assert.equal(sheet.livello, 6);
    assert.equal(sheet.competenza, 3);
    assert.equal(sheet.pf, 8 + 5 * 5 + 2 * 6);
    assert.equal(sheet.ca, 14);
    assert.equal(sheet.caratteristiche.cha.salvezza, 7);
    assert.equal(sheet.abilita.ste.bonus, 9);
    assert.equal(sheet.percezionePassiva, 10);
    assert.equal(sheet.velocita, '30 ft');
    assert.deepEqual(sheet.sensi, ['Darkvision 120 ft']);
  });

  it('rejects a plain export without the macro values', () => {
    assert.throws(() => fromFoundry({ ...warlock(), cronache: undefined }, { data: '2026-11-24' }), /foundry-macro/);
  });

  it('builds attacks from the attack activity', () => {
    assert.deepEqual(sheet.attacchi, [{ nome: '+1 Rapier', bonus: 7, danni: '1d8+4 piercing' }]);
  });

  it('takes spell DC and pact slots from the macro', () => {
    assert.equal(sheet.incantesimi.cd, 16);
    assert.deepEqual(sheet.incantesimi.patto, { livello: 3, slot: 2 });
    assert.deepEqual(sheet.incantesimi.slot, {});
  });

  it('lists only spells the character can actually cast', () => {
    assert.deepEqual(
      sheet.incantesimi.elenco.map((s) => s.nome),
      ['Eldritch Blast', 'Darkness', 'Fireball']
    );
    assert.deepEqual(sheet.incantesimi.elenco[1], { nome: 'Darkness', livello: 2, preparato: true, sempre: true, usi: '1/long rest', dettagli: {} });
  });

  it('drops basic actions and merges duplicate items', () => {
    assert.deepEqual(sheet.privilegi, [{ nome: 'Agonizing Blast', fonte: 'classe' }]);
    assert.equal(sheet.equipaggiamento.find((i) => i.nome === 'Rope').quantita, 3);
    assert.equal(sheet.equipaggiamento.find((i) => i.nome === 'Rod').sintonia, true);
    assert.deepEqual(sheet.competenze.lingue, ['Common', 'Elvish', 'Segni']);
    assert.deepEqual(sheet.monete, { mp: 0, mo: 12, me: 0, ma: 0, mr: 0 });
  });
});

describe('feature uses', () => {
  it('pairs the derived maximum with the recovery period', () => {
    const actor = warlock({
      extraItems: [
        { _id: 'boon', type: 'feat', name: 'Pact Boon', system: { type: { value: 'class' }, uses: { max: '@abilities.cha.mod', recovery: [{ period: 'lr' }] } } },
        { _id: 'channel', type: 'feat', name: 'Channel Divinity', system: { type: { value: 'class' }, uses: { max: '@scale.warlock.channel', recovery: [{ period: 'sr' }] } } },
      ],
      derivedItems: { boon: { uses: 4 }, channel: { uses: 2 } },
    });
    const uses = Object.fromEntries(fromFoundry(actor, { data: '2026-11-24' }).privilegi.map((p) => [p.nome, p.usi]));
    assert.equal(uses['Pact Boon'], '4/long rest');
    assert.equal(uses['Channel Divinity'], '2/short rest');
    assert.equal(uses['Agonizing Blast'], undefined);
  });

  it('adds the versatile damage, one die up when the weapon has none', () => {
    const actor = warlock({
      extraItems: [
        {
          _id: 'longsword',
          type: 'weapon',
          name: 'Longsword',
          system: { equipped: true, properties: ['ver'], type: { value: 'martialM' }, damage: { base: { number: 1, denomination: 8 } } },
        },
      ],
      derivedItems: { longsword: { attacks: [{ toHit: 2, damage: [{ formula: '1d8 - 1', types: ['slashing'] }] }] } },
    });
    const attack = fromFoundry(actor, { data: '2026-11-24' }).attacchi.find((a) => a.nome === 'Longsword');
    assert.deepEqual(attack, { nome: 'Longsword', bonus: 2, danni: '1d8-1 slashing (1d10-1 slashing two-handed)' });
  });
});

describe('diffSheets', () => {
  it('reports what changed between two levels', () => {
    const before = fromFoundry(warlock({ level: 5 }), { data: '2026-10-01' });
    const after = fromFoundry(
      warlock({ extraItems: [{ type: 'feat', name: "Dark One's Own Luck", system: { type: { value: 'class' } } }] }),
      { data: '2026-11-24' }
    );
    const groups = Object.fromEntries(diffSheets(before, after).map((g) => [g.key, g.voci]));
    assert.deepEqual(groups.values, ['Hit Points: 38 → 45']);
    assert.deepEqual(groups.newFeatures, ["Dark One's Own Luck"]);
    assert.equal(groups.newItems, undefined);
  });
});

describe('fillSheetPdf', () => {
  it('fills the named fields and the spell page', async () => {
    const template = fs.readFileSync(new URL('../assets/scheda-dnd5e.pdf', import.meta.url));
    const sheet = fromFoundry(warlock(), { data: '2026-11-24' });
    const form = (await PDFDocument.load(await fillSheetPdf(template, sheet, { nome: 'Erieth' }))).getForm();
    const value = (name) => form.getFields().find((f) => f.getName().trim().replace(/\s+/g, ' ') === name).getText();
    assert.equal(value('CharacterName'), 'Erieth');
    assert.equal(value('ClassLevel'), 'Warlock 6');
    assert.equal(value('AC'), '14');
    assert.equal(value('SpellSaveDC 2'), '16');
    assert.equal(value('Wpn1 AtkBonus'), '+7');
    assert.equal(value('Stealth'), '+9');
    assert.ok(form.getCheckBox('Check Box 22').isChecked(), 'Charisma save proficiency');
    assert.equal(value('SlotsTotal 21'), '2');
  });
});

describe('spellDetails', () => {
  it('summarizes a spell from structured data only', () => {
    const fireball = {
      system: {
        school: 'evo',
        properties: ['vocal', 'somatic', 'material'],
        activation: { type: 'action', value: 1 },
        range: { value: '150', units: 'ft' },
        target: { template: { type: 'sphere', size: '20', units: 'ft' } },
        duration: { value: '0', units: 'inst' },
        materials: { value: 'bat guano', cost: 0 },
        activities: { a: { type: 'save', save: { ability: ['dex'] }, damage: { parts: [{ number: 8, denomination: 6, types: ['fire'] }] } } },
      },
    };
    assert.deepEqual(spellDetails(fireball), {
      school: 'Evocation',
      casting: '1 action',
      range: '150 ft (20-foot sphere)',
      components: 'V, S, M',
      duration: 'Instantaneous',
      effect: 'DEX save, 8d6 fire',
    });
  });

  it('keeps the base of scaled values and marks concentration', () => {
    const details = spellDetails({
      system: {
        properties: ['concentration'],
        range: { units: 'self' },
        target: { template: { type: 'cube', size: '30 + (@scaling.increase * 5)', units: 'ft' } },
        duration: { value: '10', units: 'minute' },
      },
    });
    assert.equal(details.range, 'Self (30-foot cube)');
    assert.equal(details.duration, 'Concentration, up to 10 minutes');
  });
});

describe('SRD feature text', () => {
  const feature = (name, book, rules = '2014') => ({ name, system: { source: { book, rules } } });

  it('allows only SRD 5.1 features with the 2014 PHB wording', () => {
    assert.ok(isSrdFeature(feature('Sneak Attack', "PHB'14")));
    assert.ok(isSrdFeature(feature('Destroy Undead (CR 1/2)', "PHB'14")));
    assert.ok(isSrdFeature(feature('Eldritch Invocations: Repelling Blast', "PHB'14")));
    assert.ok(!isSrdFeature(feature('Portent', "PHB'14")), 'Divination is not in the SRD');
    assert.ok(!isSrdFeature(feature('Eldritch Invocations: Agonizing Blast', 'XUA23P5')), 'Unearthed Arcana wording');
    assert.ok(!isSrdFeature(feature('Cunning Action', '', '2024')));
  });

  it('turns Foundry HTML and enrichers into plain paragraphs', () => {
    const html = '<p>Deal an extra [[/damage 1d6]] damage; the enemy isn&#39;t &amp;Reference[condition=incapacitated].</p><p>See @UUID[Compendium.x.y]{Turn Undead}.</p>';
    assert.equal(plainText(html), "Deal an extra 1d6 damage; the enemy isn't incapacitated.\n\nSee Turn Undead.");
  });
});
