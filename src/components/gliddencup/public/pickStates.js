/**
 * Färbung der Pseudonym-Tipps, gemeinsam für Tippen und Tipps. Vor der
 * Auflösung: getippt (Petrol), eingeloggt (Blau) oder doppelt eingetragen
 * (Orange); doppelt hat Vorrang, weil dort etwas zu tun ist. Danach nur noch
 * richtig (hit) oder falsch (miss); doppelte Namen spielen dann keine Rolle mehr.
 * Die Klassen `gc-pick--<state>` und `gc-swatch` stehen in pickStates.css.
 */
export function pickStateOf (pick, solution, duplicate, locked = false) {
  if (!pick) return null
  if (solution) return pick === solution ? 'hit' : 'miss'
  if (duplicate) return 'warning'
  return locked ? 'info' : 'secondary'
}

/** `withLocked` nur beim Tippen: Nur dort gibt es eingeloggte Tipps zu sehen. */
export const pickLegend = (resolved, withLocked = false) => resolved
  ? [{ state: 'hit', text: 'richtig' }, { state: 'miss', text: 'falsch' }]
  : [
      { state: 'secondary', text: 'getippt' },
      ...(withLocked ? [{ state: 'info', text: 'eingeloggt' }] : []),
      { state: 'warning', text: 'doppelt eingetragen' },
    ]
