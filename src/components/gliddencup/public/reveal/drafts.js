import data from '@/assets/gliddencup-drafts.json'
import { optionStats, playerDrafts } from '@/services/gliddencupDrafts'

export { data as draftData }

// Spieler je Folie: Mit zwei Zeilen Map-Namen je Spieler passen acht lesbar auf eine Folie.
const PLAYERS_PER_PAGE = 8

/**
 * Alles für die Draft-Folien, oder null, wenn die Draft-Daten zu einem anderen
 * Turnier gehören. Mit `npm run dev:mock` immer: Das Testturnier der Attrappe
 * hat einen eigenen Slug, und die Folien sollen sich dort abnehmen lassen.
 */
export function draftSummary (tournament) {
  if (tournament?.slug !== data.slug && import.meta.env.MODE !== 'mock') return null
  const players = playerDrafts(data)
  return {
    maps: optionStats(data, 'map'),
    civs: optionStats(data, 'civ'),
    playerPages: Array.from({ length: Math.ceil(players.length / PLAYERS_PER_PAGE) }, (_, i) =>
      players.slice(i * PLAYERS_PER_PAGE, (i + 1) * PLAYERS_PER_PAGE)),
  }
}

/**
 * Folien der Drafts, getrennt nach Platz im Ablauf: `overview` mit den
 * Gesamtübersichten „maps“ und „civs“ vor der Rangliste, `perPlayer` mit den
 * Spielern seitenweise („mapPlayers“, „civPlayers“) als Nachtrag danach.
 */
export function draftSlides (tournament) {
  const s = draftSummary(tournament)
  if (!s) return { overview: [], perPlayer: [] }
  const pages = (group, item) => s.playerPages.map((_, page) => ({ group, item, page }))
  return {
    overview: [{ group: 'maps', item: 'draft-maps', page: 0 }, { group: 'civs', item: 'draft-civs', page: 0 }],
    perPlayer: [...pages('mapPlayers', 'draft-map-players'), ...pages('civPlayers', 'draft-civ-players')],
  }
}
