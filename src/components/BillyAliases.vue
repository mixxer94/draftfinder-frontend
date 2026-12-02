<!-- Alle Pseudonyme Billys über alle Accounts mit dem Zeitpunkt der Erstnutzung. Lädt sich selbst. -->
<template>
  <v-card variant="tonal" class="mb-4">
    <v-card-text>
      <div class="d-flex align-baseline flex-wrap ga-2 mb-3">
        <span class="text-subtitle-2">Billys Namen</span>
        <span class="text-caption text-medium-emphasis">{{ aliases.length }} Pseudonyme, neueste zuerst</span>
      </div>

      <div v-if="error" class="text-caption text-error">{{ error }}</div>

      <v-table v-else density="compact" fixed-header height="320" class="bg-transparent">
        <thead>
          <tr>
            <th>Pseudonym</th>
            <th>Account</th>
            <th>Erstmals</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="entry in aliases" :key="`${entry.profileId}|${entry.alias}`">
            <td class="font-weight-medium">{{ entry.alias }}</td>
            <td>
              <a
                class="text-decoration-none"
                :href="`https://www.aoe2companion.com/players/${entry.profileId}`"
                target="_blank"
                rel="noopener"
              >{{ entry.profileId }}</a>
            </td>
            <td class="text-no-wrap">{{ formatDateTime(entry.firstUsedAt) }}</td>
          </tr>
        </tbody>
      </v-table>
    </v-card-text>
  </v-card>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'

const aliases = ref([])
const error = ref('')

function formatDateTime (value) {
  return new Date(value).toLocaleString('de-DE', {
    timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })
}

onMounted(async () => {
  try {
    const { data } = await axios.get('/api/billy/aliases')
    aliases.value = data.aliases
  } catch (e) {
    console.error('Error fetching billy aliases:', e)
    error.value = 'Die Namen konnten nicht geladen werden.'
  }
})
</script>
