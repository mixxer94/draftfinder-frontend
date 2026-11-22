<template>
  <section class="rv-panel">
    <h1 class="rv-title">{{ type === 'map' ? 'Maps' : 'Civs' }} je Spieler</h1>
    <p v-if="pageCount > 1" class="rv-meta">Seite {{ page + 1 }} von {{ pageCount }}</p>

    <div class="dp-rows">
      <div class="dp-head" />
      <div class="dp-head">Gebannt</div>
      <div class="dp-head">Gepickt</div>
      <template v-for="p in players" :key="p.pseudonym">
        <div class="dp-who">
          <div class="dp-name">{{ truth.get(p.pseudonym) || p.pseudonym }}</div>
          <div class="dp-sub">{{ truth.get(p.pseudonym) ? `${p.pseudonym} · ` : '' }}{{ setsText(p.sets) }}</div>
        </div>
        <div v-for="action in ['ban', 'pick']" :key="action" class="dp-icons">
          <!-- Maps als Namen: Ihre Vorschaubilder sind auf dieser Größe kaum zu unterscheiden. -->
          <template v-if="type === 'map'">
            <span v-for="o in p.map[action]" :key="o.id" class="dp-chip">
              {{ options[o.id].name }}<b v-if="o.count > 1">{{ o.count }}×</b>
            </span>
          </template>
          <template v-else>
            <DraftIcon v-for="o in p.civ[action].slice(0, MAX_CIVS)" :key="o.id" :option="options[o.id]" :count="o.count" />
            <span v-if="p.civ[action].length > MAX_CIVS" class="dp-none">+{{ p.civ[action].length - MAX_CIVS }}</span>
          </template>
        </div>
      </template>
    </div>
  </section>
</template>

<script setup>
import { h } from 'vue'

/** Eine Seite Spieler mit ihren gebannten und gepickten Maps oder Civs, häufigste zuerst. */
defineProps({
  // Eine Seite aus playerDrafts()
  players: { type: Array, required: true },
  type: { type: String, required: true, validator: v => ['map', 'civ'].includes(v) },
  // `options.map` oder `options.civ` aus gliddencup-drafts.json
  options: { type: Object, required: true },
  // Pseudonym → Klarname
  truth: { type: Map, required: true },
  page: { type: Number, default: 0 },
  pageCount: { type: Number, default: 1 },
})

// Mehr Embleme passen nicht in eine Zeile; wer weit kommt, bannt bis zu 24 Civs.
const MAX_CIVS = 8

const setsText = n => `${n} ${n === 1 ? 'Set' : 'Sets'}`

/** Emblem einer Civ mit Zähler ab 2. */
const DraftIcon = ({ option, count }) => h('span', { class: 'dp-icon', title: option.name }, [
  h('img', { src: option.image, alt: option.name }),
  count > 1 ? h('b', `${count}×`) : null,
])
DraftIcon.props = ['option', 'count']
</script>

<style scoped>
.dp-rows {
  display: grid;
  grid-template-columns: 260px 1fr 1fr;
  gap: 12px 40px;
  align-items: center;
  margin-top: 8px;
}

.dp-head { font-size: 24px; color: var(--rv-dim); }

.dp-name {
  overflow: hidden;
  font-family: 'Marcellus SC', serif;
  font-size: 30px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.dp-sub { font-size: 20px; color: var(--rv-dim); }

.dp-icons { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 64px; }
.dp-none { font-size: 22px; color: var(--rv-faint); }

.dp-icons :deep(.dp-icon) {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  margin-right: 2px;
}

.dp-icons :deep(.dp-icon img) { width: 100%; height: 100%; object-fit: contain; }

.dp-chip {
  padding: 2px 10px;
  font-size: 21px;
  white-space: nowrap;
  border: 1px solid rgba(var(--rv-ink-rgb), 0.3);
  border-radius: 4px;
}

.dp-chip b { margin-left: 6px; color: var(--rv-accent); }

/* Zähler unten rechts, mit Panel-Farbe hinterlegt, damit er auf jedem Bild lesbar bleibt. */
.dp-icons :deep(.dp-icon b) {
  position: absolute;
  right: -6px;
  bottom: -6px;
  padding: 0 6px;
  font-size: 20px;
  line-height: 1.3;
  color: var(--rv-accent);
  background: var(--rv-panel-solid);
  border-radius: 4px;
}
</style>
