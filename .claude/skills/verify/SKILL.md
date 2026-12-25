---
name: verify
description: Open the DJ Archive the way Ben does, on a desktop and a phone, and check it still works. Use after any change to the DJ Archive, before telling Ben something is done, before asking to publish, and whenever he asks "does it work", "check it" or "have you tested it".
---

# Check the DJ Archive

1. Run it:

```bash
node .claude/skills/verify/look.cjs
```

It walks Discover, a search to an artist and back, a record, the Full archive, All tools, Gigs and the old site at `?og`, on a 1440 by 900 desktop and a 390 by 844 phone, in under half a minute. It fails if a page throws an error, runs wider than the screen, comes up blank, shows words like "undefined" or "could not load", squashes text, loses a picture or its styling, or tries to change any data.

2. Open the pictures. The last line says where they are. Look at every one that touches your change, desktop and phone, as somebody who has never seen the app. The walk can't tell ugly from good. You can.

3. Walk your own change. If the walks don't reach it, add one to `journeys.cjs`, run it, and keep it. `--walk "name"` runs one and `--only phone` does one size.

4. If something fails, fix it and run everything again. Never loosen a check to get a pass. If the check itself is wrong, say so.

5. Tell Ben once: what works, what you couldn't check, and a picture if the look changed.

## What this can't check

Sleeves, when it runs in a cloud project: Spotify's pictures are blocked there and come up as blank squares, which it doesn't count as a fault. Check artwork on Ben's Mac.

Spotify playing for real, and how it feels on an actual iPhone. The `tests/*.browser.cjs` files go deeper into each part, so run the one for whatever you changed.

It reads the built pages, so run `python3 build.py --catalogue-only` first if you changed a source file.

`look.cjs` is the same file in each of Ben's apps. Only `journeys.cjs` differs. It needs Playwright. If it can't find it, it says how to get it without adding it to the project.
