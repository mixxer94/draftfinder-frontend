<template>
  <AppBar />

  <v-container fluid class="pa-4" style="max-width: 1100px">
    <div class="d-flex align-center flex-wrap ga-2 mb-4">
      <h2 class="text-h6">Billys Spielhistorie</h2>
      <v-spacer />
      <v-btn-toggle v-model="size" mandatory density="compact" variant="outlined" divided color="secondary">
        <v-btn value="1v1" size="small">1v1</v-btn>
        <v-btn value="tg" size="small">TG</v-btn>
      </v-btn-toggle>
      <v-tooltip text="Nur gelikte Chats" location="bottom">
        <template #activator="{ props: tip }">
          <v-btn
            v-bind="tip"
            :icon="onlyLiked ? 'mdi-heart' : 'mdi-heart-outline'"
            :color="onlyLiked ? 'error' : undefined"
            :variant="onlyLiked ? 'tonal' : 'text'"
            :aria-pressed="onlyLiked"
            aria-label="Nur gelikte Chats"
            size="small"
            @click="onlyLiked = !onlyLiked"
          />
        </template>
      </v-tooltip>
      <v-tooltip text="Nur Partien, in denen Billy schreibt" location="bottom">
        <template #activator="{ props: tip }">
          <v-btn
            v-bind="tip"
            :icon="withChat ? 'mdi-chat' : 'mdi-chat-outline'"
            :color="withChat ? 'primary' : undefined"
            :variant="withChat ? 'tonal' : 'text'"
            :aria-pressed="withChat"
            aria-label="Nur Partien, in denen Billy schreibt"
            size="small"
            @click="withChat = !withChat"
          />
        </template>
      </v-tooltip>
      <v-btn variant="text" size="small" :loading="loading" @click="reload">
        <v-icon start>mdi-refresh</v-icon>
        Aktualisieren
      </v-btn>
    </div>

    <!-- Accounts und Namen sind Nebensache, die Spielhistorie steht im Vordergrund -->
    <button type="button" class="accounts-toggle text-body-2 mb-3" :aria-expanded="showAccounts" @click="showAccounts = !showAccounts">
      <v-icon size="18">{{ showAccounts ? 'mdi-chevron-down' : 'mdi-chevron-right' }}</v-icon>
      Accounts und Namen
    </button>

    <template v-if="showAccounts">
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
              <div
                v-for="ladder in ACCOUNT_LADDERS"
                :key="ladder.key"
                class="d-flex text-body-2"
                :title="account.elo[ladder.key] ? `Stand nach der Partie vom ${formatDate(account.elo[ladder.key].at)}` : null"
              >
                <span class="text-medium-emphasis" style="width: 4.5rem">{{ ladder.label }}</span>
                <strong class="tabular">{{ account.elo[ladder.key]?.rating ?? '—' }}</strong>
              </div>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <BillyAliases />
    </template>

    <v-alert v-if="error" type="error" variant="tonal" class="mb-4">{{ error }}</v-alert>

    <div v-for="day in days" :key="day.key" class="mb-6">
      <h3 class="text-subtitle-1 font-weight-medium mb-2">{{ day.title }}</h3>

      <div class="matches">
        <BillyMatchCard v-for="match in day.matches" :key="match.matchId" :match="match" />
      </div>
    </div>

    <div v-if="!loading && !visible.length && !error" class="text-caption text-center py-6">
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
import { chatLines } from '../components/billy/matchView'

const PAGE_SIZE = 100

// Die Account-Karten zeigen bewusst nur die Random-Map-Ladders, Empire Wars bleibt draußen
const ACCOUNT_LADDERS = [
  { key: 'RM 1v1', label: 'RM 1v1' },
  { key: 'RM TG', label: 'TG' }
]

const accounts = ref([])
const matches = ref([])
const hasMore = ref(false)
const loading = ref(false)
const error = ref('')
const withChat = ref(true)
const size = ref('1v1')
const onlyLiked = ref(false)
const showAccounts = ref(false)

// Ob Billy schreibt, erkennt erst chatLines über seinen Platz im Replay; der
// Server filtert nur auf Chat überhaupt. Deshalb fällt der Rest hier heraus,
// und das Weiterblättern hängt weiter an der letzten geladenen Partie.
const visible = computed(() => withChat.value
  ? matches.value.filter(m => chatLines(m).some(l => l.billy))
  : matches.value)

const days = computed(() => {
  const groups = []
  for (const match of visible.value) {
    const key = new Date(match.startedAt).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' })
    let day = groups[groups.length - 1]
    if (day?.key !== key) {
      day = {
        key,
        title: new Date(match.startedAt).toLocaleDateString('de-DE', {
          timeZone: 'Europe/Berlin', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric'
        }),
        matches: []
      }
      groups.push(day)
    }
    day.matches.push(match)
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
        withChat: withChat.value ? 1 : undefined,
        size: size.value,
        liked: onlyLiked.value ? 1 : undefined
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

watch([withChat, onlyLiked, size], () => loadPage())

onMounted(reload)
</script>

<style scoped>
.matches { display: flex; flex-direction: column; gap: 10px; }
.tabular { font-variant-numeric: tabular-nums; }
.accounts-toggle { display: inline-flex; align-items: center; gap: 2px; font-weight: 500; color: rgba(var(--v-theme-on-surface), 0.75); cursor: pointer; border-radius: 4px; }
.accounts-toggle:hover { color: rgb(var(--v-theme-on-surface)); }
.accounts-toggle:focus-visible { outline: 2px solid rgb(var(--v-theme-secondary)); outline-offset: 2px; }
</style>
