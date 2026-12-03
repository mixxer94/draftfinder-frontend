<!-- Eine Partie Billys: dichte Kopfzeile, darunter der ganze Chat als Mitschrift mit hervorgehobenen Billy-Zeilen. -->
<template>
  <article class="ledger" :class="won ? 'won' : 'lost'" :title="won ? 'Sieg' : 'Niederlage'">
    <header class="head">
      <span class="time">{{ formatTime(match.startedAt) }}</span>
      <span class="d-sr-only">{{ won ? 'Sieg' : 'Niederlage' }}</span>
      <span class="billy">
        <a :href="profileUrl(match.profileId)" target="_blank" rel="noopener">{{ match.alias }}</a>
        <BillyElo :match="match" :hide-kind="duel" />
      </span>
      <!-- Im Teamspiel sagt die Aufzählung aller Spieler nichts, nur im 1v1 zählt der Gegner -->
      <template v-if="duel">
        <span class="vs text-medium-emphasis">vs</span>
        <a
          v-for="p in match.opponents"
          :key="p.profileId"
          :href="profileUrl(p.profileId)"
          target="_blank"
          rel="noopener"
          class="opponent"
        ><span v-if="playerElo(match, p)" class="opponent-elo">{{ playerElo(match, p) }}</span>{{ p.alias || p.profileId }}</a>
      </template>
      <span class="meta">
        <span v-if="matchSize(match)" class="text-medium-emphasis">{{ matchSize(match) }}</span>
        <span class="duration">{{ formatDuration(match.durationSeconds) }}</span>
        <button
          v-if="lines.length"
          type="button"
          class="like text-medium-emphasis"
          :class="{ liked }"
          :aria-pressed="liked"
          :title="likeHint"
          :disabled="likeBusy"
          @click="toggleLike"
        >
          <v-icon size="18">{{ liked ? 'mdi-heart' : 'mdi-heart-outline' }}</v-icon>
          <span class="d-sr-only">Gefällt mir</span>
          <span v-if="likes">{{ likes }}</span>
        </button>
      </span>
    </header>

    <ol v-if="lines.length" class="transcript">
      <li v-for="(line, i) in lines" :key="i" :class="{ billy: line.billy }">
        <span class="who" :class="{ 'text-error': line.opponent && !line.billy }">{{ line.name }}</span>
        <span class="channel">{{ line.team ? 'Team' : '' }}</span>
        <span class="msg">{{ line.message }}</span>
      </li>
    </ol>

    <footer class="foot text-caption text-medium-emphasis">
      <span v-if="chatNote(match)">{{ chatNote(match) }}</span>
      <a :href="matchUrl(match)" target="_blank" rel="noopener">aoe2companion</a>
      <a v-if="match.replayProfileId" :href="replayUrl(match)" target="_blank" rel="noopener">Replay</a>
    </footer>
  </article>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import axios from 'axios'
import BillyElo from './BillyElo.vue'
import {
  chatLines, chatNote, formatDuration, formatTime, matchSize, matchUrl, playerElo, profileUrl, replayUrl
} from './matchView'

const props = defineProps({ match: { type: Object, required: true } })

const won = computed(() => props.match.outcome === 1)
const duel = computed(() => props.match.opponents.length === 1 && !props.match.team.length)
const lines = computed(() => chatLines(props.match))

const likes = ref(props.match.likes || 0)
const liked = ref(Boolean(props.match.liked))
const likeBusy = ref(false)
const likeHint = ref(null)

// Beim Neuladen bleibt die Karte bestehen (gleicher key), bekommt aber frische Daten
watch(() => props.match, match => {
  likes.value = match.likes || 0
  liked.value = Boolean(match.liked)
})

/**
 * Zeigt den Klick sofort an und übernimmt danach den Stand des Servers.
 * Der Server begrenzt Likes je Netzwerk; dann bleibt der Like aus.
 */
async function toggleLike () {
  const wasLiked = liked.value
  liked.value = !wasLiked
  likes.value += wasLiked ? -1 : 1
  likeBusy.value = true
  likeHint.value = null
  try {
    const url = `/api/billy/matches/${props.match.matchId}/like`
    const { data } = wasLiked ? await axios.delete(url) : await axios.post(url)
    likes.value = data.likes
    liked.value = data.liked
  } catch (e) {
    const data = e.response?.data
    if (e.response?.status === 429 && data?.likes !== undefined) {
      likes.value = data.likes
      liked.value = data.liked
      likeHint.value = 'Aus deinem Netzwerk kamen schon zu viele Likes'
    } else {
      liked.value = wasLiked
      likes.value += wasLiked ? 1 : -1
      console.error('Error toggling billy like:', e)
    }
  } finally {
    likeBusy.value = false
  }
}
</script>

<style scoped>
.ledger {
  padding: 12px 16px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.04);
}
/* Links eckig, damit die Ergebnisleiste als gerade Kante zur Karte gehört */
.ledger { border-radius: 0 8px 8px 0; border-left: 3px solid transparent; }
.ledger.won { border-left-color: rgb(var(--v-theme-success)); }
.ledger.lost { border-left-color: rgb(var(--v-theme-error)); }
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 12px;
  row-gap: 4px;
}
.time { font-variant-numeric: tabular-nums; font-weight: 600; }
.billy { display: inline-flex; align-items: baseline; gap: 8px; }
.billy a { font-weight: 600; color: rgb(var(--v-theme-secondary)); text-decoration: none; }
.opponent { display: inline-flex; align-items: baseline; gap: 8px; color: inherit; text-decoration: none; font-weight: 600; }
.opponent-elo { font-size: 1rem; font-variant-numeric: tabular-nums; }
.vs { font-size: 0.8125rem; }
.opponent:hover, .billy a:hover { text-decoration: underline; text-underline-offset: 3px; }
.meta { margin-left: auto; display: inline-flex; align-items: baseline; gap: 10px; }
.duration { font-size: 1rem; font-weight: 600; font-variant-numeric: tabular-nums; }

/* Eigene Spalte für den Kanal, damit Team- und Allgemein-Nachrichten bündig beginnen */
.transcript {
  list-style: none;
  margin: 10px 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: minmax(0, 11rem) 2.75rem minmax(0, 1fr);
  align-content: start;
  max-height: 24rem;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(var(--v-theme-on-surface), 0.25) transparent;
}
.transcript li { display: contents; }
.transcript li > span { padding: 2px 8px; font-size: 0.875rem; line-height: 1.45; }
.who {
  text-align: right;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(var(--v-theme-on-surface), 0.6);
}
.transcript li > .channel {
  padding-left: 0;
  padding-right: 0;
  font-size: 0.6875rem;
  font-weight: 600;
  line-height: 1.85;
  color: rgb(var(--v-theme-info));
}
.msg { overflow-wrap: anywhere; }
.transcript .billy > span { background: rgba(var(--v-theme-secondary), 0.06); }
.transcript .billy > .who { color: rgb(var(--v-theme-secondary)); font-weight: 600; border-radius: 4px 0 0 4px; }
.transcript .billy > .msg { font-weight: 500; border-radius: 0 4px 4px 0; }

.foot { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 8px; }
.foot a { color: inherit; }
.like { align-self: center; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; border-radius: 4px; font-size: 0.875rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.like:hover, .like.liked { color: rgb(var(--v-theme-error)) !important; }
.like:focus-visible { outline: 2px solid rgb(var(--v-theme-secondary)); outline-offset: 2px; }

@media (max-width: 600px) {
  .transcript { grid-template-columns: 2.75rem minmax(0, 1fr); }
  .who { grid-column: 1 / -1; text-align: left; padding-bottom: 0 !important; }
  .transcript .billy > .who { border-radius: 4px 4px 0 0; }
  .transcript .billy > .channel { border-radius: 0 0 0 4px; }
  .transcript .billy > .msg { border-radius: 0 0 4px 0; }
  .meta { margin-left: 0; }
}
</style>
