<template>
  <section class="rv-panel">
    <h1 class="rv-title">Civdrafts</h1>

    <div class="dc-cols">
      <div v-for="col in columns" :key="col.key">
        <h2 class="dc-head">{{ col.title }}</h2>
        <div class="dc-rows">
          <template v-for="r in col.rows" :key="r.id">
            <img :src="r.image" alt="" class="dc-img">
            <span class="dc-name">{{ r.name }}</span>
            <!-- Gespielt ≤ gepickt: Der Balken ist so lang wie die Picks, gefüllt so weit wie gespielt. -->
            <div v-if="col.key === 'played'" class="dc-track">
              <span class="dc-played" :style="{ width: share(r.played) }" />
              <span class="dc-unplayed" :style="{ width: share(r.picks - r.played) }" />
            </div>
            <div v-else class="dc-track"><span class="dc-ban" :style="{ width: share(r.bans) }" /></div>
            <span class="dc-count">{{ col.key === 'played' ? `${r.played} / ${r.picks}` : r.bans }}</span>
          </template>
        </div>
      </div>
    </div>

    <p class="dc-legend">
      <span><i class="dc-key dc-played" />gespielt</span>
      <span><i class="dc-key dc-unplayed" />gepickt, nicht gespielt</span>
    </p>

    <p v-if="neverPicked.length" class="dc-never">
      <span class="dc-never-label">Nie gepickt</span> {{ neverPicked.join(', ') }}
    </p>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { sortBy } from '@/services/gliddencupDrafts'

/** Meistgespielte Civs samt Picks und meistgebannte nebeneinander, darunter die nie gepickten. */
const props = defineProps({
  // optionStats(data, 'civ')
  stats: { type: Object, required: true },
})

// Mehr Zeilen passen nicht lesbar in eine Spalte.
const TOP = 10

const columns = computed(() => [
  { key: 'played', title: 'gespielt / gepickt' },
  { key: 'bans', title: 'Meistgebannt' },
].map(c => ({ ...c, rows: sortBy(props.stats.rows, c.key).slice(0, TOP) })))

// Gemeinsamer Maßstab für beide Spalten, damit Picks und Bans vergleichbar bleiben.
const max = computed(() => Math.max(1, ...columns.value.flatMap(c => c.rows.map(r => r[c.key === 'played' ? 'picks' : 'bans']))))
const share = n => `${(n / max.value) * 100}%`

// Nur Civs, die in einem Draft vorkamen: Der Pool der Presets ist auf aoe2cm kodiert.
// Ohne Civ-Draft gespielte Civs fehlen, sonst stünde dort etwas, das lief.
const neverPicked = computed(() => props.stats.rows.filter(r => !r.picks && !r.played).map(r => r.name).sort())
</script>

<style scoped>
.dc-cols { display: grid; grid-template-columns: repeat(2, 1fr); column-gap: 72px; margin-top: 28px; }

.dc-head { margin: 0 0 12px; font-size: 28px; font-weight: 500; color: var(--rv-dim); }

.dc-rows {
  display: grid;
  grid-template-columns: 48px 240px 1fr 100px;
  grid-auto-rows: 58px;
  column-gap: 14px;
  align-items: center;
}

.dc-img { width: 48px; height: 48px; object-fit: contain; }
.dc-name {
  overflow: hidden;
  font-family: 'Marcellus SC', serif;
  font-size: 28px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.dc-track { display: flex; height: 26px; }
.dc-played { background: var(--rv-accent); }
/* Innen gerahmt, damit der Rahmen die Balkenlänge nicht verändert. */
.dc-unplayed { box-shadow: inset 0 0 0 2px rgba(var(--rv-accent-rgb), 0.6); }
.dc-ban { background: rgba(var(--rv-wrong-rgb), 0.75); }
.dc-count { font-size: 30px; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }

.dc-legend { display: flex; gap: 36px; margin: 20px 0 0; font-size: 22px; color: var(--rv-dim); }

.dc-key {
  display: inline-block;
  width: 22px;
  height: 22px;
  margin-right: 10px;
  vertical-align: -3px;
}

.dc-never { margin: auto 0 0; font-size: 24px; line-height: 1.4; color: var(--rv-dim); }
.dc-never-label { margin-right: 12px; font-weight: 500; color: var(--rv-ink); }
</style>
