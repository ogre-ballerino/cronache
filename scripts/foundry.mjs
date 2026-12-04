#!/usr/bin/env node
// Reads a campaign's Foundry VTT world from here: logs in headless with the
// credentials in sites/<site>/.env (FOUNDRY_SERVER, FOUNDRY_USER, FOUNDRY_PASSWORD).
// - schede <site> [N]: saves every player character's sheet as Foundry has it: the
//   export (as scripts/foundry-macro.js makes it) in sites/<site>/foundry/livello-NN/,
//   the site's snapshot in src/schede/<id>/livello-NN.json. Foundry is the source of
//   truth: a snapshot for the current level is refreshed, keeping the date and session
//   the level was reached at; a new level takes session N and its date.
// - dadi <site> <session number>: the player characters' d20 rolls from that
//   session's night, per character, as JSON for the session's `dadi` field.
// Needs Google Chrome (or CHROME pointing at a Chromium build).
// Usage: pnpm foundry schede <site> [N] | pnpm foundry dadi <site> <N>

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { diceStats } from '../packages/core/lib/dadi.mjs';
import { fromFoundry } from '../packages/core/lib/scheda/dnd5e/foundry.mjs';

const [command, site, numero] = process.argv.slice(2);
if (!['schede', 'dadi'].includes(command) || !site || (command === 'dadi' && !numero)) fail('Usage: pnpm foundry schede <site> [session number] | pnpm foundry dadi <site> <session number>');

const root = path.resolve(import.meta.dirname, '..');
const siteDir = path.join(root, 'sites', site);
const env = readEnv(path.join(siteDir, '.env'));
const characters = readCharacters(path.join(siteDir, 'src/content/personaggi'));

// Headless Chrome sometimes quits while Foundry loads: start over, up to three times.
for (let attempt = 1; ; attempt++) {
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
  try {
    const page = await join(await browser.newPage(), env);
    if (command === 'schede') await exportSheets(page, numero && Number(numero));
    else await exportDice(page, Number(numero));
    break;
  } catch (error) {
    if (attempt === 3 || !/has been closed/.test(error.message)) throw error;
    console.error(`The browser closed (attempt ${attempt}), retrying…`);
  } finally {
    await browser.close().catch(() => {});
  }
}

async function join(page, { FOUNDRY_SERVER, FOUNDRY_USER, FOUNDRY_PASSWORD }) {
  const status = await (await fetch(`https://${FOUNDRY_SERVER}/api/status`)).json();
  if (!status.active) fail(`No world is running on ${FOUNDRY_SERVER}: launch it from Foundry's setup screen first.`);
  await page.goto(`https://${FOUNDRY_SERVER}/join`);
  await page.selectOption('select[name=userId]', { label: FOUNDRY_USER });
  await page.fill('input[name=password]', FOUNDRY_PASSWORD);
  await page.click('button[name=join]');
  await page.waitForURL(/\/game$/, { timeout: 30_000 }).catch(() => fail(`Could not join as ${FOUNDRY_USER}: wrong password, or the user is already connected.`));
  await page.waitForFunction(() => globalThis.game?.ready, null, { timeout: 120_000 });
  return page;
}

async function exportSheets(page, n) {
  const macro = fs.readFileSync(path.join(root, 'scripts/foundry-macro.js'), 'utf8');
  const actors = await page.evaluate(`(async () => { globalThis.cronacheHeadless = true; ${macro} })()`);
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
    const meta = previous ? { data: previous.data, sessione: previous.sessione } : { data: sessionDate(n), sessione: n };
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
  const date = sessionDate(n);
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

function readEnv(file) {
  if (!fs.existsSync(file)) fail(`Missing ${path.relative(root, file)} with FOUNDRY_SERVER, FOUNDRY_USER and FOUNDRY_PASSWORD.`);
  const vars = Object.fromEntries(
    fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])
  );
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

function sessionDate(n) {
  const dir = path.join(siteDir, 'src/content/sessions');
  for (const file of fs.readdirSync(dir)) {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    if (new RegExp(`^numero:\\s*${n}\\s*$`, 'm').test(text)) return text.match(/^data:\s*(\S+)/m)?.[1];
  }
  return undefined;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
