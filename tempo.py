#!/usr/bin/env python3
"""Tempo for tracks that arrived without one.

Spotify closed its tempo figures, so tracks imported since September 2026 have none. This finds the
same recording on Deezer (same artist, same title and version, same length) and takes up to three
independent readings:

  deezer   the tempo Deezer publishes for that exact recording, when it has one
  beats    the beat spacing measured in Deezer's 30-second preview (a straight line through the beats)
  pulse    a second, separate estimate from the same preview (autocorrelation)

A figure is only used where two readings agree within 2 BPM, it falls between 110 and 140, and the
track is not jazz or hip hop. Tested 19 December 2026 against tracks whose Spotify tempo is known: 142 of
150 right within 2 BPM, then 58 of 59 on a separate set. Above 140 it is close to a coin toss whether the
beat is counted at half or double speed, so those stay blank, as does everything else. Figures from
here are marked tq=1 and show on the site as "~124", "estimated, not Spotify's own figure".

Needs the measuring libraries in their own environment; run it with that Python:

    P=~/desk-screen/.venv-tempo/bin/python
    $P tempo.py report               how the rule did on tracks with known tempos, from what is on file
    $P tempo.py check                run it again on the separate set tested on 28 November 2026
    $P tempo.py holdout 600          a fresh test set. The only command that asks Spotify: it was refused with
                                     a rate limit on 19 December 2026, which can also stop the regular sync,
                                     so leave this alone unless the rule itself is changing
    $P tempo.py stage                measure every track added since September 2026 with no tempo
    $P tempo.py apply                preview what would be filled; add --apply to write it (with a backup),
                                     then run: python3 build.py --catalogue-only

Readings are kept in enrichment/tempo-readings.json (not published), so a stopped run carries on
where it left off. Deezer is asked at most four times a second (its limit is 50 every 5 seconds) and
Spotify once every 1.5 seconds; either one refusing a request stops the run. Audio is measured in
memory, four at a time, and never saved.
"""
import collections
import concurrent.futures as futures
import datetime as dt
import io
import json
from pathlib import Path
import random
import re
import shutil
import sys
import threading
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parent
READINGS = ROOT / 'enrichment' / 'tempo-readings.json'
SINCE = 202609
CLOSE = 2.0  # BPM
STEADY = 0.12  # how far beats stray from an even line, as a share of a beat; past this the readings fall apart
# One style per track, the most rhythmically telling crate first.
ORDER = ('House', 'Disco & Boogie', 'Funk', 'Hip Hop', 'Reggae & Dub', 'Soul & R&B', 'Electronic', 'Brazilian',
         'Afro & World', 'Downtempo', 'Indie & Rock', 'Jazz')


class Stop(Exception):
    pass


def style(track):
    crates = track.get('c') or []
    return next((c for c in ORDER if c in crates), 'Uncategorized')


def near(a, b, tol=CLOSE):
    return bool(a and b and abs(a - b) <= tol)


def same_pulse(a, b, tol=CLOSE):
    """The same beat counted at the same, half or double speed."""
    return bool(a and b) and any(abs(a * m - b) <= tol * max(1, m) for m in (0.5, 1, 2))


def verdict(reading):
    """Return (bpm, how) for one track's readings, or (None, why not). The rules are tested by `report`."""
    d, b, p = reading.get('deezer'), reading.get('beats'), reading.get('pulse')
    steady = (reading.get('wobble') is not None) and reading['wobble'] <= STEADY
    if d and near(d, b):
        return d, 'deezer+beats'
    if d and near(d, p):
        return d, 'deezer+pulse'
    if d and (same_pulse(d, b) or same_pulse(d, p)):
        return d, 'deezer, other speed'
    if d:
        return (d, 'deezer alone') if not b else (None, 'readings disagree')
    if b and near(b, p) and steady:
        return b, 'beats+pulse'
    if b and same_pulse(b, p, 4) and steady:
        return b, 'beats, other speed'
    return None, 'no steady beat' if b else 'no reading'


def load_archive():
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    start = html.index('const DATA=') + len('const DATA=')
    data, size = json.JSONDecoder().raw_decode(html[start:])
    return html, start, size, data


def load_readings():
    return json.loads(READINGS.read_text()) if READINGS.exists() else {}


def save_readings(readings):
    tmp = READINGS.with_suffix('.tmp')
    tmp.write_text(json.dumps(readings, ensure_ascii=False, indent=0, sort_keys=True) + '\n')
    tmp.replace(READINGS)


def fetch(url, limit=3_000_000):
    request = urllib.request.Request(url, headers={'User-Agent': 'tempo-check/1.0'})
    with urllib.request.urlopen(request, timeout=25) as response:
        return response.read(limit)


_turn, _next = threading.Lock(), [0.0]


def wait_turn(gap=0.25):
    """One shared queue for every Deezer lookup, however many threads are asking."""
    with _turn:
        now = time.monotonic()
        at = max(now, _next[0])
        _next[0] = at + gap
    time.sleep(at - now)


def deezer(path):
    for attempt in range(3):
        if attempt:
            time.sleep(6)
        wait_turn()
        try:
            found = json.loads(fetch('https://api.deezer.com/' + path))
        except urllib.error.HTTPError as e:
            if e.code in (403, 429):
                raise Stop('Deezer refused a request (HTTP %d); run again later.' % e.code) from None
            continue
        except (urllib.error.URLError, TimeoutError, ValueError):
            continue
        error = found.get('error') if isinstance(found, dict) else None
        if error and error.get('code') == 4:  # quota: wait and try again
            continue
        return None if error else found
    return None


def spotify_codes(sids):
    """Yield (id, ISRC and length), 50 at a time, through the sync's own read-only sign-in."""
    sys.path.insert(0, str(ROOT))
    import spotify_sync as sync
    token = sync.access_token(json.loads((ROOT / 'spotify-sync.json').read_text()), sync.PRIVATE)
    for i in range(0, len(sids), 50):
        if i:
            time.sleep(1.5)
        try:
            found = sync.request_json(sync.API + 'tracks?ids=' + ','.join(sids[i:i + 50]), token=token)
        except sync.SyncError as e:
            raise Stop(str(e)) from None
        tracks = found.get('tracks') or []
        for n, sid in enumerate(sids[i:i + 50]):
            track = tracks[n] if n < len(tracks) else None
            yield sid, ({'isrc': (track.get('external_ids') or {}).get('isrc'), 'ms': track.get('duration_ms') or 0} if track else None)


def plain(text):
    text = unicodedata.normalize('NFKD', (text or '').lower())
    text = re.sub(r"[(\[]\s*(feat|ft|with)\b[^)\]]*[)\]]|\s-\s*(feat|ft)\b.*$", ' ', text)
    return re.sub(r'[\W_]+', ' ', ''.join(c for c in text if not unicodedata.combining(c))).strip()


def same_recording(track, found):
    """Same lead artist, same title and version, and within 2.5 seconds of the length on file."""
    seconds = (track.get('duration') or 0) / 1000
    if not seconds or abs((found.get('duration') or 0) - seconds) > 2.5:
        return False
    lead, theirs = plain((track.get('a') or '').split(';')[0]), plain((found.get('artist') or {}).get('name'))
    return bool(lead and theirs) and (lead in theirs or theirs in lead) and plain(track.get('t')) == plain(found.get('title'))


def find_on_deezer(track):
    lead, title = (track.get('a') or '').split(';')[0], track.get('t') or ''
    for query in ('artist:"%s" track:"%s"' % (lead, title), '%s %s' % (lead, title)):
        hits = deezer('search?limit=25&q=' + urllib.parse.quote(query)) or {}
        for hit in hits.get('data') or []:
            if same_recording(track, hit):
                return hit['id']
    return None


def measure(audio_bytes):
    import librosa
    import numpy as np
    import soundfile as sf
    if audio_bytes[:3] == b'ID3':  # the decoder rejects the empty tag Deezer puts in front; skip it
        a, b, c, d = audio_bytes[6:10]
        audio_bytes = audio_bytes[10 + (a << 21 | b << 14 | c << 7 | d):]
    y, sr = sf.read(io.BytesIO(audio_bytes), dtype='float32', always_2d=True)
    y = librosa.resample(y.mean(axis=1), orig_sr=sr, target_sr=22050)
    hop = 256
    onset = librosa.onset.onset_strength(y=y, sr=22050, hop_length=hop, aggregate=np.median)
    _, frames = librosa.beat.beat_track(onset_envelope=onset, sr=22050, hop_length=hop)
    pulse = float(np.atleast_1d(librosa.feature.tempo(onset_envelope=onset, sr=22050, hop_length=hop, ac_size=10))[0])
    times = librosa.frames_to_time(frames, sr=22050, hop_length=hop)
    if len(times) < 12:
        return {'pulse': round(pulse, 2)}
    index = np.arange(len(times))
    slope, intercept = np.polyfit(index, times, 1)
    wobble = float(np.std(times - (slope * index + intercept)) / slope)
    return {'beats': round(60 / float(slope), 2), 'pulse': round(pulse, 2), 'wobble': round(wobble, 4)}


def read_track(job, measurer=None):
    """`job` is one of {'code': ISRC and length}, {'deezer_id': n} or {'track': an archive track}."""
    if 'code' in job:
        if not job['code'] or not job['code'].get('isrc'):
            return {'note': 'no recording code'}
        found = deezer('track/isrc:' + urllib.parse.quote(job['code']['isrc']))
        if found and abs((found.get('duration') or 0) - job['code']['ms'] / 1000) > 2.5:
            return {'note': 'different length on Deezer'}
    else:
        number = job.get('deezer_id') or find_on_deezer(job['track'])
        found = deezer('track/%d' % number) if number else None
    if not found or not found.get('id'):
        return {'note': 'not on Deezer'}
    reading = {'deezer_id': found['id']}
    if (found.get('bpm') or 0) > 0:
        reading['deezer'] = round(float(found['bpm']), 2)
    link = urllib.parse.urlparse(found.get('preview') or '')
    if link.scheme == 'https' and (link.hostname or '').endswith('.dzcdn.net'):
        try:
            audio = fetch(link.geturl())
            reading.update(measurer.submit(measure, audio).result() if measurer else measure(audio))
        except (urllib.error.URLError, TimeoutError, RuntimeError, ValueError) as e:
            reading['note'] = 'preview not read: ' + type(e).__name__
    else:
        reading['note'] = 'no preview'
    return reading


def run(jobs, readings, kind, known=None):
    """Read every (id, job) not already on file. `jobs` may be a generator, so lookups overlap."""
    began, done = time.monotonic(), 0
    with futures.ProcessPoolExecutor(4) as measurer, futures.ThreadPoolExecutor(10) as readers:
        waiting = {}
        try:
            for sid, job in jobs:
                if sid not in readings:
                    waiting[readers.submit(read_track, job, measurer)] = sid
            print('%d to read' % len(waiting), flush=True)
            for job in futures.as_completed(waiting):
                sid = waiting[job]
                readings[sid] = dict(job.result(), kind=kind, **({'known': known[sid]} if known else {}))
                done += 1
                if done % 50 == 0:
                    save_readings(readings)
                    print('  %d read, %.0fs' % (done, time.monotonic() - began), flush=True)
        finally:
            for job in waiting:
                job.cancel()
            save_readings(readings)


def holdout_tracks(data, size, seed=20261219):
    groups = collections.defaultdict(list)
    for track in data:
        if (track.get('tp') or 0) > 0 and not track.get('tq') and len(track.get('sid') or '') == 22 and style(track) != 'Uncategorized':
            groups[style(track)].append(track)
    rng, picked = random.Random(seed), []
    each = size // len(groups)
    for name in sorted(groups):
        picked += rng.sample(groups[name], min(each, len(groups[name])))
    return picked


def allowed(track, bpm, how):
    """Jazz (8 of 12) and Hip Hop (6 of 8) tested too weak: swing and half-time beats."""
    return how in ('deezer+beats', 'beats+pulse') and 110 <= bpm <= 140 and style(track) not in ('Jazz', 'Hip Hop')


def report(data, readings, kind):
    """How many published figures would be right, against Spotify's own, and how many tracks get one."""
    by_sid = {t['sid']: t for t in data}
    rows = [(by_sid.get(sid, {}), r) for sid, r in readings.items() if r.get('kind') == kind]
    table = collections.defaultdict(lambda: [0, 0])
    for track, reading in rows:
        bpm, how = verdict(reading)
        if bpm and allowed(track, bpm, how):
            for key in ('ALL', how, style(track)):
                table[key][1] += 1
                table[key][0] += near(bpm, reading['known'])
    print('%s: %d tracks with a known tempo, %d get a figure, %d right within %d BPM (%.0f%%)' % (
        kind, len(rows), table['ALL'][1], table['ALL'][0], CLOSE, 100 * table['ALL'][0] / max(1, table['ALL'][1])))
    print('  ' + ', '.join('%s %d/%d' % (k, *table[k]) for k in ('deezer+beats', 'beats+pulse') + ORDER if table[k][1]))


def november():
    """The separate 200-track set from 28 November 2026, already matched to Deezer."""
    path = ROOT / 'enrichment' / 'bpm-fill-20261128.json'
    return json.loads(path.read_text()) if path.exists() else {}


def propose(data, readings):
    changes = []
    for index, track in enumerate(data):
        reading = readings.get(track.get('sid'))
        if not reading or (track.get('tp') or 0) > 0 or (track.get('da') or 0) < SINCE:
            continue
        bpm, how = verdict(reading)
        if bpm and allowed(track, bpm, how):
            changes.append({'i': index, 'sid': track['sid'], 'a': track['a'], 't': track['t'], 'bpm': int(round(bpm)), 'how': how})
    return changes


def main():
    command = sys.argv[1] if len(sys.argv) > 1 else ''
    html, start, size, data = load_archive()
    readings = load_readings()
    try:
        if command == 'holdout':
            picked = {t['sid']: t['tp'] for t in holdout_tracks(data, int(sys.argv[2]) if len(sys.argv) > 2 else 600)}
            run(((sid, {'code': code}) for sid, code in spotify_codes([x for x in picked if x not in readings])), readings, 'holdout', picked)
            report(data, readings, 'holdout')
        elif command == 'check':
            rows = (november().get('holdout') or {}).get('rows') or {}
            rows = [r for r in (rows.values() if isinstance(rows, dict) else rows) if r.get('deezer_id') and r.get('known_bpm')]
            known = {'nov-%s' % r['deezer_id']: r['known_bpm'] for r in rows}
            run((('nov-%s' % r['deezer_id'], {'deezer_id': r['deezer_id']}) for r in rows), readings, 'check', known)
            report(data, readings, 'check')
        elif command == 'report':
            for kind in ('holdout', 'check'):
                report(data, readings, kind)
        elif command == 'stage':
            on_file = november()
            blanks = [t for t in data if (t.get('da') or 0) >= SINCE and not t.get('tp')]
            run(((t['sid'], {'deezer_id': (on_file.get(t['sid']) or {}).get('deezer_id'), 'track': t}) for t in blanks), readings, 'stage')
            print(collections.Counter(verdict(r)[1] for r in readings.values() if r.get('kind') == 'stage').most_common())
        elif command == 'apply':
            changes = propose(data, readings)
            left = sum(1 for t in data if (t.get('da') or 0) >= SINCE and not t.get('tp')) - len(changes)
            for change in changes[:10]:
                print('  ~%d  %s — %s  (%s)' % (change['bpm'], change['a'][:34], change['t'][:34], change['how']))
            print('%d tempos to fill, %d recent tracks left blank' % (len(changes), left))
            if '--apply' in sys.argv and changes:
                stamp = dt.datetime.now().strftime('%Y%m%d-%H%M%S')
                shutil.copy2(ROOT / 'index.html', ROOT / ('_backup-pre-tempo-%s.html' % stamp))
                for change in changes:
                    track = data[change['i']]
                    if track['sid'] != change['sid'] or track.get('tp'):
                        raise ValueError('Tempo change does not match a blank track.')
                    track['tp'], track['tq'] = change['bpm'], 1
                packed = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
                (ROOT / 'index.html').write_text(html[:start] + packed + html[start + size:], encoding='utf-8')
                print('applied; backup _backup-pre-tempo-%s.html' % stamp)
        else:
            print(__doc__)
    except Stop as e:
        print('Stopped: %s' % e)
        sys.exit(1)


if __name__ == '__main__':
    main()
