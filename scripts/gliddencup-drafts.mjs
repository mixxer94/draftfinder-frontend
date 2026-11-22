#!/usr/bin/env node
/**
 * Erzeugt src/assets/gliddencup-drafts.json und die Bilder unter
 * public/gliddencup/draft/ aus den aoe2cm-Drafts eines abgeschlossenen Turniers.
 *
 * Eingabe sind Matches und Spieler als JSON aus hidden-communicator:
 *
 *   cd ../hidden-communicator
 *   node scripts/db-read.mjs matches '{"tournamentId":{"$oid":"<id>"}}' > matches.json
 *   node scripts/db-read.mjs players '{"tournamentId":{"$oid":"<id>"}}' > players.json
 *   cd ../draftfinder-frontend
 *   node scripts/gliddencup-drafts.mjs <slug> matches.json players.json [<slot>=<draft-url> …]
 *
 * Draft-Links, die nie per DM beim Bot ankamen, lassen sich je Match-Slot
 * anhängen, z. B. R3-M1=https://aoe2cm.net/draft/oCVIT. Die gespielten Spiele
 * trägt danach scripts/gliddencup-recs.py aus den Recorded Games nach.
 *
 * Gespeichert werden nur Pseudonyme; die Klarnamen kommen zur Laufzeit aus der
 * öffentlichen Projektion, damit die Zuordnung nicht vorab im Bundle steht.
 */
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const AOE2CM = 'https://aoe2cm.net'
const ROOT = new URL('../', import.meta.url)
const IMAGE_DIR = new URL('public/gliddencup/draft/', ROOT)

const [slug, matchesFile, playersFile, ...extraArgs] = process.argv.slice(2)
if (!playersFile) {
  console.error('Aufruf: node scripts/gliddencup-drafts.mjs <slug> <matches.json> <players.json> [<slot>=<draft-url> …]')
  process.exit(1)
}

const matches = JSON.parse(await readFile(matchesFile, 'utf8'))
for (const arg of extraArgs) {
  const [slot, url] = arg.split('=')
  const match = matches.find(m => m.slotCode === slot)
  if (!match) throw new Error(`Unbekannter Slot ${slot}`)
  match.drafts = [...(match.drafts ?? []), { url }]
}
const players = JSON.parse(await readFile(playersFile, 'utf8'))
const pseudonymOf = new Map(players.map(p => [p._id.$oid, p.pseudonym]))

const options = { map: {}, civ: {} }
const imageJobs = new Map()
const out = []

for (const m of matches.sort((x, y) => x.slotCode.localeCompare(y.slotCode))) {
  const drafts = []
  for (const { url } of m.drafts ?? []) {
    const draft = await fetchDraft(url.split('/').pop())
    if (!draft) continue
    const type = draft.preset.name.toLowerCase().includes('civ') ? 'civ' : 'map'
    collectOptions(type, draft.preset)
    // Bei Neustarts zählt der letzte vollständige Draft je Art.
    const i = drafts.findIndex(d => d.type === type)
    if (i >= 0) drafts.splice(i, 1)
    drafts.push({
      type,
      // Host ist in allen Drafts Spieler A: Er legt den Draft an und schickt den Link.
      actions: draft.events
        .filter(e => e.actionType === 'pick' || e.actionType === 'ban')
        .map(e => ({ by: { HOST: 'a', GUEST: 'b' }[e.player] ?? null, action: e.actionType, option: e.chosenOptionId })),
    })
  }
  out.push({
    slot: m.slotCode,
    round: m.roundLabel,
    a: pseudonymOf.get(m.playerA.playerId.$oid),
    b: pseudonymOf.get(m.playerB.playerId.$oid),
    drafts,
  })
}

// Civ-Presets nennen ihre Civs nur kodiert; Name und Emblem folgen aus der gewählten ID.
for (const id of new Set(out.flatMap(m => m.drafts.filter(d => d.type === 'civ').flatMap(d => d.actions.map(a => a.option))))) {
  addOption('civ', id, id, `/images/civemblems/${id.toLowerCase()}.png`)
}

await mkdir(IMAGE_DIR, { recursive: true })
for (const [file, { src, option }] of imageJobs) {
  // Vorhandene Bilder bleiben, auch von Hand abgelegte: Das Fandom-Wiki (Bilder
  // neuer Maps) lehnt Skripte ab, und neu laden braucht es ohnehin nicht.
  if (existsSync(new URL(file, IMAGE_DIR))) continue
  const res = await fetch(src)
  if (!res.ok) {
    console.warn(`Kein Bild für ${option.name} (HTTP ${res.status}), bitte als ${file} ablegen`)
    option.image = null
    continue
  }
  await writeFile(new URL(file, IMAGE_DIR), Buffer.from(await res.arrayBuffer()))
}

await writeFile(new URL('src/assets/gliddencup-drafts.json', ROOT), JSON.stringify({ slug, options, matches: out }, null, 2) + '\n')
console.log(`${out.length} Matches, ${out.flatMap(m => m.drafts).length} Drafts, ${imageJobs.size} Bilder`)

/** Ein Draft von aoe2cm; null, wenn er dort nicht mehr existiert oder unvollständig ist. */
async function fetchDraft (id) {
  const res = await fetch(`${AOE2CM}/api/draft/${id}`)
  if (!res.ok) return null
  const draft = await res.json()
  const actions = draft.events.filter(e => e.actionType).length
  return draft.preset && actions === draft.preset.turns.filter(t => t.action !== 'REVEAL_ALL').length ? draft : null
}

/** Merkt Name und Bild jeder Map des Presets, auch der nie gewählten. */
function collectOptions (type, preset) {
  if (type !== 'map') return
  for (const o of preset.pools?.[0]?.draftOptions ?? []) addOption('map', o.id, o.name, o.imageUrls.emblem)
}

function addOption (type, id, name, src) {
  if (options[type][id]) return
  const ext = src.match(/\.(png|webp|jpe?g)/i)?.[1] ?? 'png'
  const file = `${type}-${id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`
  options[type][id] = { name, image: `/gliddencup/draft/${file}` }
  imageJobs.set(file, { src: src.startsWith('http') ? src : AOE2CM + src, option: options[type][id] })
}
