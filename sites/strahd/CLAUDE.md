# Curse of Strahd — site notes

Companion site for a Curse of Strahd (D&D 5e) campaign, at strahd.ogreballerino.com. The general conventions are in the root `CLAUDE.md`; this file adds what's specific to this campaign.

- **Labels:** the default ones — Diario, Personaggi, Png, Luoghi; "Sessione" for a session.
- **Reference:** the official Curse of Strahd module, for canonical spelling and ambiguous details; the source to consult is set in `CLAUDE.local.md` (gitignored). Spoiler rules apply.
- **Sources:** session recordings and their transcripts live in `audio/` (gitignored).

## Frontmatter

- `personaggi/`: `classe` (e.g. "Chierico di Lathander"); `stato` is `vivo`|`morto`|`scomparso`|`ritirato`.
- `png/`: `stato` is `vivo`|`morto`|`scomparso`|`sconosciuto`.
- Sessions have no `stagione`.
- Sessions 06–15 (11 Feb–29 Apr 2026, counted from the group's chat and the Roll20 log) have no journal yet: their numbers are reserved (the home page and the diary show them as one «In ricostruzione» row, which goes as they're written), and the players are sending their memories of them. Write them with those numbers, never renumber again.
- `fili/` is enabled, labelled "Trame": the open questions are threads there, not a section of the overview. Threads opened in the unrecorded sessions 06–15 take as `capitolo` the first recorded session that mentions them, or 16, the first after the gap.

## Site-specific notes

- The thread «La lettura dei tarocchi» opens with Madama Eva's five cards, each with its state (*da trovare*, *forse trovata*, *trovato*…) and what the group knows of it: update them when a session moves one forward.
- Dark mode follows the system setting (the color tokens in `src/styles/theme.css`); the map keeps the light palette.
- The map (`/mappa`, `src/pages/mappa.astro`) uses an engraved background image (`public/images/mappe/barovia.webp`: its printed labels, title and compass removed to avoid spoilers; it keeps the drawn roads and the buildings of places the party knows) that fades into the page through the `.map-fog` edge, in either colour scheme; `public/images/mappe/og.png` is its link preview. On top of it, in 1920x1208 coordinates, sit only Barovia's "headline" places (not stops inside a settlement, e.g. the shops in Vallaki): pins placed by hand in the `nodes` array (`labelBelow: true` moves a label under its pin when it would overlap a neighbour's), roads in `travelledRoads` (red) or `knownRoads` (dashed). A pin shows as visited when any session lists the place in `luoghiVisitati`. The rings marking where the party is now go on the last pinned place in the latest session's `luoghiVisitati`, so list the places there in the order the group reached them. When the party reaches a new place, add its pin and move the road from known to travelled; don't invent coordinates — leave new pins for the user to place.
- Renaming a place also means updating its id in the map's `nodes` array.
- Character sheets are on (`features.schede`), with Foundry as their source of truth (2014 rules, Plutonium): after every session, `pnpm foundry schede strahd <N>` refreshes the current level's snapshots (items, coins, everything) and starts a new one for whoever levelled up, with session N. Fix a wrong sheet in Foundry, never in the JSON. The exports, as checked and corrected, live in `foundry/livello-NN/` (gitignored: Plutonium fills them with the books' text, which must not reach the public repo).
- The next session date is set from Discord with `/next` (the `discord-bot` skill); the home page reads it from the bot.
- **Dice:** the Foundry world's address and login are in `.env` (gitignored): `pnpm foundry schede strahd` exports the characters, `pnpm foundry dadi strahd <N>` a session's rolls (the `new-session` skill's dice step). Madama Eva writes `dadi.discorso`. Sessions 01–23 were played on Roll20: the dice of 21–23 came from the old Directus `rolls` collection, those of 02–04 and 17–19 from the Roll20 chat log (01, 05, 16 and 20 have fewer than ten rolls). The log's rolls for 06–15, per character and in order, are in `audio/dadi-roll20.json` (made by `audio/dadi-roll20.py`): pass a session's list to `diceStats` when writing it.
- **Discord letter:** Strahd von Zarovich writes it (`promemoria.lettera`, see the `new-session` skill), from his castle: aristocratic, sardonic, cruelly courteous, an invitation that sounds like a threat. Signed «S.».
