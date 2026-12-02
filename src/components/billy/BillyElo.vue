<!-- Billys Elo vor der Partie. Die Art der Wertung (1v1 oder Team) steht immer dabei, weil beide Ladders getrennt zählen. -->
<template>
  <span v-if="elo" class="billy-elo" :class="[`size-${size}`]" :title="`Elo vor der Partie, Ladder ${elo.ladder}`">
    <span v-if="!hideKind" class="kind" :class="{ team: elo.team }">{{ elo.kind }}</span>
    <span class="rating">{{ elo.rating }}</span>
  </span>
  <span v-else class="text-caption text-medium-emphasis">ungewertet</span>
</template>

<script setup>
import { computed } from 'vue'
import { billyElo } from './matchView'

const props = defineProps({
  match: { type: Object, required: true },
  size: { type: String, default: 'md' },
  // Im 1v1-Duell steht die Ladder schon in der Kopfzeile
  hideKind: Boolean
})

const elo = computed(() => billyElo(props.match))
</script>

<style scoped>
.billy-elo {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.kind {
  align-self: center;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid currentColor;
  opacity: 0.85;
}
.kind.team {
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-color: transparent;
}
.rating { font-weight: 600; }
.size-md .rating { font-size: 1rem; }
.size-lg .rating { font-size: 1.375rem; line-height: 1.1; }
.size-lg .kind { font-size: 0.75rem; }
</style>
