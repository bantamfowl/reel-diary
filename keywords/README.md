# Keyword explanations for the crib sheet

Read by the crib sheet (Tavern > Lists > a list > Crib sheet, and Playing today). Edit `src/`, then run `node keywords/build.mjs`, which checks everything and writes `keywords/<game>.json`. Change `DATE` in `build.mjs` when the words change, so phones that saved a crib sheet make it again.

**Write in our own words.** Never paste card or rulebook text. One or two short sentences, saying what happens at the table.

## Format

- `src/<game>.txt`: `Name | group | what it does | what to look for on the card (optional)`. A name ending in ` X` has a number on the card, and X in the words is swapped for it. Groups and their headings are `CBG` in `index.html`. The last part is a regular expression run on the card's name, type, stats and words (Magic: the words only).
- `src/legion-units.txt`, `src/mcp-units.txt`: which keywords each unit has, by its `id` in `armies/*.json`. Lines starting `+` are Legion upgrades. Names and numbers only.

## Where it comes from (31 December 2026)

- Magic (`mtg`): keyword names come with each card from Scryfall. Explanations checked against reminder text on current cards. A newer keyword that isn't here shows the reminder text from the player's own card.
- Star Wars: Legion: Core Rulebook of 7 December 2026, and the December 2026 card PDFs read by OCR. The OCR drops a thin 1, so a missing number was taken as 1. Lines ending `| t` come from legion.takras.net because there is no card PDF, so they are less certain. The numbers for Obi-Wan Kenobi (Mounted Jedi General) and Hondo Ohnaka aren't known, nor the T-65 X-wing's unit keywords. About 34 upgrades aren't matched and the app says to check the card.
- Marvel: Crisis Protocol: Core Rulebook and stat cards of August 2026. 15 newer characters have no stat card yet (the build lists them).
- Lorcana: reminder text on every set's cards (Lorcast).
- Pokemon and Yu-Gi-Oh!: long-standing rules from general knowledge, **not** checked against the current rulebooks. The app says so.
- Other games have no built-in words. Their crib sheet uses the player's own rulebook and typed or photographed cards.
