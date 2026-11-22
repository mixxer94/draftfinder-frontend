/**
 * Auswertung der aoe2cm-Drafts eines Turniers. Reine Funktionen über
 * src/assets/gliddencup-drafts.json (erzeugt von scripts/gliddencup-drafts.mjs).
 *
 * Im Map-Draft pickt jeder Spieler eine Home-Map, die Admin-Picks aus den
 * übrigen Maps sind die Decider (by: null). Im Civ-Draft gibt es nur Bans
 * und Picks der Spieler. Was tatsächlich gespielt wurde, steht je Match in
 * `played` (aus den Recorded Games, scripts/gliddencup-recs.py).
 */

/**
 * Zählt je Option Picks, Bans, Decider und gespielte Spiele einer Draft-Art.
 *
 * `notPicked` zählt die Drafts, in denen die Option weder gepickt noch Admin-Map
 * wurde, so wie die Turnierleitung Map-Bans zählt. Das weicht von `bans` ab,
 * weil Bans auf aoe2cm nur für den eigenen Spieler gelten: Beide können dieselbe
 * Map bannen (`doubleBanned`), und dafür bleibt eine andere unberührt (`untouched`).
 */
export function optionStats (data, type) {
  const drafts = draftsOf(data, type)
  const rows = new Map(Object.entries(data.options[type]).map(([id, o]) => [id, {
    id, ...o, picks: 0, bans: 0, decider: 0, played: 0, notPicked: 0, doubleBanned: 0, untouched: 0,
  }]))
  for (const d of drafts) {
    for (const row of rows.values()) {
      const own = d.actions.filter(a => a.option === row.id)
      const bans = own.filter(a => a.action === 'ban').length
      if (own.some(a => a.action === 'pick')) continue
      row.notPicked++
      if (bans > 1) row.doubleBanned++
      if (bans === 0) row.untouched++
    }
  }
  const games = data.matches.flatMap(m => m.played ?? [])
  for (const id of games.flatMap(g => (type === 'map' ? [g.map] : Object.values(g.civs)))) {
    if (rows.has(id)) rows.get(id).played++
  }
  for (const a of drafts.flatMap(d => d.actions)) {
    const row = rows.get(a.option)
    if (!row) continue
    if (a.action === 'ban') row.bans++
    else if (a.by) row.picks++
    else row.decider++
  }
  return { rows: [...rows.values()] }
}

/**
 * Die echten Bans einer Option samt Grund, warum sie von `notPicked` abweichen,
 * z. B. „13× (in 2 Drafts doppelt)“. null, wenn beide Zahlen gleich sind.
 */
export function notPickedNote (row) {
  const parts = []
  if (row.doubleBanned) parts.push(`in ${draftCount(row.doubleBanned)} doppelt`)
  if (row.untouched) parts.push(`in ${draftCount(row.untouched)} gar nicht`)
  return parts.length ? `${row.bans}× (${parts.join(', ')})` : null
}

const draftCount = n => `${n} ${n === 1 ? 'Draft' : 'Drafts'}`

/** Optionen nach einem Zähler sortiert, Gleichstand alphabetisch. */
export const sortBy = (rows, key) => [...rows].sort((x, y) => (y[key] - x[key]) || x.name.localeCompare(y.name))

/**
 * Je Spieler (Pseudonym) die eigenen Bans und Picks beider Draft-Arten, je
 * Option gezählt und häufigste zuerst, dazu die Zahl seiner Sets. Spieler mit
 * den meisten Sets zuerst, bei Gleichstand in der Reihenfolge ihres ersten Sets.
 */
export function playerDrafts (data) {
  const players = new Map()
  const entry = name => {
    if (!players.has(name)) players.set(name, { pseudonym: name, sets: 0, map: { ban: new Map(), pick: new Map() }, civ: { ban: new Map(), pick: new Map() } })
    return players.get(name)
  }
  for (const m of data.matches) {
    for (const side of ['a', 'b']) {
      const p = entry(m[side])
      p.sets++
      for (const d of m.drafts) {
        for (const a of d.actions.filter(x => x.by === side)) {
          const counts = p[d.type][a.action]
          counts.set(a.option, (counts.get(a.option) ?? 0) + 1)
        }
      }
    }
  }
  const sorted = counts => [...counts].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map(([id, count]) => ({ id, count }))
  // sort ist stabil, Gleichstand bleibt also in der Reihenfolge des ersten Sets.
  return [...players.values()].sort((x, y) => y.sets - x.sets).map(p => ({
    ...p,
    map: { ban: sorted(p.map.ban), pick: sorted(p.map.pick) },
    civ: { ban: sorted(p.civ.ban), pick: sorted(p.civ.pick) },
  }))
}

const draftsOf = (data, type) => data.matches.flatMap(m => m.drafts.filter(d => d.type === type))
