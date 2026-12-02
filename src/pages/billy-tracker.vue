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

    <!-- Accounts mit aktueller Elo je Ladder -->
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
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <BillyAliases />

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

      <div class="matches">
        <BillyMatchCard v-for="match in day.matches" :key="match.matchId" :match="match" />
      </div>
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
import { ref, computed, watch, onMounted } from 'vue'
import axios from 'axios'
import AppBar from '../components/AppBar.vue'
import BillyMatchCard from '../components/billy/BillyMatchCard.vue'
import BillyAliases from '../components/BillyAliases.vue'

const PAGE_SIZE = 100

const accounts = ref([])
const matches = ref([])
const hasMore = ref(false)
const loading = ref(false)
const error = ref('')
const playerQuery = ref('')
const withChat = ref(true)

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

function formatDate (value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('de-DE', {
    timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric'
  })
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
.matches { display: flex; flex-direction: column; gap: 10px; }
</style>
