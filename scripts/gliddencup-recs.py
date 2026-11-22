"""Trägt die gespielten Spiele aus den Recorded Games in src/assets/gliddencup-drafts.json ein.

Läuft nach scripts/gliddencup-drafts.mjs, weil das die Datei neu schreibt:

    python -P scripts/gliddencup-recs.py <replays-ordner>

<replays-ordner> enthält je Match-Slot ein ZIP (R1-M1.zip …) mit den
.aoe2record-Dateien, wie sie hidden-communicator ablegt. Braucht mgz
(pip install mgz).

Spieler werden über ihre Steam-Profil-ID den Pseudonymen zugeordnet: Eine ID
taucht in allen Matches ihres Spielers auf, die Schnittmenge der Teilnehmer
dieser Matches ergibt das Pseudonym. Spielnamen landen nirgends.
"""
import json
import re
import sys
import tempfile
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

import mgz.fast
import mgz.model
from mgz.model import parse_match

DATA_FILE = Path(__file__).resolve().parent.parent / 'src' / 'assets' / 'gliddencup-drafts.json'

# Civs, die mgz noch nicht kennt. Beide folgen aus den Civ-Drafts: Unter den
# Picks der Spieler, die sie spielten, ist es jeweils die einzige Civ, die mgz
# nicht schon unter eigener ID führt.
NEW_CIVS = {'60': 'Saxons', '61': 'Varangians'}

# Abweichende Namen zwischen mgz und aoe2cm.
CIV_ALIASES = {'Maya': 'Mayans', 'Inca': 'Incas'}

_get_dataset = mgz.model.get_dataset


def get_dataset(version, mod):
    dataset_id, dataset = _get_dataset(version, mod)
    for civ_id, name in NEW_CIVS.items():
        dataset['civilizations'].setdefault(civ_id, {'name': name})
    return dataset_id, dataset


mgz.model.get_dataset = get_dataset

# Neuere Recs haben Postgame-Blöcke, die mgz nicht kennt. Sie enthalten nur
# Weltzeit und Ranglisten, nichts für Map oder Sieger.
_postgame = mgz.fast.postgame


def postgame(data):
    try:
        return _postgame(data)
    except (ValueError, RuntimeError):
        return {}


mgz.fast.postgame = postgame


def norm(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())


def read_games(zip_path):
    """Alle Spiele eines Match-ZIPs, nach Startzeit. Doppelte Recs (gleiche GUID) zählen einmal."""
    games = {}
    with tempfile.TemporaryDirectory() as tmp, zipfile.ZipFile(zip_path) as z:
        z.extractall(tmp)
        for f in Path(tmp).rglob('*.aoe2record'):
            with open(f, 'rb') as h:
                m = parse_match(h)
            games.setdefault(m.guid, {
                'timestamp': m.timestamp,
                'map': m.map.name,
                'players': [(p.profile_id, p.civilization, p.winner) for p in m.players],
            })
    return sorted(games.values(), key=lambda g: g['timestamp'])


def assign_pseudonyms(games_by_slot, matches):
    """Profil-ID → Pseudonym: erst über die Schnittmenge, dann per Ausschluss je Match."""
    slots_of = {}
    for slot, games in games_by_slot.items():
        for g in games:
            for profile, _, _ in g['players']:
                slots_of.setdefault(profile, set()).add(slot)
    pairs = {slot: {m['a'], m['b']} for slot, m in matches.items()}
    names = {}
    for profile, slots in slots_of.items():
        common = set.intersection(*(pairs[s] for s in slots))
        if len(common) == 1:
            names[profile] = common.pop()
    changed = True
    while changed:
        changed = False
        for profile, slots in slots_of.items():
            if profile in names:
                continue
            for s in slots:
                rest = pairs[s] - {names.get(p) for p in slots_of if s in slots_of[p] and p != profile}
                if len(rest) == 1:
                    names[profile] = rest.pop()
                    changed = True
                    break
    missing = [p for p in slots_of if p not in names]
    if missing:
        sys.exit(f'{len(missing)} Profile ohne Pseudonym')
    return names


def option_id(options, name, kind):
    """ID der Map oder Civ in den Draft-Optionen; Maps heißen im Spiel z. B. „Glidden_Fez“."""
    wanted = norm(re.sub(r'^Glidden_', '', CIV_ALIASES.get(name, name)))
    for oid, o in options.items():
        if norm(o['name']) == wanted or (kind == 'map' and (wanted in norm(o['name']) or norm(o['name']) in wanted)):
            return oid
    return None


def civ_image(civ_id):
    """Pfad des Emblems; lädt es wie scripts/gliddencup-drafts.mjs von aoe2cm, falls es noch fehlt. None, wenn es dort keins gibt."""
    file = f'civ-{re.sub(r"[^a-z0-9]+", "-", civ_id.lower())}.png'
    target = DATA_FILE.parent.parent.parent / 'public' / 'gliddencup' / 'draft' / file
    if target.exists():
        return f'/gliddencup/draft/{file}'
    try:
        with urllib.request.urlopen(f'https://aoe2cm.net/images/civemblems/{civ_id.lower()}.png') as res:
            target.write_bytes(res.read())
    except urllib.error.HTTPError:
        return None
    return f'/gliddencup/draft/{file}'


def main():
    replays = Path(sys.argv[1])
    data = json.loads(DATA_FILE.read_text(encoding='utf-8'))
    matches = {m['slot']: m for m in data['matches']}
    games_by_slot = {z.stem: read_games(z) for z in sorted(replays.glob('*.zip')) if z.stem in matches}
    names = assign_pseudonyms(games_by_slot, matches)

    for slot, games in games_by_slot.items():
        m = matches[slot]
        played = []
        for g in games:
            map_id = option_id(data['options']['map'], g['map'], 'map')
            if not map_id:
                sys.exit(f'{slot}: unbekannte Map {g["map"]}')
            civs, winner = {}, None
            for profile, civ, won in g['players']:
                side = 'a' if names[profile] == m['a'] else 'b'
                civ_id = option_id(data['options']['civ'], civ, 'civ')
                if not civ_id:
                    # Gespielt, aber in keinem Civ-Draft vorgekommen (Match ohne Civ-Draft).
                    civ_id = CIV_ALIASES.get(civ, civ)
                    data['options']['civ'][civ_id] = {'name': civ_id, 'image': civ_image(civ_id)}
                civs[side] = civ_id
                if won:
                    winner = side
            played.append({'map': map_id, 'civs': civs, 'winner': winner})
        m['played'] = played
        wins = [sum(g['winner'] == s for g in played) for s in 'ab']
        print(f'{slot}: {len(played)} Spiele, {wins[0]}:{wins[1]} ({m["a"]} : {m["b"]})')

    DATA_FILE.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


main()
