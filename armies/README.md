# Points and box contents for miniatures games

Read by "Build from my kits" in Tavern > Lists. Only facts are kept here: names, ranks, points, threat, upgrade slots, affiliations and what's in each box. **Never add card or rules text or pictures**, they're copyrighted.

Points are as of 1 December 2026. When the publisher updates them, change the numbers and the `date` at the top of the file. Nothing refreshes them automatically.

## legion.json (Star Wars: Legion)

- Sources: Atomic Mass Games' unit and upgrade card PDFs (December 2026) and the "Points Adjustments" in its Errata Reference, which replace printed points. Units with no card PDF come from legion.takras.net.
- `units`: `id`, `n` name, `sub` title, `f` factions (keys of `fac`), `r` rank (`com op corps sf sup hvy fl`, `cp` = a counterpart, only added as an upgrade), `p` points, `u` most copies of that name, `sl` upgrade slots, `b` the model it shares with other units, `d` detachment (needs one of these units each), `merc` mercenary, `t` `v` vehicle or `e` emplacement (nothing = trooper).
- `ups`: `s` slot, `for` only these units, `f` only these factions, `t` only these unit types, `own` needs this model from a kit, `u` most copies.
- `bases`: names for shared models. `kits`: `has` = [[model, how many units]]. A kit with an id starting `u-` is a single unit sold in an older box.
- Left out: units only allowed in Battle Forces, and TIE/ln, V-wing and Vulture Droid (points not found). BX-series Droid Commandos are 64 on the card PDF, though legion.takras.net says 60.
- Not modelled: Battle Forces, Field Commander, Associate and Allies of Convenience. Lists are still legal without them.

## mcp.json (Marvel: Crisis Protocol)

- Sources: Atomic Mass Games' August 2026 stat cards (threat is on the card) and the affiliation list effective 1 December 2026. Newer characters come from published previews.
- `units`: `w` alter ego (one of each per team), `p` threat. `aff`: `l` leaders, `m` members. A team is affiliated when more than half of it belongs; a leader isn't required.
- Left out (threat not known yet): America, Kate Bishop, Patriot, Hulkling, Speed, Wiccan, Prime Sentinel.
