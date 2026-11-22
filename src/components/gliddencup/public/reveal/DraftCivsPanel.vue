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
            <div class="dc-track"><span :class="col.bar" :style="{ width: `${(r[col.key] / col.max) * 100}%` }" /></div>
            <span class="dc-count">{{ r[col.key] }}</span>
          </template>
        </div>
      </div>
    </div>

    <p v-if="neverPicked.length" class="dc-never">
      <span class="dc-never-label">Nie gepickt</span> {{ neverPicked.join(', ') }}
    </p>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { sortBy } from '@/services/gliddencupDrafts'

/** Meistgespielte, meistgepickte und meistgebannte Civs nebeneinander, darunter die nie gepickten. */
const props = defineProps({
  // optionStats(data, 'civ')
  stats: { type: Object, required: true },})

// Mehr Zeilen passen nicht lesbar in eine Spalte.
const TOP = 10

const columns = computed(() => [
  { key: 'played', title: 'Meistgespielt', bar: 'dc-played' },
  { key: 'picks', title: 'Meistgepickt', bar: 'dc-pick' },
  { key: 'bans', title: 'Meistgebannt', bar: 'dc-ban' },
].map(c => {
  const rows = sortBy(props.stats.rows, c.key).slice(0, TOP)
  return { ...c, rows, max: Math.max(1, rows[0]?.[c.key] ?? 0) }
}))

// Nur Civs, die in einem Draft vorkamen: Der Pool der Presets ist auf aoe2cm kodiert.
// Ohne Civ-Draft gespielte Civs fehlen, sonst stünde dort etwas, das lief.
const neverPicked = computed(() => props.stats.rows.filter(r => !r.picks && !r.played).map(r => r.name).sort())
</script>

<style scoped>
.dc-cols { display: grid; grid-template-columns: repeat(3, 1fr); column-gap: 56px; margin-top: 28px; }

.dc-head { margin: 0 0 12px; font-size: 28px; font-weight: 500; color: var(--rv-dim); }

.dc-rows {
  display: grid;
  grid-template-columns: 48px 210px 1fr 40px;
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
.dc-pick { background: rgba(var(--rv-ink-rgb), 0.55); }
.dc-ban { background: rgba(var(--rv-wrong-rgb), 0.75); }
.dc-count { font-size: 30px; text-align: right; font-variant-numeric: tabular-nums; }

.dc-never { margin: auto 0 0; font-size: 24px; line-height: 1.4; color: var(--rv-dim); }
.dc-never-label { margin-right: 12px; font-weight: 500; color: var(--rv-ink); }
</style>
