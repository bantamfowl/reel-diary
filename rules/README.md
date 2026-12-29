# Rules summaries

One short "how to play" per board game, shown in the app on the game's sheet, the Rules tab and games tagged "Playing today".

- `src/<BoardGameGeek number>.md`: the text. This is what to edit.
- `summaries.json`: built from those files. Never edit it by hand.
- `node rules/build.mjs`: checks every file and rebuilds `summaries.json`. It refuses to build if a heading is missing or out of order.

## Writing one

Copy the layout of an existing file. The top lines are `title`, `edition`, `basis`, one or more `source: name | https link`, and optionally `warn` (one line shown above the summary). `basis` is `official` if the text was checked against the publisher's own rulebook, wherever it was downloaded, and `copy` if it came from another website's version of the rules.

Then these headings exactly, in this order: What is the game? / How to set up / Your turn / Scoring & winning / How the game ends. After them, optionally: Quick reference / Worth checking.

Peter's rules for the text (29 Dec 2026):

1. **Read the rulebook first, for that exact edition.** Never write from memory. Don't assume similarly named editions match. Keep base game and expansions separate.
2. **Never invent or guess a rule.** If something is unclear or couldn't be read, say so under Worth checking. If no rules can be found, don't write a summary.
3. **Use your own words.** Rulebook text is copyrighted, so never copy it in, and never commit a rulebook.
4. Someone who has never played should be able to sit down and play correctly from it. Exact quantities, order, costs, limits, tie-breakers and important exceptions all matter.
5. What is the game: a few sentences on theme, aim, what players do, competitive or cooperative. How to set up: numbered steps. Your turn: phases in order, every action, what happens between rounds. Scoring: keep points during play separate from points at the end. How the game ends: exact triggers, at once or after the round, player elimination. Don't repeat scoring there.
6. Plain English for newcomers. Explain a game term when it first appears, and use the words printed on the components. No history, strategy, opinions or flavour.
7. Length: simple 300 to 500 words, medium 500 to 800, complex 800 to 1,200, very complex up to 1,500. Being right matters more.
8. Tables of 3 or 4 short columns at most, so they fit a phone.
9. **Check it afterwards**: go back to the source with each number, order, cost, score and end trigger as a list of true or false claims, and fix what's wrong. This caught real mistakes in the first batch.

The text can use paragraphs, `1.` and `-` lists (one level of nesting), tables, `**bold**` and `*italic*`. No HTML or links.

People's own edits live in their lists (`rd.sums`), so changing a file here never overwrites them.
