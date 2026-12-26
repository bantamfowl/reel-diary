# Project notes for AI assistants (Junkie Monkey / reel-diary)

Shared notes for any AI working on this repo (Claude, ChatGPT/Codex, etc.).
Peter (the owner) isn't a developer and uses more than one AI here, and none of
us can see each other's chats. **Read this file first. Update it before you finish.**

## Ground rules for working together

1. **Pull first.** Always start from the latest `main`. Bots also commit here every day (see below), so pull right before you push too.
2. **One assistant at a time.** Don't work in parallel with another assistant on this repo.
3. **Big changes go on a branch with a pull request** so Peter can review them. Small, safe changes can go straight to `main`.
4. **Update this file** before you finish: add a line to the log at the bottom, and fix anything here that's no longer true.
5. **Explain things to Peter in plain English.** No jargon without a short explanation.
6. **Add `[skip ci]` to commit messages** unless you actually want a workflow to run.

## What this project is

**Junkie Monkey** (repo name `reel-diary`, its original name) is a personal tracker web app for films, TV, books, games, music, board games and tabletop RPGs. It's a single-page **PWA** (installable web app) with no build step, hosted as static files (`.nojekyll` suggests GitHub Pages).

- `index.html`: the whole app (about 2,000 lines of HTML/CSS/JS in one file).
- `sw.js`: service worker for offline use. **Bump `const V = 'jm-v1'`** when changing cached shell files, so phones pick up the new version.
- `manifest.json`, icons, `splash/`: PWA install assets (iPhone splash screens).
- `supabase/`: optional cloud sync and accounts. `setup.sql` creates per-user data with row-level security; the first account becomes admin. `functions/bgg` and `functions/igdb` are Supabase Edge Functions (BoardGameGeek and IGDB proxies). Peter deploys these by pasting the code into the Supabase dashboard.
- Data sources: TMDB (films/TV, user supplies their own token), JustWatch via TMDB, IGDB, RAWG, OMDb, BoardGameGeek, Wikipedia/Wikidata, Discogs, Data Thistle (UK cinema times).

## GitHub Actions (scheduled bots)

The repo is **public**, so Actions minutes are free here, but keep things lean anyway.

| Workflow | Runs | What it does |
|---|---|---|
| `showtimes.yml` | daily 05:00 UTC, or on push to `showtimes/fetch.mjs` | Fetches cinema times into `showtimes/data.json` (needs `DATATHISTLE_TOKEN` secret). |
| `prices.yml` | daily 06:15 UTC, or on push to `prices/track.mjs` / `prices/watch.json` | Checks UK game prices into `prices/data.json` (needs `SUPABASE_SECRET`). |
| `keepalive.yml` | daily 05:40 UTC | Keeps the free Supabase project from pausing. |

The price and showtime bots **commit to `main` daily**. Expect their commits and pull before pushing.

## Hard rules

- Never commit API keys, tokens or the Supabase service/secret key. Repo secrets live in GitHub Settings → Secrets. The public Supabase URL in workflows is fine.
- Users' lists live in their browser (and optionally Supabase). Don't break the backup/restore format or the localStorage keys without a migration.

## Current status / open threads

- Recent work: TV grouping ("Caught up", "Not out yet").

## Log (newest first)

Add one line per working session: date, who, what changed.

- 2026-12-26, Claude: RPG covers for a whole game line (`rpg/…` ids) now pick the core book by title and number of ratings (`lineOf`/`bestBook` in the `bgg` function). Before, a line with hundreds of third-party modules could show one of those (Mothership showed The Black Heart of Paradise). Saved RPGs are looked up once more (`e.core` 1 → 2, `e.bchk3`).
- 2026-12-26, Claude: one look for "selected" on every choice button: green with a tick (`.btn.on`, `.want.on`, `.chip.sel`, colour `--sel`); unselected is an outline (`ghost`); red means an action to press. A tapped choice goes green and pulses at once (`.busy`, any button in `BUSYSEL`) while it saves, and is usable again if saving fails. Board game, RPG and TV search results now show what's already saved (`cBtns`, `tvResBtns`); before, Want/Own there never changed after a tap. Tapping a choice that's already set on a card opens its sheet, where Remove is. Add new choice buttons to `BUSYSEL`.  Also covers player pickers, the UK-delay choice, tickboxes, hold menus, book search and ranking "Add" results. On purpose NOT green: view/filter/sort chips and tabs (white), tier grades (own colours), favourite stars. The round quick-add button is green before it's tapped too (Peter's earlier choice).
- 2026-12-26, Claude: board game and RPG search also asks BoardGameGeek directly (`bgSearch`), for games too new for Wikidata (e.g. Wingspan Pocket). Those games are saved with ids like `b473508` (board game) or `r123` (RPG book) instead of a Wikidata `Q` id; `isBG(q)` tells them apart, and `cInfo`/`cExtras`/`cCheck` handle both. The `bgg` function gained `search` and `detail` requests. **Peter has to paste the new code into Supabase**; until then the app falls back to the old function, which can only look up one name at a time and has no year or description.
- 2026-12-25, Claude: board game and RPG search also accepts any Wikidata item with a BoardGameGeek or RPGGeek id (`isC`, `CGEEK`), not just items typed as board games. Over 1,600 card, dice and party games (e.g. Magical Athlete) were missing before.
- 2026-12-24, Claude: forgiving search in every section. `near(q, ...names)` scores likeness from 0 to 1 (typos, accents, word order, joined words, numbers). Each source is asked normally first; only if nothing solid comes back does the wider search run: `tmdbFind`, `olFind`, `mbArtists`/`mbAlbums`, `gFind1`, `cSearch`. The wider search uses word beginnings (`stems`/`variants`) and Wikipedia's text search (`wpFind`), which corrects spelling and knows other names ("sixth world" is Shadowrun). Board games and RPGs also match against a list of every Wikidata name and alias (`cIndex`, about 200 KB, kept a week in the `names-v1` cache). Use these helpers for any new search box. Film and TV search also tries a number's other spellings (`numSwaps`: "oceans 11" is Ocean's Eleven) and ranks well-known titles above unknown ones that aren't an exact match. Imports keep strict matching on purpose. Don't ask Open Library for `editions` fields in wildcard searches: it times out.
- 2026-12-23, Claude: film sheets show worldwide box office (`boxOffice`/`money`) from TMDB's `revenue` field (US dollars, 0 = unknown), tapping through to the film's Box Office Mojo page. Don't fetch Box Office Mojo's own numbers: IMDb's rules forbid scraping. Released films with no figure get just the link.
- 2026-12-23, Claude: the app now reloads itself when it's brought back to the front and a newer version is live (`verNow`), unless a sheet is open or something is being typed. Before this, a phone could keep running old code for days; that's why the fridge's games screen was missing.
- 2026-12-23, Claude: opening "Show on the fridge" always resends the scores and says what was sent. The fridge page skips the games screen while the published copy has no `games` (sent by an app from before that update).
- 2026-12-23, Claude: the fridge page rotates every 15 seconds (`EVERY`) between Most wins, Best win rate (no minimum number of plays, so occasional players can lead) and Games played; tapping the board moves on. The published copy now also has `games` (title, box art link, plays, last date and winners, latest 12, from `frGames`); notes are never published.
- 2026-12-23, Claude: the "Show on the fridge" sheet says how many plays count and lists the ones that don't, with the reason (no players, no date, before the start date) and an Edit button (`frMissed`).
- 2026-12-23, Claude: Christmas leaderboard for Peter's Samsung Family Hub fridge: `xmas/` (public page, old-browser-safe JS/CSS on purpose, `xmas/#demo` shows example scores). The app publishes names, wins and plays only to one row in `shared_boards` after each sync (`frSync`/`frPush`, on/off in Tabletop › Leaderboard › "Show on the fridge", `S.fridge={code,from?}`); the page reads it through the `shared_board(code)` function every minute, so the table can't be listed. Needs `supabase/fridge.sql` run once (also in `setup.sql`); the app walks the owner through it. sw.js leaves `xmas/` alone, bumped to jm-v4. `awake.mp4` is a blank looping video behind the "Keep the screen on" button.
- 2026-12-21, Claude: favourite and sort players. `fav` on a player lists them first everywhere (`plSort`), then by `S.sort.players`: own (the order of `PL`, moved with the arrows via `plMove`), az or plays. Remove moved inside a player's Edit view. The leaderboard still ranks by wins.
- 2026-12-21, Claude: the play form has an "Edit names" button (`PF.ed`, `pfNames`) that renames players in place without losing the date, note or picks. Player names drop stray commas (`plClean`), and typing "Ellen, Peter" adds two people (`plAddAll`). Date boxes in `.field` use `appearance:none` because iPhone's native date box ran past the edge of the sheet.
- 2026-12-21, Claude: renaming a player now has explicit Edit / Save / Cancel (`openPlayers(id)`, `plRename`). Don't rely on an input's `change` event inside a sheet: closing the sheet removes the focused input, so the edit can be lost, mainly on iPhone.
- 2026-12-21, Claude: board game players and leaderboard. Players are `PL` (localStorage `rd.players`, synced, in backups): `[{id,name,off?}]`; removing someone who is on a play only sets `off` so old results keep their name. Board game plays gained optional `who` (player ids) and `won` (winner ids; several or none allowed), so old plays need no migration. Shared play form `playFields`/`plPick` (state `PF`), `openPlay` edits a logged play (Edit button in History and on the game sheet; RPG sessions can be edited too, without players). One-tap "Log a play today" saves the play, then opens it to pick players if any exist. New Tabletop tab #tabletop/leaderboard (`lbBody`/`lbTable`, range in `rd.lb`, this device only): wins, plays and win % for a preset or custom date range; undated plays only count in All time.
- 2026-12-21, Claude: half-star ratings for films and video games (the only sections with ratings). Stored as numbers 0 to 5 in 0.5 steps in the same `rating` field, so no migration. `starsHTML(v)` shows a rating, `rateHTML(v, attrs)` is the tap-or-slide input (a hidden range input fires `change`). Letterboxd and Sofa Time imports keep halves; importing Letterboxd again corrects ratings an earlier import had rounded.
- 2026-12-19, Claude: Import from other apps (Settings › "Import from Letterboxd, StoryGraph, Sofa Time or IGN", `openImport`). One file picker auto-detects: Letterboxd zip/CSVs (`impLB`, matched to TMDB by name + year; diary URIs are per entry so never key on them; skips deleted/ orphaned/ folders; half stars rounded at the time, kept since 2026-12-21), StoryGraph CSV (`impSG`, Open Library by ISBN then title + author; DNF left out), anything else is treated as Sofa Time (`impSofa`): its export format isn't published, so it scans every CSV/JSON in the zip for TMDB ids, season/episode numbers, dates and statuses. **Check it against a real Sofa Time export when one turns up.** IGN Playlist has no export, so there's a paste-a-list box (`impList`) for games/films/TV/books. Zips are opened in the browser (`unzipText`, DecompressionStream). New Books "Want to read" list: `TBR`, localStorage `rd.tbr` (synced, in backups), shown on Books › Now with the green tick (`bw|key`), plus a Want to read button on book sheets. sw.js bumped to jm-v3.
- 2026-12-17, Claude: sheet green button becomes "Done"/"Save" once you change anything in the sheet (`QAD`, reset when a new item opens): it submits an open diary/play form, otherwise closes the sheet. Stops it marking a show finished after ticking episodes. TV sheet: Episodes now sit above the trailers.
- 2026-12-17, Claude: "No date yet" chip on the Film, TV, Game and Book calendars (`TBA` state, `vTBA`/`tbaCard`, cache `rd.tba:<sec>` per day). Shows big announced titles with no release date so they can be browsed and added. Hand-picked list in `announced.json` (edit it to add/remove titles; entries that get a date or come out drop off automatically because each is checked against TMDB / IGDB / Wikidata). TV also pulls TMDB discover `with_status=1|2` shows with no air date; games also pull IGDB's most-hyped undated games when signed in. Books are hand-picked only (Open Library has placeholder years for unpublished books, so it's only used for covers).
- 2026-12-17, Claude: green tick (`.rqa`, `rqB`/`rqOpts`/`rqDo`/`rqMenu`/`rqTap`) on list rows and poster cards in every section's Now/library lists (films, TV posters, games, albums, board games/RPGs, books reading and up next). Tap does the next step, hold (and slide) opens every status option via the shared long-press `lpMenu`. Replaced the old row buttons Finished / Start playing / Log a play today / Start reading / I've read it. Rankings grading hold menu now also offers Add to queue for Tabletop, RPG, TV seasons and Start reading for Books.
- 2026-12-17, Claude: Books now has a Trailers tab (#books/trailers, `vBookTrailers`, chip state `BTF`): finds films/TV based on your books or their series via Wikidata (P648 Open Library work id, P144 based on, P179 series, P4947/P4983 TMDB ids), shows their TMDB trailers in the shared `vidFeed` layout, plus book trailers from Wikidata P1651. Obscure adaptations (<20 TMDB votes, older than last year) are skipped to drop fan films. Every section now has a trailers/videos tab. sw.js bumped to jm-v2.
- 2026-12-17, Claude: calendar month arrows are now centred SVG chevrons (class `mar`) on every calendar; `calFoot()`/`calMore()` make every calendar continuous: scrolling near the end of the list renders the following months underneath (up to 12, list view only) by calling the month's view function into a scratch div with the month state briefly advanced (`CALK` maps each calendar to its state and view).
- 2026-12-17, Claude: created this notes file. No code changes.
