<script setup>
defineProps({
  tone: { type: String, default: 'info' }, // info | warn | danger | ok
  title: { type: String, default: '' },
})
</script>

<template>
  <div class="callout" :class="`ct-${tone}`">
    <div v-if="title" class="ct-title">{{ title }}</div>
    <div class="ct-body"><slot /></div>
  </div>
</template>

<style scoped>
.callout {
  border-left: 2px solid var(--lacquer-500);
  background: var(--lacquer-700);
  border-radius: 0 var(--r-sm) var(--r-sm) 0;
  padding: 9px 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--rice-300);
}
.ct-title {
  font-weight: 600;
  color: var(--rice-100);
  margin-bottom: 3px;
  font-size: 12.5px;
}
.ct-info {
  border-left-color: var(--gold-dim);
}
.ct-ok {
  border-left-color: var(--celadon);
  background: var(--celadon-wash);
}
.ct-warn {
  border-left-color: var(--amber);
  background: var(--amber-wash);
}
.ct-danger {
  border-left-color: var(--cinnabar);
  background: var(--cinnabar-wash);
}
.ct-body :deep(code) {
  font-size: 11.5px;
  background: var(--lacquer-900);
  padding: 1px 4px;
  border-radius: 2px;
  color: var(--gold-bright);
}
</style>
