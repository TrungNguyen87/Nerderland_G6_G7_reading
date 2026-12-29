# Project memory for Claude Code sessions

This file is for continuity between sessions on this repo. Keep it updated
(append to "Session log", don't rewrite history) rather than treating it as
disposable scratch notes.

## What this project is

Leeskampioen: a static (no backend, no build step) Dutch reading + spelling
game for groups 6–7, deployed to GitHub Pages. Full feature description is
in `README.md`; deployment mechanics are in `DEPLOY.md`. Don't duplicate
that content here — this file is for things a session needs to know
*before* reading the code, and a log of what changed and why.

## Always do this before committing

```bash
node tools/validate.js     # checks data/*.js and js/i18n.js, no dependencies, seconds
node tools/smoke.mjs       # plays the whole game in a real browser via Playwright
node tools/puzzles.mjs     # the reading puzzles, Woordvier, escape rooms and the 4-chapter sagas, in depth
```

`smoke.mjs` needs the `playwright` npm package (`npm install --no-save
playwright` — don't commit a `package.json`/lockfile for this, the project
intentionally has none). Browsers are pre-installed in this environment at
`/opt/pw-browsers`; if `chromium.launch()` can't find a matching build, run
it with `PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium-<version>/chrome-linux/chrome
node tools/smoke.mjs` rather than letting Playwright try to download a new one.
All three must be clean before pushing — this is the project's entire CI (`.github/workflows/check.yml`).

## Architecture facts worth knowing up front

- Everything lives in the browser's `localStorage`. Nothing is ever sent to
  a server — that's an explicit, advertised privacy promise, not an
  oversight. Any future feature that would send data off the device (see
  `docs/plans/multiplayer-mode.md` Phase 2) needs a deliberate decision, not
  a silent addition.
- `js/log.js` defines `Store` (persistence + profiles), `Stats` (turns raw
  events into parent-facing numbers) and `Exporter` (CSV/JSON/HTML
  downloads). `js/app.js` is the reading-game screen logic; `js/spelling.js`
  is the spelling-game equivalent; both call into `Store`/`Stats`.
- **Multiple player profiles** (added in the session logged below): `Store`
  keeps a small registry (`leeskampioen.profiles.v1`) of `{id, name,
  avatar, lastPlayed}` and one full data blob per profile
  (`leeskampioen.v1:<id>`), and exposes `Store.profiles`,
  `Store.activeProfileId`, `Store.createProfile(name, avatar)`,
  `Store.switchTo(id)`. `Store.player` / `Store.events` / `Store.data`
  always refer to whichever profile is currently active — there is only
  ever one "active" profile at a time, shared between actually playing the
  game and viewing the parent dashboard (switching profile in the parent
  view really does switch who's "logged in", by design — kept simple on
  purpose since this is a single shared family device).
  - Old, pre-profile single-blob saves (`leeskampioen.v1`) are migrated
    into a profile automatically on first load after the update. Don't
    "clean up" that legacy key reading path without checking whether real
    users still have unmigrated data.
  - Every event now carries `player: <name>` and export filenames include
    a slugified player name — this was the direct fix for the original
    complaint ("can't tell which kid's log I'm looking at").
- **Rewards live in `js/rewards.js`** (`Rewards.track(ev, amount, extra)`,
  `markPlayedToday()`, `grantChest(src)`, `renderToday()`, …). State is on
  `Store.player`: `quests` (today's 3 quests, reseeded per local day +
  profile id), `dayStreak {last,count,best}`, `questDays`, `chests` (queue of
  unopened boxes), `owned.gift` (album), `missionDay` (the 30-min mission's
  once-per-day guard). Chest coins deliberately bypass `DAILY_COIN_CAP`.
  Gifts are `kind: 'gift', chestOnly: true` items in `data/shop.js` with no
  cost; the shop hides them and shows them in the "Album" tab instead.
- **Groep 8 / arcade / micro-learning** (added 2026-09-25):
  - Reading level 6 (`grade: 8`, "Eindbaas") exists in `LEVELS`; every
    world has exactly one level-6 story (`<topic>-12`). `validate.js`
    requires every topic to have every level, so a new level means a story
    for all ten worlds.
  - Question type `find` = `mc` whose `options` are sentences copied
    verbatim from the story (kept in text order, not shuffled).
    `validate.js` fails if a sentence is not literally in `text.nl` /
    `text.en` — when editing a level-6 story, edit the find options too.
  - Spelling type `build` (`word`, `tiles`, `extra`); compared exactly
    (case-sensitive), unlike `type`. Groep 8 spelling lives in
    `data/spelling.groep8.js`: a level-4 set for each old rule plus five
    new `grade: 8` rules pushed onto `SPELL_CATS`.
  - `js/arcade.js` (`Arcade`): one canvas loop, three game modules
    (Flappy/Runner/Rain) over 15 "duels" built from pick/fill/error spelling
    items or story vocab. `Arcade.debugResolve(ok)` and `Arcade.state()`
    exist for tests. Physics constants are tuned for 9–11-year-olds; after
    changing any of them run `node tools/autopilot.mjs [width]` (full real-
    physics rounds, must end 15/15) — the smoke test only plays 2 duels.
  - `js/woordkist.js` (`Woordkist`): Leitner boxes in `Store.player.kist`
    (`cards[id] = {box, due, seen, ok}`), decks `story` and `idiom`
    (`data/idioms.js`, meanings must be unique).
  - `Rewards` gained tickets (`Store.player.tickets`, default 3 via
    `blankPlayer`, `earn(kind)` gives story 2 / spell 1 / woordkist 1, cap
    20, a game costs 1) and the reading dragon (`Store.player.pet.pts`,
    six stages, arcade feeds it at most 3×/day). Arcade screens are in
    `NO_CLOCK_SCREENS` so games never count as reading time.
- **Nine games, three levels, diplomas, serial stories** (added 2026-09-26):
  - Module objects (`Arcade`, `Woordkist`, `Ladder`, `Books`, `Rewards`…)
    are top-level `const`s, so they are **never on `window`**. Test for
    them with `typeof X !== 'undefined'`, not `window.X` (that bug kept
    the `kist` badge from ever being awarded).
  - `js/arcade.js` is now an engine: `Arcade.register(meta, mod)` adds a
    game (`meta`: id, emoji, hue, nl/en, `cat` arcade|adventure|puzzle|
    strategy, `kind` canvas|dom, `panel`, `hearts`, `decks`, desc/how/
    goal texts); `mod` gets `Arcade.kit` (G, ctx, drawing helpers,
    `current()`, `answer()`, `resolve()`, `bonus()`, `loseHeart()`,
    `endSoon()`, `duels()`, `pairs()`, `searchWords()`, `spd()`,
    `level()`…). Six games live in `js/games/*.js`; Flappy/Runner/Rain are
    still inside `arcade.js`. Each game has 3 levels (word pools groep
    6/7/8, speed ×1/1.1/1.2, points ×1/1.5/2); results are saved as
    `Store.player.games[id][lv] = {stars, best, plays, at}` (the old
    `arcadeBest[id]` record is kept too), the chosen level in `gameSel`.
    `Arcade.debugFast(sec)` and `Arcade.pools()` exist for tests.
  - `js/ladder.js` (`Ladder`) decides what is mastered/closed/next:
    reading level in a world = all its stories ≥⭐⭐; spelling set ≥⭐⭐;
    game level ≥⭐⭐ (⭐ opens the next); serial chapters 1–2 ≥⭐⭐, book =
    last chapter ≥⭐. The top rung of each ladder never closes. Diplomas
    are `Store.player.diplomas {key: ts}` with keys `read:<topic>:<lv>`,
    `spell:<set>`, `game:<id>:<lv>`, `book:<series>`. Closing is
    `Store.player.lockEasy !== false` (parent switch). `Ladder.sync()`
    awards silently for old saves. The diploma overlay waits while
    `S.screen` is a BUSY screen (arcade/read/quiz/spell/flits/woordkist) —
    tests must close it (`#dip-close`) before clicking on.
  - Serial stories: `addSeries(book)` in `data/bootstrap.js` pushes each
    chapter into `STORY_DB` with `series`, `chapter`, `id <book>-<n>` and
    the topic, and the book into `window.SERIES`. Anything that lists a
    world's stories must filter `!s.series` (`storiesOf`, Ladder,
    validate's topic×level check). `js/books.js` (`Books`) renders the
    shelf and book screen. Chapters are levels 2/4/6 with `recap` (ch 2+)
    and `teaser` (all but last); `find` options must be verbatim, as usual.
- **Reading puzzles, Woordvier, escape rooms, sagas** (added 2026-10-09):
  - Games in `js/games/`: `detective.js` (Speurneus), `treasure.js`
    (Schatkaart), `storypuzzle.js` (Verhaalpuzzel), `fourrow.js` (Woordvier),
    `escape.js` (all escape-room cases). Styles live in `css/puzzles.css`.
    They are `kind: 'dom'` games on the same `Arcade.register()` engine.
  - `meta.free: true` = no ticket (reading puzzles *are* reading, like the
    Woordkist); `decks: ['read']` is a fixed, non-selectable deck; `cat:
    'escape'` has its own heading. Results may return `xpMul`; a module may
    define `relang()` (called by `Arcade.renderHud` when the language flips
    mid-game) and `status()` (the HUD text, must return a string — don't reuse
    that name for internal helpers). `Arcade.module(id)` returns a game's module
    for tests. Test hooks `debugResolve` must advance to the next puzzle by
    themselves when the current one is solved (they silently did nothing before).
  - The three generators are *verified generators*: Speurneus builds a case and
    proves exactly one suspect fits and every clue is needed (pruned DFS over
    bitmasks in `findSet`); Schatkaart re-executes its own text on the real grid
    (`follow`); Verhaalpuzzel cuts sentences with a lookahead-only regex (no
    lookbehind: older iPads). Keep that property when adding clue/op types, and
    never ship a generator that can return `null` into `makeDuels` (loop until it
    doesn't). `tools/puzzles.mjs` stress-tests all of it.
  - Riddles (`data/riddles.js`) are a *deck* ('riddle') for every duel game:
    duel = `{right: answer, wrongs, prompt: riddle}`; `d.riddle` makes
    `promptText()` show it in the bar above the game. The validator rejects a
    riddle whose text contains its answer.
  - Escape rooms are data (`data/escape.*.js`, `addEscape`, format documented at
    the top of `js/games/escape.js`). `validate.js` replays each room
    (`escapeSolvable`) and fails if the exit can't open or a code is printed in a
    text. A case may hold several rooms per level: the child gets the next
    unsolved one (`Store.player.escape[case][room] = stars`). Puzzles that depend
    on Dutch spelling (acrostic, letter shift) show the Dutch text in English
    mode too, with an English instruction.
  - Books may have more than 3 chapters: the validator only forbids a chapter
    being *easier* than the previous one (after groep 8, carry on at level 6).
    `more: true` → "Wordt vervolgd…" card, last chapter must have a teaser;
    `ideas` = writing prompts. A finished book lets the child write the next
    chapter (`Store.player.myChapters[bookId]`, drafts in `chapterDraft`),
    rendered in `js/books.js`, +15 XP, badge `writer`, and in the HTML report.
    The three sagas (`kruimel`, `otter`, `dom`) are 4 chapters at levels 2/3/4/6.
  - The `allgames` badge ignores escape rooms on purpose (cases keep being added).
- **More spelling, a daily dictation, a verb trainer** (added 2026-10-12):
  - Nine more rules live in `data/spelling.extra.js` (loaded after the groep 8
    file), each with `fresh: true` (a "Nieuw" pill until the first set is
    done). `Spell.renderCats` puts non-groep-8 rules first and groep 8 rules
    after the `.g8-head` heading, so new groep 6–7 rules may be appended to
    `SPELL_CATS` anywhere.
  - `js/dictee.js` (`Dictee`) builds *virtual* sets and plays them through
    `Spell.openSet()`: `set.virtual` ('daily' | 'verbs') skips `spellBest`,
    Ladder and the legendary count; `set.onFinish(r)` returns `{note,
    verbs8}`; `set.again()` replaces "practise again". Each item carries its
    own `cat` — always set it on generated items, Stats and "De regel" rely on
    it. `Spell.wordOf` / `Spell.isOpen` are exported for Dictee.
  - The daily set is frozen per day in `Store.player.dictee.cur` (`{day,
    items}`), seeded with `Rewards.seeded`; `dictee.count` is days played
    (not a streak), stamps 7/14/21/30 grant a `'dictee'` chest, 30 gives the
    `spellmonth` badge. `Store.player.verbs = {best, rounds}`; badge
    `verbhero` = flawless level-3 round. Both are lazily initialised (don't
    put nested objects in `blankPlayer`: it is shallow-merged).
  - `data/verbs.js`: every form is explicit. Complements in `c` must fit ik,
    jij, u, hij and wij in present, past and perfect; verbs with a fixed
    subject (`subj`: het sneeuwt, het vliegtuig landt) only get hij-forms.
    `noIk` skips forms with two correct spellings (ik houd/hou). Generated
    pick sentences end in "(infinitive)"; `sentenceWith` strips that for
    read-aloud. `validate.js` re-derives past and pp of every weak verb.
- Shared helpers in `js/i18n.js`: `localDay(ts)` (use this, never
  `toISOString().slice(0,10)`, which is UTC), `escHtml()` for anything a
  child typed, and `FEEDBACK_EMAIL`.
- `tools/validate.js` greps every `js/` script that `index.html` loads
  (including `js/games/`) and `index.html` itself for `t('key')` /
  `data-i18n="key"` usage to warn about
  unused or missing i18n strings — keep new UI strings wired through
  `t()`/`data-i18n` so this stays useful, not because it fails the build
  (unused-key is only a warning).

## Session log

### 2026-09-15 — player profiles, parent-dashboard profile switcher, multiplayer plan
Prompted by: a parent playing on one shared device with two kids couldn't
tell whose answers were whose in the parent dashboard or in downloaded
reports.

- Added the multi-profile system described above (`js/log.js`, `js/app.js`,
  `index.html`, `css/style.css`, `js/i18n.js`). See `CHANGELOG.md` for the
  user-facing summary.
- Extended `tools/smoke.mjs` to cover the new flow (returning-player chip,
  second-profile creation with no data leakage, parent-dashboard profile
  switch, filename identifies the player). Also hardened its Google-Fonts
  console-error filter to recognize `ERR_CERT_`/`ERR_SSL_` (this sandbox's
  proxy reports blocked external font requests that way instead of the
  `ERR_CONNECTION`/`ERR_NAME_NOT_RESOLVED` the test previously expected) —
  that's an environment quirk, not a defect in the app; real GitHub Pages
  visitors don't go through this proxy.
- Wrote `docs/plans/multiplayer-mode.md`: a draft, phased plan for a future
  "two players compete" mode (asked for, not built yet). Phase 1
  (same-device hot-seat duel) fits the current no-backend architecture;
  Phase 2 (cross-device/live) would be the first feature to send data off
  the device and needs an explicit go-ahead first. Open questions are
  listed at the end of that doc — check with the user before starting
  Phase 1 implementation.
- Both `node tools/validate.js` and `node tools/smoke.mjs` were run clean
  before committing.

**Next likely steps:** if the user wants Phase 1 of the multiplayer plan
built, start there — it's scoped concretely at the bottom of
`docs/plans/multiplayer-mode.md`.

### 2026-09-16 — doubled the story library, one new story per level per world
Prompted by: "add more reading content to each topic."

- Added a second story at every difficulty level of all ten worlds:
  `data/stories.*.js` went from 5 stories each (50 total) to 10 each (100
  total, 680 questions). The level screen already rendered a card per story
  when a level had more than one (`elk niveau kan meerdere verhalen hebben`
  in `js/app.js`'s `renderLevels()`) — this is the first time that code
  path is actually exercised by real content instead of just being ready
  for it.
  - New ids follow the existing `<topic>-<n>` convention, continuing at
    `-6` through `-10` (so `-1..5` are always the original five, `-6..10`
    are always this session's five) — level and id number no longer line
    up 1:1 the way they did when every world had exactly one story per
    level; check each story's own `level` field, don't infer it from the
    id.
  - New subjects were chosen to be clearly distinct from each world's
    existing five (e.g. dieren's new mosquito-adjacent "should zoos
    disappear?" question is a different debate from the existing "should
    we wipe out the mosquito?" one) — see the world table in `README.md`
    for the full list per world.
  - Wrote all ten worlds' new content in parallel via ten background
    subagents (one per `data/stories.*.js` file, so no two agents ever
    touched the same file), each given: the exact story/question JSON
    schema, the validation rules `tools/validate.js` enforces, a
    level-by-level template (question count, skill mix, word-count band)
    reverse-engineered from the existing 50 stories, and five pre-assigned
    subjects with a one-line brief each. Each agent ran `node
    tools/validate.js` itself before reporting back; I re-validated after
    every file landed and committed per-topic once its owning agent's
    report confirmed a pure append (no edits to the original five stories
    in that file). This is a reasonable pattern to repeat for future
    "add more content" requests — the parallelism is the only way ~50
    bilingual stories with schema-correct questions get written in one
    session, but it needs a tight shared spec up front (agents that
    improvise the question-type/skill mix drift from the existing style)
    and a careful integration pass (see below) rather than trusting each
    agent's self-report blindly.
- Fixed a latent bug in `tools/smoke.mjs` this surfaced: its "level 5
  starts locked" check used a hardcoded `nth(4)` (assuming the 5th
  level-card is always the first level-5 card), which only happened to be
  true while every world had exactly one story per level. It now computes
  the actual index — however many level 1-4 stories the first world has —
  instead. Committed and pushed separately before the story content
  landed, since it's a complete, independent fix.
- Verified integration issues that don't show up in any single agent's own
  `validate.js` run: zero duplicate story ids and zero duplicate titles
  across all ten files combined, every world ended up with exactly 2
  stories per level (not, say, 3 at level 1 and 1 at level 3 from a
  miscounted `level:` field), and `git diff` across the whole range of
  story commits shows zero removed/modified lines in the original five
  stories of any file — every change was a pure append.
- Updated `README.md`'s world table (one short subject list appended per
  world) and the "50 stories · 334 questions" stat line, and changed the
  `id: 'dieren-6'` placeholder in the "Adding your own stories" example to
  `dieren-11` since `dieren-6` is now a real story.
- Both `node tools/validate.js` (100 stories, 680 questions, clean) and
  `node tools/smoke.mjs` (full run, including the fixed locked-level
  check) were run clean before the final push. `smoke.mjs` needed
  `PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium-1194/chrome-linux/chrome`
  this session (the installed `playwright` npm package wanted a chromium
  build newer than the one pre-installed in this sandbox).

**Next likely steps:** the ten worlds are now evenly doubled (2 stories per
level each); if more content is wanted, either add a third story per level
across the board (same process as above) or go deeper on specific worlds
the user calls out. If the multiplayer plan (`docs/plans/multiplayer-mode.md`)
comes up again, that's still unstarted and unrelated to this session's work.

### 2026-09-24 — bug sweep, rewards system, more content, feedback email, CI
Prompted by: "debug and fix small errors, polish, improve visuals, add
content, more gifts/characters/rewards to make kids read more, add a
feedback email (nxtrung87@gmail.com), test everything for GitHub deploy."

- Bugs found by reading the code (none were covered by the old smoke test):
  shop equip crashed on an undefined `selectAvatar`; the 30-min mission
  re-paid coins on every reload (flag lived only in memory); mission clock
  ran on home/parent screens; Enter on spelling double-advanced; bonus-round
  quit left live timers; result subtitle invisible (white on white); UTC day
  keys; unescaped child input in innerHTML. Full list in `CHANGELOG.md`.
- New `js/rewards.js` + `data/facts.js`; reward hooks in `app.js`
  (`finishStory`, `checkAnswer`, word-help, `doneReading`, `endFlash`,
  `addXP`) and `spelling.js` (`check`, `finish`). `FX.toast` is now a queue
  (several reward messages arrive at once after a story) and `FX.countUp`
  / `FX.levelUp(text, sub)` were added.
- Content: 10 new level-1 stories `<topic>-11` (so level 1 now has 3
  stories per world, other levels 2), 50 fun facts, 24 shop items, 26
  gifts, 5 badges. Adding badges makes the legendary shop item (needs *all*
  badges) harder — `days7` means it now takes a real week of play.
  Wrote the stories myself this time (no subagents — not requested); same
  template as the existing level-1 stories, and a scratch Playwright run
  answered all 10 from the data to confirm they grade correctly.
- `tools/validate.js`: accepts `kind: 'gift'` (must be chestOnly, no cost),
  validates `FUN_FACTS`, warns on duplicate collectable emoji.
  `tools/smoke.mjs` gained section 7b: quests shown and moving, a gift box
  opens and is used up, album count, buy + wear an icon (catches the equip
  crash), mission pays once across a reload. Animated click targets need
  the animation on an inner element or Playwright never sees them "stable"
  (that is why `#chest-gift` wraps `.gift-inner`).
- Added `.github/workflows/check.yml` (validate + smoke on every push/PR,
  installs Playwright in CI only) and a validate step in `pages.yml` before
  upload. Pages still deploys only from `Main/dutch-reading-game-kids-g67`
  / `main`.
- `node tools/validate.js` and `node tools/smoke.mjs` both clean before
  committing (smoke again needed
  `PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium-1194/chrome-linux/chrome`).

**Next likely steps:** watch the first `Check` workflow run on GitHub (it
installs its own Chromium, so the sandbox's path override does not apply).
Possible follow-ups: more level 2–5 stories so every level has 3; a
"reading buddy" pet that grows with the day streak; the multiplayer plan is
still unstarted.

### 2026-09-25 — groep 8, the arcade, the Woordkist and the reading dragon
Prompted by: "my son already finished all the spelling games — add more
levels and more variety of game play, include groep 8 for spelling and
reading, more interactive games (like Flappy Bird / Mario), micro-learning,
more encouragement; test everything so the GitHub deploy runs smoothly."

- Content (written by me, no subagents — not requested): 30 groep 8
  spelling sets (a level-4 set for each of the 15 rules + 5 new rules × 3),
  10 groep 8 stories (one per world, 383–395 words, 10 questions, 19
  `find` questions in total), 42 idioms. Stories were drafted as separate
  fragments and appended with a small insert script (pure appends — each
  story file only changed its last `}` to `},`).
- New engine pieces: `find` question type, `build` spelling type, level 6,
  groep 8 pills/heading, `js/arcade.js`, `js/woordkist.js`, tickets and
  the dragon in `js/rewards.js`, `FX.combo`, "better than last time" and
  "welcome back" toasts, 5 badges, 2 quests, parent counters + CSV/HTML
  report sections. Full user-facing list in `CHANGELOG.md`.
- Lesson: the first Flappy Uil was far too hard (one flap rose ~59px while
  the free space in a gate was ~85px); a real-physics autopilot crashed
  3/3. Tuned to wide gates and a soft flap → 15/15 on desktop and phone.
  The runner also needed snails centred between word pairs, or on narrow
  screens a snail jump landed on the next (wrong) block. Keep
  `tools/autopilot.mjs` for any future physics change.
- `tools/smoke.mjs` section 7c covers all of it (see CHANGELOG "Checks");
  the whole run went from ~2 to ~3 minutes. Playwright 1.56 matched the
  pre-installed chromium-1194 this time, so no `PLAYWRIGHT_CHROMIUM`
  override was needed (`npm install --no-save playwright@1.56`).
- `node tools/validate.js`, `node tools/smoke.mjs` and
  `node tools/autopilot.mjs` (1000px and 390px) were all run clean before
  committing.

**Next likely steps:** a second groep 8 story per world (same insert
pattern; remember the verbatim `find` check), a fourth arcade game (e.g. a
word snake) that reuses the duel generator, letting the child pick a
spelling rule to practise in the arcade, and a parent setting to switch
the arcade off. The multiplayer plan (`docs/plans/multiplayer-mode.md`) is
still unstarted; the arcade's duel format would suit a hot-seat duel well.

### 2026-09-26 — six new games, game levels, diplomas, serial stories
Prompted by: "add more kinds of interactive games (Roblox, Mario, arcade,
puzzle, strategy…) with micro-learning, make it more encouraging, 'log' the
easy levels a player has finished so they move up to a higher level while
feeling encouraged, add stories with chapters (ch 1 groep 6, ch 2 groep 7,
ch 3 groep 8)". I read "log" as *lock*: mastered easy levels close with a
diploma, and a parent switch can turn that off.

- Games (written by me, no subagents — not requested): Obby-toren
  (Roblox-style obby), Blokbonk (Mario ?-blocks), Woordrace (kart race),
  Woordmemory, Woordzoeker, Kasteelverdediging (tower defence), each in
  `js/games/`. `js/arcade.js` was refactored into an engine with
  `register()`/`kit`, levels, category headings and a generic result
  screen; the three old games were ported onto it unchanged in feel.
- Diploma ladder (`js/ladder.js`) across reading, spelling, games and
  books, with a certificate overlay, a diplomas screen, "next diploma" on
  the world screen, ⚡ XP bonus for harder levels, retroactive diplomas for
  old saves, a parent switch (`lockEasy`) and 4 new badges (30 total).
- Content: 10 serial books × 3 chapters (`data/series.*.js`, 30 chapters,
  240 questions; 150 stories / 1070 questions in total). Every chapter was
  answered from the data in a scratch browser run to confirm it grades.
- Lessons:
  - Tower-defence balance took several rounds: an HP multiplier per level
    wiped the child out at groep 8, the fix overshot into "always win".
    It now has per-level wave lists, fixed gold (build 15, per answer 6,
    kills 1/1/4), and stars that also require accurate answers.
  - The diploma overlay used to pop up mid-game and swallow the next
    click; it now waits for a non-BUSY screen. Smoke and autopilot close
    it explicitly.
  - `.dip-kind` is `text-transform: uppercase`, so Playwright `innerText`
    is uppercase — match it case-insensitively in tests.
  - The other way round: Playwright `{ hasText: 'maandag' }` is a
    case-insensitive substring match, so it also finds `Maandag`. Spelling
    duels can differ only in case (a real capital-letter item), so tests
    must pick answer buttons by exact text. This only failed on some runs
    (the duels are random), and a second smoke run caught it.
  - Word-search spelling decks produced case-only pairs (Maandag/maandag);
    those are filtered out. Blokbonk beetles must patrol inside the gap
    between sentences, or they walk under the blocks.
- Checks: `node tools/validate.js` (clean), `node tools/smoke.mjs` (clean,
  ~4 min now), `node tools/autopilot.mjs` for obby/bonk/race/flappy/
  runner/rain at levels 1–3 at 390px and 1000px (all 15/15).
  Playwright 1.56 again matched the pre-installed chromium-1194.

**Next likely steps:** a second serial book per world (or a fourth chapter
for groep 8+), letting the child choose a spelling rule to practise in the
arcade, a parent setting to switch the arcade off, and the multiplayer plan
(`docs/plans/multiplayer-mode.md`, still unstarted — the duel-based games
and levels would suit a hot-seat mode).

### 2026-10-09 — reading puzzles, Woordvier, escape rooms, riddles and sagas
Prompted by: "think about more creative games such as puzzles or strategy
games — solving a puzzle on reading — and add more interesting stories with the
possibility to add a continuation chapter."

- Built (all by me, no subagents — not requested): Speurneus, Schatkaart,
  Verhaalpuzzel, Woordvier (Connect Four vs a minimax AI, 2/4/6 plies), the
  escape-room engine with two cases (6 rooms), a 90-riddle deck usable in every
  duel game, series with 4+ chapters plus "to be continued", the
  write-your-own-chapter panel, and three new 4-chapter sagas (12 chapters).
  User-facing summary in `CHANGELOG.md`.
- Decisions worth knowing: the reading puzzles and escape rooms are **free** (no
  ticket) — one flag (`free: true` in each `Arcade.register`) flips that back if
  the parent wants them gated. Escape rooms don't count for the "all-round gamer"
  badge. Book diplomas stay when a chapter is added to a finished book.
- Lessons:
  - My first Speurneus generator picked clues greedily in random order and
    succeeded 6% of the time at level 2 and 0.5% at level 3 (and was slow). A
    pruned DFS over clue bitmasks (each clue must remove a suspect *in any
    order*, enough must remain for the clues still to come) makes it ~100%
    and 4 ms.
  - Test hooks that returned silently while a game was waiting for "next" made a
    test pass for the wrong reason; every `debugResolve` now advances first.
  - A smoke test that hard-codes "play every game" breaks when games are added;
    the generic loop at the end of section 7d plays whatever is registered.
  - `find` questions: the option must be a sentence that appears *verbatim with
    its final punctuation inside the text*; a quoted sentence ("Otters zijn
    schuw”, zei ze.) does not count. The validator catches it.
  - Level word bands (`validate.js` prints them): trim or extend a chapter until
    the averages stay in range (L2 184–273, L3 223–316, L4 291–352, L6 359–395).
- Checks: `node tools/validate.js`, `node tools/smoke.mjs` and `node
  tools/puzzles.mjs` all clean before the final push.

**Next likely steps:** more escape cases (one room per level is enough to start;
the format supports more per level), a "Dorpsplanner" placement puzzle (the
generator pattern of Speurneus fits: wishes in words, brute-force solver), a
fifth chapter for each saga (`kruimel`: who is the second Riddler? `otter`:
whose paw prints lead to the park? `dom`: the note from the guardian in the
north), and the hot-seat multiplayer plan (`docs/plans/multiplayer-mode.md`,
still unstarted — Woordvier is already a two-sided board game).

### 2026-10-12 — nine spelling rules, a daily dictation and an endless verb trainer
Prompted by: "My son had finished all the spelling games and exercises. Could
you please add more, to at least keep him busy for a month."

- He had done all 75 sets (in roughly two to three weeks), so new sets alone
  would run out again; this session added both content and things that do not
  run out. Written by me, no subagents (not requested).
  - Content: 9 rules × 3–4 sets = 33 sets, 264 items (`data/spelling.extra.js`).
    Rules were chosen from the Staal/Taal actief categories that were missing
    (meervoud v/z, voorvoegsels, ch/g, sterke werkwoorden, homofonen,
    ch/th/y; groep 8: afkortingen, bijvoeglijke naamwoorden, aan elkaar of
    los). Avoided items with two accepted spellings (museums/musea, elfen,
    ik hou/houd) and checked de/het-agreement in every adjective sentence.
  - Daily dictation with a 30-day calendar (the "month" the parent asked for)
    and an endless verb trainer, both in `js/dictee.js` (see the architecture
    notes above).
- Checks: `node tools/validate.js` (now also every verb form),
  `node tools/smoke.mjs` (~5 min now; new section 7c-2 and 12b) and
  `node tools/puzzles.mjs`, all clean. Playwright 1.56 matched the
  pre-installed chromium-1194 again.

**Next likely steps:** watch which rules he gets wrong in the parent
dashboard and add a fourth/fifth set where it hurts; more verbs (separable
verbs like opbellen would need their own sentence frames); a "dictation of
the week" for parents built from the misspelled-words table; the multiplayer
plan (`docs/plans/multiplayer-mode.md`) is still unstarted — the verb trainer
would make a natural hot-seat race.

### 2026-10-16 — a 1001-nights style saga for 9–10-year-olds
Prompted by: "add more reading stories similar to the 1001 nights, add
continuation chapters to the library later, make it easier for age 9–10."

- Added saga `nachten` ("Zadi en de duizend verhalen", `data/series.nachten.js`,
  world `wereld`, 4 chapters at levels 2/3/4/6, `more: true`) and its
  `<script>` tag in `index.html` (after `series.dom.js`). Frame story: grumpy
  sultan Karim, Zadi (10) stops each tale at its most exciting point. The
  original's violent frame (the sultan executes his brides) is left out on
  purpose; the cliffhanger mechanic is kept.
- Next chapter = one more object at the end of `chapters` (level 6, `recap`,
  and a `teaser` on chapter 4 — it already has one: the stranger at the gate
  with a story of his own). Chapter 4 reads at the low end of level 6 on purpose.
- Docs updated: README (14 books, 4 sagas), CHANGELOG.
- Checks: `validate.js`, `puzzles.mjs`, `smoke.mjs` all clean (validate, puzzles, smoke).

### Mini-avontuur and Zadi chapters 5–6

- The home screen and school reading hub can open `Mini` without creating a
  school profile. Its shared star shelf uses `leeskampioen.mini.v1`.
  Keep `mini` outside the school clock and diploma popups.
- `data/mini.js` holds the younger audience’s 12 picture stories. Serve the
  local fonts, WebP images and Three.js bundle with the HTML. The artwork
  layout and bundle recipe are in `assets/README.md`.
- `nachten` now has six chapters. The next clue is the map in the bread
  basket. Old diploma holders retain writing access. The preschool retelling
  has its own ending at the reunion.
- Run `node tools/mini.mjs` alongside the three existing checks. It uses
  Playwright, serves only local assets and simulates device speech.
