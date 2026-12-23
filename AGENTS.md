# DJ Archive

A single-page web app that serves as a personal DJ music archive — 17,325 tracks curated over 14 years. No algorithms; every track was chosen by ear.

## Architecture

The entire app is a single `index.html` file (~6MB). It contains all HTML, CSS, and JavaScript inline, plus a large `const DATA=` array holding every track as a JSON object. There is no backend, but there is a build: `build.py` writes `index.html` from the data and the source files beside it.

### Track data schema
Each track object in `DATA`: `{a (artist), t (title), al (album), r (release year), d (danceability 0-1), e (energy 0-1), v (valence 0-1), tp (tempo/BPM), ins (instrumentalness), c (crates array), vb (vibe string), n (playlist count), p (popularity), g (genres string), sid (Spotify ID — 22 chars if matched, or spotify:local:... if unmatched), vy (1=vinyl), era (string), tags (array), did (Discogs release ID), da (YYYYMM date added)}`

### Key stats
- 2,531 vinyl tracks (vy=1)
- 402 tracks still need Spotify matching (have spotify:local placeholder IDs)
- `_spArtists` JS Set routes known Spotify artists to Spotify search, others to YouTube

## Key features

- **Filtering & search** — sidebar with genre chips, mood/vibe chips, era chips, crate chips, subgenre chips, BPM zones, tempo range inputs, and free-text search
- **Sorting** — by date added, artist, title, BPM, year, etc.
- **Spotify integration** — inline play/preview via Spotify embeds, save filtered results as Spotify playlists, open tracks in Spotify app
- **Smart play buttons** — green = Spotify (real ID), green search = Spotify search (artist known on Spotify), red = YouTube search (fallback)
- **Set Builder** — drag-and-drop setlist builder with BPM flow indicators and transition helpers
- **Dig Deeper** — type an artist to discover related artists in the collection based on shared genres, moods, and crates
- **Rediscover** — surface random forgotten tracks
- **Stats dashboard** — collection statistics with bar charts, vinyl collection section (top artists, crate/decade breakdown, Spotify match %, vinyl-only artists)
- **Quick-edit menu** — inline editing of track metadata (vibes, crates, etc.) via hover pencil icon
- **Vinyl indicator** — inline SVG vinyl badge, links to Discogs release when did is present
- **Mini player** — persistent bottom audio player with skip controls
- **Discogs link** — links to Discogs collection (user: benmpolak)

## Supporting files

- `spotify-auth.html` — OAuth helper page that grabs a Spotify access token via implicit grant flow (used by the matcher script)
- `spotify-matcher.py` — Python script that batch-matches `spotify:local:` tracks to real Spotify IDs via the Spotify Search API. Processes ~330 albums per run with checkpointing. Needs a Spotify API token to run.
- `match-checkpoint.json` — checkpoint state for the matcher (processed albums, match count)
- `fix-data.py` — script for batch data fixes (dates, duplicates, vinyl crate/vibe assignments)
- `_old-backup-pre-vinyl.html` / `_old-v2-original.html` — earlier versions of the archive (backups)

## Development notes

- Don't edit `index.html` by hand: `build.py` writes over it, and the daily play-count job runs `build.py`. Edit the source (`guest.js`, `design-pass.css`, `refresh.js`, `refresh.css`, `wiki/`) and rebuild. The `DATA` array is on line ~649 (single massive line) — avoid reading the whole file. Use grep/search to find specific sections.
- The `_spArtists` set is built on line ~650, right after DATA.
- The JavaScript logic (rendering, filtering, sorting, set builder, Spotify integration) follows the DATA array starting around line ~700+.
- CSS is all in a `<style>` block at the top of the file.
- The app uses a dark theme with CSS custom properties defined in `:root`.
- YouTube search URLs use simple format: `youtube.com/results?search_query=` + artist (first before semicolon) + title. No quotes, no album.

## Previous session work
- Fixed 2,005 false vinyl tags
- Fixed wrong dates on 30 vinyl expansion tracks
- Removed 23 duplicates (17 more found and removed this session)
- Assigned proper crates/vibes to 1,861 vinyl tracks
- Genre-fixed 196 well-known artists across 2,269 tracks

## Gig Radar rules

- Only explicitly listed performers qualify. A name in an event title never qualifies an artist, including titles copied into a scraper's names field.
- Require structured source lineup/performer evidence or explicitly verified manual performers. Drop uncertain cached matches, rather than labelling them confirmed.
- If Blue Note's or Ronnie Scott's listing is blocked or empty, keep that venue's upcoming shows from the last good listings (re-checked like saved data, dated in `carried_from`) and say so in the page note. With no saved shows to keep, the run still stops.
- Exclude cancelled/postponed events. Keep performer evidence in the exported data so the archive and desk screen apply the same rule.
- Run `python3 build.py` after changing `guest.js`, `dealer.js` or `design-pass.css`. It rebuilds the injected modules and shared device catalogue without changing imported track data.

## Front page and Discogs imports

- Preserve Ben's front-page rules: one card per record across shelves, except the two yearly Heavy rotation shelves, which show the real play order even when New in or Just bought on vinyl already has the sleeve (Ben, 21 Dec 2026); one per artist within a shelf, with separate various-artists compilations treated as records. Keep existing pins and taste exclusions in `guest.js`.
- Just bought on vinyl shows purchases from the current year, newest first. Albums/EPs need at least four tracks, a verified Spotify recording and their actual sleeve. Two-track singles qualify only when Ben explicitly pins the release. Off-Spotify exceptions remain the existing hand-curated overrides.
- A compilation must appear as one physical release with its own title, sleeve and Discogs link, even when its tracks already exist under other albums. The Cuban boxset is represented by the DJ Koco mix override, never again as individual compilation-track cards.
- `vinyl-records.json` holds verified physical-release metadata, purchase dates and references to archive tracks for the November 2026 additions onward. `build.py` injects it into the guest layer. The Spotify staging workflow must copy it, so later playlist updates preserve the shelf.
- Reuse existing recordings when verified; preserve their Spotify IDs, album metadata, listening counts, archive dates and any prior vinyl ownership. Store the physical purchase date on the release rather than replacing an older archive date. Do not substitute a different remix or Spotify-only bonus track for the actual pressing's tracklist.
- Stage Discogs imports and compare against the prior archive before applying. Keep raw exports, API responses and backups out of commits. For music-only imports use `python3 build.py --catalogue-only`, preserving Gig Radar. Check the actual desktop/mobile shelves and publication before reporting completion.

## Filing (crates, tags, moods, genre words)

- Every track added to the archive, by the Spotify sync or a vinyl import, is filed in the same turn: `python3 enrich.py queue`, add what you actually know to `filing-by-ear.json`, then `python3 enrich.py --apply`, `python3 filing.py --apply`, `python3 build.py --catalogue-only`. `SPOTIFY-SYNC.md` ("Filing new tracks", "Filing by ear") has the rules; the skill `dj-archive-filing` has the vocabulary and Ben's conventions.
- Tempo for new tracks comes from `tempo.py` (`SPOTIFY-SYNC.md`, "Tempo"): only where independent readings agree in a way that was tested; the rest stay blank.
- Only blanks are filled. Never overwrite a crate, mood or tag Ben set. Mood is by ear or blank, never by rule. Leave what you cannot place: the "Needs filing" chip in the Full archive shows it to Ben.
- `tag_audit.py` fixes tags the record's own data proves wrong (a "new" tag on an old record, Classic Jazz or Soulful House on records that are neither). Every change is in `tag-fixes.json`; `--undo` puts them back. Run `python3 compare_published.py` before publishing any filing change.

## Sleeve wall

- The sleeve wall (`#room=wall:<did>`) and the long take (`#room=take:all`) read `wall/`: `manifest.json`, `atlas.webp` and `arrangements.bin` from `node build-wall.mjs`, and the long take's own `take-plates.webp` and `take-designs.webp`.
- After a vinyl import, `discogs_covers.py` and `enrichment/build_sleeve_notes.py`, run `node build-wall.mjs` (headless Chrome; covers cached in `.wall-cache/`, which stays out of git). `tests/test_wall.py` fails with that command if the wall no longer matches the shelf.
- `node build-wall.mjs --csv collection.csv --covers covers.json --out somewhere` builds a wall from any Discogs collection export; the archive itself uses the default sources.
- The long take is hidden since 29 Nov 2026 (Ben: "pointless"): no link from the wall, Contents or search; `#room=take:all` still works and the code stays.
- "Find them on the wall", "Also on these" and the people links under "On the sleeve" offer only people who matter to the music (`wallNotable`): someone with their own records in the archive who played, sang or wrote here; a producer or arranger on two or more shelf records; or the record's own artist. Cutting, mastering, engineering and sleeve credits stay in the record window and Sleeve notes. A record's own artists count as a credit, so pressings with no Discogs credits still link.
- The shop floor is built but hidden from the release (no tool row button, Contents line, search entry or wall link) until Ben says otherwise.
- `wall/take-hd/<did>.webp` are 1200px close-ups for six of the long take's ten sleeves: the 1440px Spotify art aligned to the 600px jacket photograph in `take-plates.webp` (scale, shift, rotation; correlation 0.95 or better) and colour-matched to it. The film fades them in only past 1.25x zoom, so the photographed pressing still shows at full view. Donald Byrd, Stevie Wonder, House Of Spirits and Azymuth keep their photographs (their digital art is softer or a different design). Remake them only if the film's sleeves change, and check every join still lines up.
- Clicking a sleeve on the wall opens the record window: the archive's own `recordPage` for that pressing beside the wall (plays, tracks with play buttons, credits, playlists, Keep digging). A second click, Enter or "Step inside this cover" rebuilds the wall from it. The window pushes a `swWin` history state; leaving from it stores `entry.swWin` so Back reopens it. Whatever is playing gets a green frame on the wall (`engine.setPlaying`, fed by `markPlaying`). New wall features should reuse archive pages and data like this rather than stand alone.
- The wall's full-size cover is the record's own: the Spotify art of a track whose album title matches the pressing. Compilations and records with no matching title use the pressing's Discogs cover, because a track's Spotify art belongs to the release it came from.

## Full archive (the list and its pages)

- Ben calls the Full archive "the main thing". Getting around and depth of detail come before effects.
- Credits in the list: a search that names a credited player, producer or writer (exactly, or by surname when four or fewer people share it) also brings in the tracks on records they are credited on. Each of those rows is marked with the role. A chip takes them out again. This lives in the `applyFilters` wrapper (`credSet`, `credPeople`, `roleOn`).
- `mergeInitials()` joins "L. Mizell" to "Larry Mizell", and Laurence to Larry, only when one person fits and they share an artist. It does this through `CREDIT_ALIAS`, so pages, links and the list agree.
- The trail starts with List, labels each step by kind and keeps the pages ahead (greyed). Back names where it goes, and a page reached from a credit says "From <record>, where the credit reads …". Keep these when adding new page types: give them a label in `paintCrumbs`'s KIND table.
- Credits read producer, arranger, writer, rhythm, horns, vocals, strings (`crOrd`). Mastering, cutting, engineering, sleeve, compilation and reissue credits sit under "All N credits".
- Ranks below the top 250 are not shown ("6,995th most-played" read as a put-down). Green is only for what is playing: rows off Spotify carry grey markers.
- On the phone, pages open with a small cover beside the name, the trail sits behind a button, and the list's filter and tool strips step aside while scrolling down. Nothing is removed.
- One name per feature: Your years, Remember these?, The Selector, Similar artists. The Rediscover overlay is still reachable from Remember these?.
- Two data slips are mended at load in refresh.js (Blue Note Sessions filed under Duke Pearson; Spotify's year 1900). For a real data fix, change the source data and drop the runtime mend.

## Heavy rotation and music wiki

Keep the play rankings independent of the rules for displaying sleeves. Every eligible record can rank, including one shown in New in or Just bought on vinyl. Count each Spotify ID once per record and once for each explicitly credited artist, across all release years. Use the rolling windows stored in the archive and the listening panel exclusions. A purchase contributes no plays.

Use verified album tracklists to bring singles and album versions together. Keep different mixes, conflicting matches and compilation appearances separate. Preserve the original artist, album, IDs, dates and counts in DATA. Keep the inputs to rotation_evidence.py available in Spotify staging as well as normal builds. On a history refresh or import, run the rotation evidence and chart tests and check a chart breakdown against the deduplicated recordings.

The network uses wiki/web.js and wiki/threads.js. Match credits against the whole public catalogue, not just a featured artist. The lazy wiki/constellation.json bundle binds names, roles and source IDs to the exact track ID, artist, title and album. Unknown editions, ambiguous names and technical roles are unsuitable shortcuts. Keep playlist and era comparisons local. A band membership is not a performance credit. A shared composition is not proof of sampling or a cover. wiki/lineage.js requires two existing unambiguous IDs, a specific link and a source. Exercise tests/wiki-web.browser.cjs and tests/wiki-threads.browser.cjs including Back, picks and set handoff.

Keep direct performances, composition credits, album-wide credits and credited versions distinct. Use enrichment/extend_archive_network.py with the unmodified public snapshot and exact identity file as the baseline. Recompute from the complete evidence, never an intermediate graph. The optional copies key distinguishes a pressing from a digital entry with the same artist, album, title and Spotify ID. Skip non-unique matches. Review namesakes and qualified artist IDs in both directions. An alias or band link can join two records without proving a shared line-up. Attribute an alternate edition only where the credited position, artist, full version and runtime agree. A named mix in the edition title supports that version only.

When updating the network, audit every entry left without evidence. Search alternate tracklists, source credits and artist or label releases. Keep the source URL and edition identity with each role. Use the optional research.json file in the local evidence directory to rebuild from the original snapshot. A composition-only match establishes a writer or composer, never a performance or remix. Separate namesakes before joining artists and keep uncertain evidence out of the graph. Report the gaps after loading the built application.

Record trails and playlist suggestions use wiki/trail.js and wiki/selector.js. Use direct song credits for people links. Label playlist and record label overlaps separately. Rank additions against the rest of the playlist, excluding the target list and existing songs. Check monthly lists separately from other playlists when testing against held-out choices. Preserve distinct vinyl entries that reuse a playback ID in Set studio. Keep the original draft, pins and versions intact. Check tests/wiki-selector.browser.cjs, tests/wiki-trail.browser.cjs and tests/wiki-studio.browser.cjs.

For playlist changes, hide complete songs across editions and test on the same split before and after. Exclude the target playlist from both the frequency and overlap calculations. Keep steering, skips and playback local and reversible. Distinguish additional roles for a billed artist from newly identified people. Count only evidence visible in the built app.

In Set studio, building a set may fill open slots. Resequencing must preserve the exact multiset of edition keys, opening track and positions of pins. When a tight route cannot be found keep the existing order and explain why. Test against both neighbours, include missing audio readings and run tests/wiki-sequence.test.cjs alongside the studio and selector browser tests.

The studio directory groups by source IDs. Keep track-specific MusicBrainz sessions separate from Discogs Recorded At evidence for a release. Never geocode a label or infer a city from a company address. Keep studios without a confirmed location searchable. Check wiki/geography.js, wiki/venues.js and the lazy graph together, including tests/wiki-rooms.browser.cjs for direct links, namesake separation, filtering, the globe and Set studio.

Every Wiki feature needs a browse list as well as links from individual records. Keep the list selection, query and position on Back. Use wiki/browse.js, wiki/shelves.js and wiki/guide.js. The guide opens real archive pages. Starting a guide must leave Picks, playlists, sets and private notes untouched. Test new routes with tests/wiki-guide.browser.cjs on desktop and narrow screens. Only pair different lead artists in the credits list when the same person has a named track role on both cuts. Keep sourced DJ edits separate from editorial credits.

Record Archaeology and Connections should show how records already in the archive link, with explicit roles and sources. Keep wiki/credits.js corrections scoped to the exact ID, track and artist. A sleeve credit applies to a release only. Never transfer a part between mixes with the same normalised title or turn an unsaved album track into an archive hit. For Parallel Universes keep release years, first logged plays and recording sessions separate. Keep photos and matches local. Only a deliberate external lookup may share the typed query or barcode. Exercise tests/wiki-dig.browser.cjs, tests/wiki-scan.browser.cjs and tests/wiki-parallel.browser.cjs after changes.

The wiki modules live in wiki/. Run python3 build.py --catalogue-only to assemble them into refresh.js and refresh.css and stamp the references. Personal finds, annotations, picks and studio versions belong in browser storage only.

Check new artists and releases for origin and recording evidence. Keep source links in wiki/origins.js, wiki/recordings.js and wiki/atlas.js. Prefer explicit artist or label credits where databases disagree. Disambiguate artists by release, preserve country or region level uncertainty, and use only specific verified places for shared city suggestions. Never use pressing plants, sales markets, label addresses or Ben's listening location as an origin. Keep raw source dumps and personal data out of the repository.

Place networks and their text in wiki/network.js are about artists and records in Ben's collection only. Use his actual credited tracks, plays, labels and playlists. Never fill space with a generic city guide. Spokes show a shared place. Extra lines require musical or playlist evidence. Keep MusicBrainz artist areas and other broad associations on the separate Wider links layer. They do not establish origins or shared scenes.

wiki/research.js and wiki/infobox.js scope evidence to matching recordings. The last two fields are a broad-area flag and a list of Spotify IDs or artist, album and title keys joined with U+001F. Preserve the source links and attribution. Distinguish namesakes and accidental live or radio matches from the studio version. Test both countries and cities, artist drill-down, back navigation, search and sets with tests/wiki-network.browser.cjs and tests/wiki-globe.browser.cjs.

## Listening history refresh

- When a new Spotify Extended Streaming History export arrives, unzip it outside the repository and run `python3 refresh-listening.py "/path/to/Spotify Extended Streaming History"`. Without `--apply` it is a dry run. It reruns the original panel calculations (play counts and windows, Biggest Binges, Trips, Your Eras, Obsession Arcs, This Time of Year) on a scratch copy and refuses to touch anything but those data lines. Then run `python3 build.py --catalogue-only` and the tests.
- Check a new run by replaying the previous export's end date first (`--until YYYY-MM-DD`): it should reproduce the live panels almost exactly.
- Football and children's songs stay out of the panels; their play counts in the track table are left alone. Ben's Spotify history includes his children's plays, so check a new run's top tracks with him. Tracks he confirms as theirs go in `PANEL_EXCLUDE_TRACKS` in `refresh-listening.py`, with a start date when the track was his before it was theirs (Daft Punk's One More Time and Around The World, and Lovely Day - Studio Rio Version from 2023, confirmed 11 November 2026). The Hunt, Unmined Albums and Playlisted need the separate Account data export. The stats panels with pasted snapshot figures (listening clock, listened abroad, seasonal) are not recalculated.
- Play counts are public: Ben approved the daily job publishing them (28 November 2026). `recent_plays.py apply --publish` commits and pushes `main`, so never hold play-count commits back as private, and never leave `index.html` changed but uncommitted on the Mac: either one stops the job every day until it is cleared (it did from 19 to 23 December 2026). The raw play log and the Spotify export stay private, outside the repository.
- Last refreshed 11 November 2026 from an export ending 10 November 2026. Never commit the export: it holds full listening history and IP addresses.
