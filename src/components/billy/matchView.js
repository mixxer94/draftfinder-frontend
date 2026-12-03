// Gemeinsame Aufbereitung einer Partie für die Match-Karte des Billy-Trackers.

export function formatTime (value) {
  return new Date(value).toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' })
}

// Ranked läuft mit 1,7-facher Geschwindigkeit
const GAME_SPEED = 1.7

/**
 * Spielzeit aus der Echtzeit der Match-History. Der Ladebildschirm steckt in
 * der Echtzeit mit drin, deshalb liegt das Ergebnis meist 1–2 Minuten über
 * der Spielzeit, die aoe2companion zeigt.
 */
export function formatDuration (realSeconds) {
  if (realSeconds === null || realSeconds === undefined) return '—'
  const seconds = realSeconds * GAME_SPEED
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`
}

/** "1v1", "2v2" … ohne den Spielmodus davor. */
export function matchSize (match) {
  return match.label?.match(/\d+v\d+/)?.[0] || null
}

/**
 * Billys Elo zur Partie: Stand vor dem Spiel und die Ladder.
 * 1v1 und Teamspiele sind getrennte Wertungen, deshalb steht die Art immer
 * dabei. null bei Lobby-Partien.
 */
export function billyElo (match) {
  if (!match.rating?.old) return null
  const ladder = match.ladder || ''
  return {
    rating: match.rating.old,
    team: /TG/.test(ladder),
    kind: /TG/.test(ladder) ? 'Team' : '1v1',
    ladder
  }
}

/**
 * Billys Platznummer im Chat. Das Replay nennt nur Platznummern, keine
 * Profil-IDs, und Billys Name im Spiel kann vom gespeicherten Alias abweichen,
 * weil er sich oft umbenennt. Deshalb: zuerst ein Treffer auf seinen Alias,
 * dann der einzige Platz, dessen Name keinem anderen Teilnehmer gehört, und
 * zuletzt ein Name mit "billy". Bleibt es offen, null.
 */
export function billySlot (match) {
  const lines = (match.chat || []).filter(l => l.name)
  const exact = lines.find(l => l.name === match.alias)
  if (exact) return exact.player

  const others = new Set([...match.team, ...match.opponents].map(p => p.alias))
  const unknown = lines.filter(l => !others.has(l.name))
  const slots = new Set(unknown.map(l => l.player))
  if (slots.size === 1) return [...slots][0]

  const billy = new Set(lines.filter(l => /billy/i.test(l.name)).map(l => l.player))
  return billy.size === 1 ? [...billy][0] : null
}

/**
 * Der Chat mit Sprecher, Kanal und der Markierung, ob Billy schreibt.
 * Zeilen ohne Namen erben ihn von einer anderen Zeile desselben Platzes.
 */
export function chatLines (match) {
  const lines = match.chat || []
  const slot = billySlot(match)
  const names = new Map()
  for (const l of lines) if (l.name && !names.has(l.player)) names.set(l.player, l.name)
  const opponents = new Set(match.opponents.map(p => p.alias))

  return lines.map(l => {
    const name = l.name || names.get(l.player) || `Spieler ${l.player}`
    return {
      ...l,
      name,
      billy: slot !== null && l.player === slot,
      opponent: opponents.has(name),
      team: l.channel === 1
    }
  })
}

// Grüße und reine Taunts wie "11: ( Lachen )" sagen nichts über die Partie
const FILLER = /^\s*(\d+:\s*\(.*\)|gg+|wp|ggwp|gg ?wp|gl|hf|gl ?hf|ty|thx)\s*$/i

/**
 * Ob Billy in der Partie wirklich etwas zu sagen hat: mindestens zwei
 * Zeilen von ihm, die keine Grüße oder Taunts sind.
 */
export function billyTalks (match) {
  return chatLines(match).filter(l => l.billy && !FILLER.test(l.message)).length >= 2
}

export function chatNote (match) {
  switch (match.replayStatus) {
    case 'pending': return 'Chat wird noch ausgelesen'
    case 'no_replay': return 'Kein Replay hochgeladen – kein Chat'
    case 'failed': return 'Replay konnte nicht ausgelesen werden'
  }
  if (!match.chat.length) return 'Kein Chat'
  if (match.replayProfileId !== match.profileId) {
    const viewer = [...match.team, ...match.opponents].find(p => p.profileId === match.replayProfileId)
    return `Aus Sicht von ${viewer?.alias || match.replayProfileId} – Billys Teamchat fehlt`
  }
  return ''
}

export function profileUrl (profileId) {
  return `https://www.aoe2companion.com/players/${profileId}`
}

export function matchUrl (match) {
  return `https://www.aoe2companion.com/matches/${match.matchId}`
}

export function replayUrl (match) {
  return 'https://api.ageofempires.com/api/GameStats/AgeII/GetMatchReplay/'
    + `?matchId=${match.matchId}&profileId=${match.replayProfileId}`
}

/** Elo eines Mit- oder Gegenspielers, nur bei gewerteten Partien. */
export function playerElo (match, player) {
  return match.ladder && player.oldRating > 0 ? player.oldRating : null
}
