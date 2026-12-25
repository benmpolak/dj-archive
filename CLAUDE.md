# DJ Archive

Ben's record collection and listening, live at https://benmpolak.github.io/dj-archive/. The full project notes are in `AGENTS.md`, loaded below. This repository is public: nothing private goes in it.

## How to work here

- Say in one line what will be true when it's finished, then keep going until it is. Don't stop to ask about things you can settle or test yourself.
- Before coming back, run `node .claude/skills/verify/look.cjs` and open the pictures it takes. A pass means nothing broke; it doesn't mean the change is good. Look at it as Ben would, on the desktop and on the phone.
- Come back once: what changed in plain English, what you checked, a picture if it changed how something looks, and at most one question. Pushing to `main` puts it live within minutes, so nothing goes there without his clear yes in that conversation. If he gave it at the start, finish the job and publish once the checks pass. If not, make it the one question at the end.
- Bugs can be fixed freely. Anything that moves, hides or restyles something is a design change: call it that, show before and after, and wait for his OK.
- If a job needs a new page, add a walk for it to `.claude/skills/verify/journeys.cjs`.

## Rules that don't bend

- Lose no feature and no data. He wants pure improvement. Open the live version beside the new one and go control by control and column by column. Something moved a tap deeper counts as lost.
- Never fold a layout change into a "tidy" or a "simplify".
- Discover opens on the title, the search box and New in. Nothing big goes above the shelves.
- Every link says why it's there. No random buttons, no question marks.
- New features plug into the archive's own pages from the first version: they play, and they open record, artist and credit pages.
- Useful beats impressive. What it is and what you can do with it come first, effects last.
- The old site stays reachable at `?og`.
- The five-link menu (Discover, Full archive, All tools, Gigs, The Dial) is shared with Gig Radar and The Dial. Change all three or none.
- Every track added is filed in the same go. See Filing in `AGENTS.md`.
- Play counts are published every day by a job on Ben's Mac. Never hold them back, and leave `main` clean so the job can run.
- Black, with Spotify green for whatever is playing.

## Checks

- After editing a source file, `python3 build.py --catalogue-only`. Use plain `python3 build.py` only when Gig Radar should change too.
- `python3 -m unittest discover -s tests -q`, `node --test tests/*.test.cjs`, then the walk above. For the part you touched, also run its `tests/*.browser.cjs`. On Ben's Mac put `caffeinate -d -u` in front, or clicks miss when the screen is off.

@AGENTS.md
