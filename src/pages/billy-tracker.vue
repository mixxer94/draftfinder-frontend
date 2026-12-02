<template>
  <AppBar />

  <v-container fluid class="pa-4" style="max-width: 1100px">
    <div class="d-flex align-center flex-wrap ga-2 mb-4">
      <h2 class="text-h6">Billys Spielhistorie</h2>
      <v-spacer />
      <v-btn variant="text" size="small" :loading="loading" @click="reload">
        <v-icon start>mdi-refresh</v-icon>
        Aktualisieren
      </v-btn>
    </div>

    <!-- Accounts mit aktueller Elo je Ladder und Namenschronik -->
    <v-row dense class="mb-2">
      <v-col v-for="account in accounts" :key="account.profileId" cols="12" sm="6" md="3">
        <v-card variant="tonal" class="h-100">
          <v-card-text class="py-3">
            <a
              class="text-body-2 font-weight-medium text-decoration-none"
              :href="`https://www.aoe2companion.com/players/${account.profileId}`"
              target="_blank"
              rel="noopener"
            >{{ account.alias || account.profileId }}</a>
            <div class="text-caption text-medium-emphasis mb-2">
              zuletzt {{ formatDate(account.lastPlayedAt) }}
            </div>
            <div class="d-flex flex-wrap ga-1">
              <v-chip
                v-for="(elo, ladder) in account.elo"
                :key="ladder"
                size="small"
                variant="outlined"
                :title="`Stand nach der Partie vom ${formatDate(elo.at)}`"
              >
                {{ ladder }} <strong class="ml-1">{{ elo.rating }}</strong>
              </v-chip>
            </div>
            <details v-if="account.names.length > 1" class="mt-2 text-caption">
              <summary class="cursor-pointer">{{ account.names.length }} Namen</summary>
              <div v-for="name in [...account.names].reverse()" :key="name.from" class="mt-1">
                <span class="font-weight-medium">{{ name.alias }}</span>
                <span class="text-medium-emphasis"> · {{ formatDate(name.from) }} – {{ formatDate(name.until) }}</span>
              </div>
            </details>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <div class="d-flex align-center flex-wrap ga-4 mb-4">
      <v-text-field
        v-model="playerQuery"
        density="compact"
        variant="outlined"
        hide-details
        clearable
        prepend-inner-icon="mdi-magnify"
        label="Mit oder gegen wen?"
        style="max-width: 320px"
      />
      <v-switch v-model="withChat" color="primary" density="compact" hide-details label="Nur Partien mit Chat" />
    </div>

    <v-alert v-if="error" type="error" variant="tonal" class="mb-4">{{ error }}</v-alert>

    <div v-for="day in days" :key="day.key" class="mb-6">
      <div class="d-flex align-baseline ga-2 mb-2">
        <h3 class="text-subtitle-1 font-weight-medium">{{ day.title }}</h3>
        <span class="text-caption text-medium-emphasis">
          {{ day.matches.length }} {{ day.matches.length === 1 ? 'Partie' : 'Partien' }} ·
          {{ day.wins }}–{{ day.matches.length - day.wins }}
        </span>
      </div>

      <v-card
        v-for="match in day.matches"
        :key="match.matchId"
        variant="tonal"
        class="mb-2 match-card"
        :class="match.outcome === 1 ? 'won' : 'lost'"
      >
        <v-card-text class="py-3">
          <div class="d-flex align-center flex-wrap ga-2">
            <v-icon :color="match.outcome === 1 ? 'success' : 'error'" size="small">
              {{ match.outcome === 1 ? 'mdi-trophy-variant' : 'mdi-skull-outline' }}
            </v-icon>
            <span class="text-body-2 font-weight-medium">{{ formatTime(match.startedAt) }}</span>
            <span class="text-body-2">{{ mapName(match.mapName) }}</span>
            <v-chip v-if="match.label" size="x-small" variant="outlined">{{ match.label }}</v-chip>
            <span class="text-caption text-medium-emphasis">{{ formatSeconds(match.durationSeconds) }}</span>
            <v-spacer />
            <span class="text-caption text-medium-emphasis">{{ match.alias }}</span>
            <span v-if="match.rating" class="text-body-2" :title="`Elo in der Ladder ${match.ladder}`">
              <span class="text-caption text-medium-emphasis">{{ match.ladder }}</span>
              {{ match.rating.old }} → {{ match.rating.new }}
              <span :class="ratingDelta(match) >= 0 ? 'text-success' : 'text-error'">
                ({{ ratingDelta(match) >= 0 ? '+' : '' }}{{ ratingDelta(match) }})
              </span>
            </span>
          </div>

          <div class="d-flex align-center flex-wrap ga-1 mt-2">
            <template v-if="match.team.length">
              <span class="text-caption text-medium-emphasis mr-1">mit</span>
              <PlayerChip v-for="player in match.team" :key="player.profileId" :player="player" :rated="!!match.ladder" />
            </template>
            <span class="text-caption text-medium-emphasis mx-1">gegen</span>
            <PlayerChip v-for="player in match.opponents" :key="player.profileId" :player="player" :rated="!!match.ladder" />
          </div>

          <div class="mt-3">
            <div v-for="(line, index) in match.chat" :key="index" class="text-body-2 mb-1">
              <v-chip
                size="x-small"
                variant="tonal"
                :color="line.channel === 1 ? 'info' : undefined"
                class="mr-2"
              >
                {{ line.channel === 1 ? 'Team' : 'Alle' }}
              </v-chip>
              <span class="font-weight-medium">{{ line.name || `Spieler ${line.player}` }}:</span>
              <span class="ml-1">{{ line.message }}</span>
            </div>
            <div class="d-flex align-center flex-wrap ga-3 text-caption text-medium-emphasis">
              <span>{{ chatNote(match) }}</span>
              <a
                class="text-medium-emphasis"
                :href="`https://www.aoe2companion.com/matches/${match.matchId}`"
                target="_blank"
                rel="noopener"
              >aoe2companion</a>
              <a
                v-if="match.replayProfileId"
                class="text-medium-emphasis"
                :href="replayUrl(match)"
                target="_blank"
                rel="noopener"
              >Replay</a>
            </div>
          </div>
        </v-card-text>
      </v-card>
    </div>

    <div v-if="!loading && !matches.length && !error" class="text-caption text-center py-6">
      Keine Partien gefunden
    </div>

    <div class="text-center">
      <v-btn v-if="hasMore" variant="tonal" :loading="loading" @click="loadMore">Ältere Partien laden</v-btn>
      <v-progress-circular v-else-if="loading" indeterminate size="24" />
    </div>
  </v-container>
</template>

<script setup>
import { ref, computed, watch, onMounted, h } from 'vue'
import { VChip } from 'vuetify/components'
import axios from 'axios'
import AppBar from '../components/AppBar.vue'

const PAGE_SIZE = 100

const accounts = ref([])
const matches = ref([])
const hasMore = ref(false)
const loading = ref(false)
const error = ref('')
const playerQuery = ref('')
const withChat = ref(false)

/**
 * Ein Mit- oder Gegenspieler, verlinkt auf sein Profil. Die Elo nur bei
 * gewerteten Partien - in der Lobby sagt sie nichts.
 */
const PlayerChip = (props) => {
  const p = props.player
  return h(VChip, {
    size: 'small',
    variant: 'outlined',
    href: `https://www.aoe2companion.com/players/${p.profileId}`,
    target: '_blank',
    rel: 'noopener'
  }, () => [
    p.alias || p.profileId,
    props.rated && p.oldRating > 0 ? h('span', { class: 'text-caption text-medium-emphasis ml-1' }, p.oldRating) : null
  ])
}
PlayerChip.props = ['player', 'rated']

const days = computed(() => {
  const groups = []
  for (const match of matches.value) {
    const key = new Date(match.startedAt).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' })
    let day = groups[groups.length - 1]
    if (day?.key !== key) {
      day = {
        key,
        title: new Date(match.startedAt).toLocaleDateString('de-DE', {
          timeZone: 'Europe/Berlin', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric'
        }),
        matches: [],
        wins: 0
      }
      groups.push(day)
    }
    day.matches.push(match)
    if (match.outcome === 1) day.wins++
  }
  return groups
})

function ratingDelta (match) {
  return match.rating.new - match.rating.old
}

function chatNote (match) {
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

function replayUrl (match) {
  return 'https://api.ageofempires.com/api/GameStats/AgeII/GetMatchReplay/'
    + `?matchId=${match.matchId}&profileId=${match.replayProfileId}`
}

function mapName (name) {
  return (name || '—').replace(/\.rms$/i, '')
}

function formatDate (value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('de-DE', {
    timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric'
  })
}

function formatTime (value) {
  return new Date(value).toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' })
}

function formatSeconds (seconds) {
  if (seconds === null || seconds === undefined) return '—'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`
}

/**
 * Holt die nächste Seite. Ohne before beginnt die Liste von vorn; danach
 * schließt jede Seite an die älteste geladene Partie an.
 */
async function loadPage (before) {
  loading.value = true
  try {
    const { data } = await axios.get('/api/billy/matches', {
      params: {
        limit: PAGE_SIZE,
        before: before || undefined,
        player: playerQuery.value?.trim() || undefined,
        withChat: withChat.value ? 1 : undefined
      }
    })
    matches.value = before ? [...matches.value, ...data.matches] : data.matches
    hasMore.value = data.hasMore
    error.value = ''
  } catch (e) {
    error.value = 'Die Spielhistorie konnte nicht geladen werden.'
    console.error('Error fetching billy matches:', e)
  } finally {
    loading.value = false
  }
}

function loadMore () {
  return loadPage(matches.value[matches.value.length - 1]?.startedAt)
}

async function loadAccounts () {
  try {
    const { data } = await axios.get('/api/billy/accounts')
    accounts.value = data.accounts
  } catch (e) {
    console.error('Error fetching billy accounts:', e)
  }
}

function reload () {
  loadAccounts()
  return loadPage()
}

// Die Suche läuft serverseitig über die ganze Historie, nicht nur über die
// geladenen Seiten - deshalb erst nach einer Tipppause abfragen
let searchTimer = null
watch(playerQuery, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadPage(), 400)
})
watch(withChat, () => loadPage())

onMounted(reload)
</script>

<style scoped>
.match-card.won { border-left: 3px solid rgb(var(--v-theme-success)); }
.match-card.lost { border-left: 3px solid rgb(var(--v-theme-error)); }
</style>
