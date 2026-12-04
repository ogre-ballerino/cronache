#!/usr/bin/env node
// Reads a campaign's Foundry VTT world from here: logs in headless with the
// credentials in sites/<site>/.env (FOUNDRY_SERVER, FOUNDRY_USER, FOUNDRY_PASSWORD).
// - schede <site> [N]: saves every player character's sheet as Foundry has it: the
//   export, plus a `cronache` block with the values Foundry derives at runtime, in sites/<site>/foundry/livello-NN/,
//   the site's snapshot in src/schede/<id>/livello-NN.json. Foundry is the source of
//   truth: a snapshot for the current level is refreshed, keeping the date and session
//   the level was reached at; a new level takes session N and its date.
// - dadi <site> <session number>: the player characters' d20 rolls from that
//   session's night, per character, as JSON for the session's `dadi` field.
// Needs Playwright's browser, installed once: pnpm exec playwright-core install chromium-headless-shell
// Usage: pnpm foundry schede <site> [N] | pnpm foundry dadi <site> <N>

import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { chromium } from 'playwright-core';
import { diceStats } from '../packages/core/lib/dadi.mjs';
import { fromFoundry } from '../packages/core/lib/scheda/dnd5e/foundry.mjs';
import { fail, sessionDate } from './lib/site.mjs';

const [command, site, numero] = process.argv.slice(2);
if (!['schede', 'dadi'].includes(command) || !site || (command === 'dadi' && !numero)) fail('Usage: pnpm foundry schede <site> [session number] | pnpm foundry dadi <site> <session number>');

const root = path.resolve(import.meta.dirname, '..');
const siteDir = path.join(root, 'sites', site);
const env = readEnv(path.join(siteDir, '.env'));
const characters = readCharacters(path.join(siteDir, 'src/content/personaggi'));

const browser = await chromium.launch();
try {
  const page = await join(await browser.newPage(), env);
  if (command === 'schede') await exportSheets(page, numero && Number(numero));
  else await exportDice(page, Number(numero));
} finally {
  await browser.close();
}

async function join(page, { FOUNDRY_SERVER, FOUNDRY_USER, FOUNDRY_PASSWORD }) {
  const status = await (await fetch(`https://${FOUNDRY_SERVER}/api/status`)).json();
  if (!status.active) fail(`No world is running on ${FOUNDRY_SERVER}: launch it from Foundry's setup screen first.`);
  await page.goto(`https://${FOUNDRY_SERVER}/join`);
  // Foundry disables the users already connected.
  const option = page.locator('select[name=userId] option', { hasText: FOUNDRY_USER });
  if (await option.isDisabled()) fail(`${FOUNDRY_USER} is connected to Foundry right now: log out there and run this again.`);
  await page.selectOption('select[name=userId]', { label: FOUNDRY_USER });
  await page.fill('input[name=password]', FOUNDRY_PASSWORD);
  await page.click('button[name=join]');
  await page.waitForURL(/\/game$/, { timeout: 30_000 }).catch(() => fail(`Could not join as ${FOUNDRY_USER}: wrong password?`));
  await page.waitForFunction(() => globalThis.game?.ready, null, { timeout: 120_000 });
  return page;
}

async function exportSheets(page, n) {
  const actors = await page.evaluate(exportActors);
  for (const actor of actors) {
    const id = characters.get(normalize(actor.name))?.id;
    if (!id) {
      console.warn(`${actor.name}: no matching character in src/content/personaggi/, skipped`);
      continue;
    }
    const level = String(actor.items.filter((i) => i.type === 'class').reduce((sum, i) => sum + i.system.levels, 0)).padStart(2, '0');
    write(path.join(siteDir, 'foundry', `livello-${level}`, `${id}.json`), actor);
    const file = path.join(siteDir, 'src/schede', id, `livello-${level}.json`);
    const previous = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
    if (!previous && !n) {
      console.warn(`${id}: new level ${Number(level)}, pass the session that ended with it to save its snapshot`);
      continue;
    }
    const meta = previous ? { data: previous.data, sessione: previous.sessione } : { data: sessionDate(siteDir, n), sessione: n };
    const sheet = fromFoundry(actor, meta);
    const changed = previous ? Object.keys(sheet).filter((k) => JSON.stringify(sheet[k]) !== JSON.stringify(previous[k])) : ['new level'];
    write(file, sheet);
    console.log(`${path.relative(root, file)}: ${changed.length ? changed.join(', ') : 'unchanged'}`);
  }
}

function write(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

// The night of the session: from noon on its date to noon the day after.
async function exportDice(page, n) {
  const date = sessionDate(siteDir, n);
  if (!date) fail(`No session with numero ${n} in sites/${site}/src/content/sessions/.`);
  const from = Date.parse(`${date}T12:00:00Z`);
  const rolls = await page.evaluate(collectRolls, { from, to: from + 24 * 3600e3 });
  const stats = diceStats(rolls.map(({ actor, naturale }) => ({ chi: characters.get(normalize(actor))?.titolo ?? actor, naturale })));
  console.log(JSON.stringify(stats ? { personaggi: stats } : null, null, 2));
  if (!stats) console.error(`Only ${rolls.length} d20 rolls on ${date}: not enough for dice stats.`);
}

// Runs in the page. A roll counts when it has exactly one d20 term, rolled by a
// player character; with advantage or disadvantage, the kept face.
function collectRolls({ from, to }) {
  const players = new Set(game.actors.filter((a) => a.type === 'character' && a.hasPlayerOwner).map((a) => a.id));
  return game.messages.contents
    .filter((m) => m.timestamp >= from && m.timestamp < to && players.has(m.speaker?.actor))
    .flatMap((m) =>
      m.rolls.flatMap((roll) => {
        const d20s = roll.dice.filter((d) => d.faces === 20);
        if (d20s.length !== 1) return [];
        const kept = d20s[0].results.filter((r) => r.active && !r.discarded);
        return kept.length === 1 ? [{ actor: game.actors.get(m.speaker.actor).name, naturale: kept[0].result }] : [];
      })
    );
}

// Runs in the page: each player character as a dnd5e actor export, plus the values Foundry derives at runtime
// (saves, skills, AC, HP, spell DC, attack bonuses, slots, uses), so effects, feats and multiclassing come out as
// Foundry has them (lib/scheda/dnd5e/foundry.mjs reads them).
function exportActors() {
  const number = (v) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : null);
  return game.actors
    .filter((a) => a.type === 'character' && a.hasPlayerOwner)
    .map((actor) => ({ ...actor.toObject(), cronache: derivedValues(actor) }));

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
}

function readEnv(file) {
  if (!fs.existsSync(file)) fail(`Missing ${path.relative(root, file)} with FOUNDRY_SERVER, FOUNDRY_USER and FOUNDRY_PASSWORD.`);
  const vars = parseEnv(fs.readFileSync(file, 'utf8'));
  for (const key of ['FOUNDRY_SERVER', 'FOUNDRY_USER', 'FOUNDRY_PASSWORD']) if (!vars[key]) fail(`${key} missing from ${path.relative(root, file)}.`);
  return vars;
}

// Foundry names ("DonMatteor") matched to the site's characters ("Don Matteor") by title or file name.
function normalize(name) {
  return name.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function readCharacters(dir) {
  const map = new Map();
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.md') && !f.startsWith('_'))) {
    const id = file.slice(0, -3);
    const titolo = fs.readFileSync(path.join(dir, file), 'utf8').match(/^titolo:\s*["']?(.+?)["']?\s*$/m)?.[1] ?? id;
    map.set(normalize(titolo), { id, titolo });
    map.set(normalize(id), { id, titolo });
  }
  return map;
}
