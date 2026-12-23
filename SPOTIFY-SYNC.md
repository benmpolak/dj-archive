# Weekly Spotify import

Ben authorised a weekly direct Spotify import on 22 September 2026. The regular selection in `spotify-sync.json` now covers 22 pinned playlists plus the current calendar month. The original selection had eleven regulars. Sunshine dance and Hip Hop were selected as the two additional regulars from the recorded June-September activity. On 13 November 2026 Ben added the ten Dance year playlists (Dance 2016 to Dance 2025), which he still adds to; they map to the House crate like Older Dance. Dance 2012/13 and Dance 2014/15 are left out: their names contain a slash, which the staging step rejects, and they have not been added to since 2024. During the first seven days of a month, also check the previous month to catch additions made after its last weekly run. Never automatically include other playlists based only on discovering them in the account. Regulars are pinned to exact Spotify IDs, so renaming them does not lose the connection; ambiguous monthly names stop for review. Brasil and Hispanic were verified against every Spotify ID in Ben’s 22 September exports, avoiding older lower-case playlists with the same names.

On 21 December 2026, `70s and 80s Chilled` joined the regular selection. Use that exact ledger name even though the title on Spotify has a trailing space. The sync validates the entire playlist, then imports only IDs missing from its ledger so historical playlist counts stay intact. Existing entries still inform filing. New links to archived songs and new songs both go through the usual import.

The scheduled Codex task runs on Monday, Wednesday and Friday at 14:00 Europe/London in the existing task. This is a local job: the Mac and Codex need to be available for it to execute. It is not a server-side Spotify subscription.

## Connection

The existing DJ Archive Matcher app is used, with its registered `http://127.0.0.1:8080` return address. `python3 spotify_sync.py connect` opens a temporary loopback listener and prints the Spotify authorisation URL. The user approves Spotify's read-only playlist scopes. No client secret is needed. Tokens are saved with mode 0600 under `~/desk-screen/.secrets/archive-sync/`, outside the public repository. Never copy them to Git, public reports, task messages or browser storage.

Spotify currently gives these refresh tokens a six-month lifetime. If the token expires or access is revoked, ask Ben to reconnect. Do not keep retrying invalid credentials. The user must have access to the selected playlists through ownership or collaboration, and the development app requires its owner's Premium subscription.

## Run

1. Read project instructions and inspect Git status. Preserve `.claude/`, local CSV folders, backups and all other unrelated changes. Fetch `origin/main` with the normal GitHub credential helper. Fast-forward only if the tracked working tree is clean; stop for overlapping local changes or divergence.
2. Run `python3 spotify_sync.py sync` for a preview. It fetches every page through the official API, validates complete counts and stable playlist snapshots, and stages the existing `playlist-import.py` in a temporary folder. Spotify sometimes returns HTTP 200 with an empty or short page despite its published total. The importer retries that exact page twice, after two and four seconds, before advancing. It still stops if the page remains incomplete, the total changes, page ranges skip/overlap, or the final count differs; errors identify the inventory/playlist and failing offset. The old `pull-playlists.py` is a historical embed-based fallback capped at 100; do not use it for the scheduled sync.
3. Inspect the private `latest-report.json`. Missing regular playlists, duplicate names, incomplete pagination or failed permissions are blockers. A not-yet-created monthly playlist is reported separately; regular playlists can still update. Do not create a monthly playlist without Ben's instruction.
4. If changes are expected and the tracked working tree is clean, run `python3 spotify_sync.py sync --apply`. It fetches a fresh snapshot, so use the resulting report for publication. It backs up every changed output under `_backup-spotify-sync-*` before applying it.
4a. File what the import could not (added 19 December 2026; the skill `dj-archive-filing` has the vocabulary and the rules). Run `python3 enrich.py queue`. It lists the new tracks still missing a crate, tags, a mood or genre words, with the evidence for each. For every track whose sound you actually know, add an entry to `filing-by-ear.json`; leave the ones you cannot place. Then run `python3 enrich.py --apply`, `python3 filing.py --apply`, the tempo step (`~/desk-screen/.venv-tempo/bin/python tempo.py stage`, then the same with `apply --apply`; crates first, because the tempo rules go by crate) and `python3 build.py --catalogue-only`. Run `python3 compare_published.py`: the track count must be unchanged apart from the import, and nothing but blanks filled.
5. Run the relevant Python tests (`test_spotify_sync.py`, `test_filing.py` and `test_enrich.py`) and `node --test tests/music-core.test.cjs`, then `git diff --check`. Inspect the diff summary and confirm only the exact files in `latest-report.json` changed. The allowed generated outputs are `index.html`, `add-ledger.json`, `guest-art.json`, `filing-ledger.json`, `genre-ledger.json`, `filing-by-ear.json`, `music/manifest.json`, and `music/tracks-*.json` (step 4a adds to the report's list: the ledgers and the by-ear list). Never stage raw exports, snapshots, credentials, existing untracked files or unrelated changes.
6. Ben authorised publishing the successful weekly music import. Commit only those verified outputs, fetch once more, and push normally to `main`; never force-push. If the remote advances, reconcile before publishing, preserving unrelated remote changes. Check that the GitHub Pages build succeeded for the published commit, verify the live manifest count, and check a new record on the live archive when records were added.
7. Run `~/.local/bin/node ~/desk-screen/scripts/refresh-programmes.mjs` so The Dial's programme library receives the published catalogue. Its existing helper keeps future runs up to date; already-started FM programmes remain stable. Do not touch the defunct ChatGPT-hosted Dial.

The build uses `build.py --catalogue-only`. Never run a full Gig Radar refresh during this import: music automation must not prune or republish unrelated gig listings. No Spotify playlist write scope is requested and no music is removed from the archive when it disappears from a playlist. Existing listening counts, vinyl ownership, dates, titles, tags and manually curated metadata are preserved. New tracks use Spotify's supplied metadata and playlist-to-crate mapping. Spotify no longer supplies genres, tempo or audio features (checked 18 December 2026: the artist endpoint returns no genres and audio-features returns 403), so genre words, mood, crate and tags come from the filing steps below and tempo from `tempo.py`. Playlist imports do not update listening-history rankings.

After a successful run, update the existing Ben OS DJ Archive note and keep the last reported result privately so unchanged checks do not create repetitive messages. Report a short summary when music was added, publication failed, a monthly playlist is missing, or reconnection/user action is needed. Stay quiet when there is no change.

## Filing new tracks

Added 20 November 2026 with Ben's approval. Tracks imported straight from Spotify arrive with no tags and often in Uncategorized, and the mood folders filter on tags. The sync now files them as part of the same staged import, using `filing.py`: it scores tags and crates from the archive's own filing (the playlists a track sits in, the same artist's other tracks, genre words; a remixer or co-artist only as supporting evidence) and applies a label only at a score of 0.8 or more. It fills empty tags and Uncategorized crates on tracks added from September 2026 and touches nothing else. It never invents vibe, BPM or genre words and never uses outside sources: those come from `enrich.py` (next section).

Every track filed this way is recorded in `filing-ledger.json`, and those tracks are never used as evidence for filing others. The report's `tracks_filed` says how many were filed in a run. Tracks with nothing to go on (only in a monthly playlist, artist new to the archive) are left unfiled for Ben. When checking a run, expect this and only this beyond the importer's own crate, count and Spotify-ID changes: tags or a crate appearing on tracks added from September 2026 that had none, each one listed in `filing-ledger.json`. Any other change to an existing track is still a blocker. `python3 filing.py` previews against the working `index.html`; `--apply` writes it with a backup and must be followed by `python3 build.py --catalogue-only`. Mood folders that filter on a tag or genre accept since-September tracks that have no energy/valence/danceability figures (`_noFig` in `index.html`).

## Filing by ear

Added 19 December 2026 at Ben's request ("1 is fundamental"), after every track added since September was found with no mood and most with no genre words. Until September each batch was filed by hand in the session that imported it (`tag-new-*.py`); the automated sync had no such step.

`enrich.py` now runs inside the staged import, before `filing.py`, and like it only fills blanks on tracks added from September 2026:

- genre words from the same artist's other tracks;
- the by-ear list, `filing-by-ear.json`: one entry per Spotify id with any of `vb` (one of the ten moods), `c` (one or two of the twelve crates), `tags` (up to three), `g` (genre words), plus `conf` (`known` when you know the record or the artist's sound, `inferred` when you read it off the genre words or title), and `a` / `t` for reading. `guess` lists the fields that are a guess with no source describing that track; Ben checks those first. An entry outside the archive's vocabulary is skipped and reported, never applied.

Mood cannot be worked out by rule: tested against 16,684 filed tracks, the best rule was right a third of the time, and the same artist's other tracks agree only three times in four. So mood is filed by ear or left blank; the Full archive's "Needs filing" chip shows what is left for Ben.

Crates and tags filled by ear go in `filing-ledger.json` with `by: "ear"` and never count as evidence for filing other tracks. Genre words go in `genre-ledger.json` with `src` A (same artist) or E (by ear). The sync report carries `tracks_enriched` and `still_unfiled`.

`tag_audit.py` is the separate accuracy pass over existing tags (era and stray-tag fixes, every change in `tag-fixes.json`, `--undo` puts them back). It is not part of the sync.

## Tempo

Added 19 December 2026. `tempo.py` finds a track by its recording code, takes up to three independent readings (Deezer's published figure, and two measurements of its 30-second preview) and fills a blank only where that kind of agreement was tested against tracks whose Spotify tempo is known. The rules are `RULES` in `tempo.py`; `tempo.py report` prints the test behind them. Everything else stays blank. Figures are marked `tq: 1` and show as "~124", "estimated, not Spotify's own figure".

It needs its own Python (`~/desk-screen/.venv-tempo`). If that is missing, skip the step and say so: tempo must never hold up an import. Never overwrite a tempo that is already there.

## Checks

`python3 -m unittest discover -s tests -p 'test_tempo.py'`

`python3 -m unittest discover -s tests -p 'test_enrich.py'`

`python3 -m unittest discover -s tests -p 'test_tag_audit.py'`


`python3 -m unittest discover -s tests -p 'test_spotify_sync.py'`

`python3 -m unittest discover -s tests -p 'test_filing.py'`

Tests use synthetic records, covering full pagination beyond 100 items, rejected truncation/foreign pagination, calendar rollover, missing/ambiguous playlist names, append-only imports, retained listening history, safe HTML serialisation, idempotence and private file permissions.

Official references: [playlist items](https://developer.spotify.com/documentation/web-api/reference/get-playlists-items), [PKCE sign-in](https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow), [refresh tokens](https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens).
