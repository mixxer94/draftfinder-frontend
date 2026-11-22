<template>
  <section class="rv-panel">
    <h1 class="rv-title">Mapdrafts</h1>

    <div class="dm-grid dm-head">
      <span />
      <span style="grid-column: 2 / 4">gespielt / gepickt</span>
      <span style="grid-column: 4 / 6">nicht gepickt</span>
    </div>
    <div class="dm-grid dm-rows">
      <template v-for="r in rows" :key="r.id">
        <div class="dm-map">
          <img v-if="r.image" :src="r.image" alt="" class="dm-img">
          <span v-else class="dm-img" />
          <span class="dm-name">{{ r.name }}</span>
        </div>
        <!-- Gespielt ≤ gepickt: Der Balken ist so lang wie die Picks, gefüllt so weit wie gespielt. -->
        <div class="dm-track">
          <span class="dm-played" :style="{ width: share(r.played) }" />
          <span class="dm-unplayed" :style="{ width: share(r.total - r.played) }" />
        </div>
        <div class="dm-count">{{ r.played }} / {{ r.total }}<span v-if="r.decider" class="dm-dim"> ({{ r.decider }})</span></div>
        <div class="dm-track"><span class="dm-ban" :style="{ width: share(r.notPicked) }" /></div>
        <div class="dm-count dm-right">
          {{ r.notPicked }}
          <v-tooltip v-if="r.note" :text="`Tatsächlich gebannt: ${r.note}`" location="top">
            <template #activator="{ props: tip }"><span v-bind="tip" class="dm-star">*</span></template>
          </v-tooltip>
        </div>
      </template>
    </div>

    <p class="dm-legend">
      <span><i class="dm-key dm-played" />gespielt</span>
      <span><i class="dm-key dm-unplayed" />gepickt, nicht gespielt</span>
      <span>(Admin-Pick)</span>
    </p>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { notPickedNote, sortBy } from '@/services/gliddencupDrafts'

/** Alle Maps des Pools mit gespielten, gepickten und nicht gepickten, meistgespielte zuerst. */
const props = defineProps({
  // optionStats(data, 'map')
  stats: { type: Object, required: true },
})

const rows = computed(() => sortBy(props.stats.rows.map(r => ({ ...r, total: r.picks + r.decider, note: notPickedNote(r) })), 'played'))
// Gemeinsamer Maßstab für beide Balken, damit sie vergleichbar bleiben.
const max = computed(() => Math.max(1, ...rows.value.flatMap(r => [r.notPicked, r.total])))
const share = n => `${(n / max.value) * 100}%`
</script>

<style scoped>
.dm-grid {
  display: grid;
  grid-template-columns: 380px 1fr 170px 1fr 56px;
  column-gap: 24px;
  align-items: center;
}

.dm-head { margin-top: 20px; font-size: 24px; color: var(--rv-dim); }
.dm-rows { grid-auto-rows: 64px; margin-top: 8px; }

.dm-right { position: relative; text-align: right; }
/* Neben der Zahl statt in der Spalte, damit die Zahlen bündig bleiben. */
.dm-star { position: absolute; left: 100%; padding: 0 8px; color: var(--rv-dim); }
.dm-count { font-size: 30px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dm-dim { color: var(--rv-dim); }

.dm-track { display: flex; height: 30px; }
.dm-played { background: var(--rv-accent); }
/* Innen gerahmt, damit der Rahmen die Balkenlänge nicht verändert. */
.dm-unplayed { box-shadow: inset 0 0 0 2px rgba(var(--rv-accent-rgb), 0.6); }
.dm-ban { background: rgba(var(--rv-wrong-rgb), 0.75); }

.dm-map { display: flex; gap: 16px; align-items: center; min-width: 0; }
.dm-img { flex: none; width: 56px; height: 56px; object-fit: contain; }
.dm-name {
  overflow: hidden;
  font-family: 'Marcellus SC', serif;
  font-size: 30px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.dm-legend { display: flex; gap: 36px; margin: auto 0 0; font-size: 22px; color: var(--rv-dim); }

.dm-key {
  display: inline-block;
  width: 22px;
  height: 22px;
  margin-right: 10px;
  vertical-align: -3px;
}
</style>
