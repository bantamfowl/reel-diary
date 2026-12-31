# Points and box contents for miniatures games

Read by "Build from my kits" in Tavern > Lists. Only facts are kept here: names, ranks, points, threat, upgrade slots, affiliations and what's in each box. **Never add card or rules text or pictures**, they're copyrighted.

Points are as of 1 December 2026. When the publisher updates them, change the numbers and the `date` at the top of the file. Nothing refreshes them automatically.

## legion.json (Star Wars: Legion)

- Sources: Atomic Mass Games' unit and upgrade card PDFs (December 2026) and the "Points Adjustments" in its Errata Reference, which replace printed points. Units with no card PDF come from legion.takras.net.
- `units`: `id`, `n` name, `sub` title, `f` factions (keys of `fac`), `r` rank (`com op corps sf sup hvy fl`, `cp` = a counterpart, only added as an upgrade), `p` points, `u` most copies of that name, `sl` upgrade slots, `b` the model it shares with other units, `d` detachment (needs one of these units each), `merc` mercenary, `t` `v` vehicle or `e` emplacement (nothing = trooper).
- `ups`: `s` slot, `for` only these units, `f` only these factions, `t` only these unit types, `own` needs this model from a kit, `u` most copies.
- `bases`: names for shared models. `kits`: `has` = [[model, how many units]]. A kit's `id` is the code printed on the box, without the shop's FFG or AMG in front (`SWL` older boxes, `SWQ` newer). An id starting `u-` means the code isn't known, and the app shows none. `old` turns ids from before the codes were added into today's ones, so ticked kits carry over: never remove it, and add to it if an id changes. Codes come from shop listings; contents of a few older sets (the two core sets and the Battle Force boxes) are the units they can field.
- Not listed: Shadow Collective (SWL90), Rebel Pathfinders (SWL32), Royal Guards, Palpatine and Mandalorian boxes whose units have no built-in points; Ki-Adi-Mundi and Shaak Ti in SWQ143.
- Left out: units only allowed in Battle Forces, and TIE/ln, V-wing and Vulture Droid (points not found). BX-series Droid Commandos are 64 on the card PDF, though legion.takras.net says 60.
- Not modelled: Battle Forces, Field Commander, Associate and Allies of Convenience. Lists are still legal without them.

## mcp.json (Marvel: Crisis Protocol)

- Sources: Atomic Mass Games' August 2026 stat cards (threat is on the card) and the affiliation list effective 1 December 2026. Newer characters come from published previews.
- `units`: `w` alter ego (one of each per team), `p` threat. `aff`: `l` leaders, `m` members. A team is affiliated when more than half of it belongs; a leader isn't required.
- Left out (threat not known yet): America, Kate Bishop, Patriot, Hulkling, Speed, Wiccan, Prime Sentinel.

## Cards that go with a list (added 31 December 2026)

Names and what each card needs, never what it does.

- `mcp.json`: `tac` Team Tactics cards (`a` affiliation, `c` one character from each group, `x` none of these characters, `na` not with this affiliation, `res` restricted, 2 per roster), `sec` and `ext` crisis cards with their threat `t`. Legal cards and the restricted list come from the publisher's Formats document (1 December 2026); needs from its card PDFs, newrecruit.eu and a published card translation (bg2049.blogspot.com). **About 175 of the 371 legal tactics cards are missing** because what they need couldn't be confirmed, mostly ones from newer boxes, so nine affiliations have no card of their own here. Crisis cards are the 25 in the publisher's free PDFs.
- `legion.json`: `cmd` command cards (`p` pips it counts as in a hand, `for` one of these units, `wi` and one of these to be worth taking, `f` faction, `q` units it works with) from the December 2026 "Unit & Command Card Packs", and `bat` battle cards (`recon` is the fixed set for Recon games). Battle Force cards are left out, as are characters whose cards aren't in those PDFs: the app says so.
- Kits with an empty `has` and a `note` are card packs (CA10, CA09): they add no models.
