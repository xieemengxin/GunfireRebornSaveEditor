<script setup>
/*
 * 带说明的字段行。
 *
 * 这个工具最常被吐槽的是"不知道这个字段是干嘛的、改了会怎样"，
 * 所以说明和影响面是结构的一部分，不是可选的 tooltip。
 */
defineProps({
  label: { type: String, required: true },
  rawKey: { type: [String, Number], default: '' },
  type: { type: String, default: '' },
  desc: { type: String, default: '' },
  impact: { type: String, default: '' },
  danger: { type: String, default: '' },
})
</script>

<template>
  <div class="field" :class="{ 'is-danger': !!danger }">
    <div class="field-head">
      <span class="field-label">{{ label }}</span>
      <span v-if="rawKey !== ''" class="field-key mono">{{ rawKey }}</span>
      <span v-if="type" class="tag tag-muted">{{ type }}</span>
      <div class="field-control"><slot /></div>
    </div>
    <p v-if="desc" class="field-desc">{{ desc }}</p>
    <p v-if="impact" class="field-impact">影响 · {{ impact }}</p>
    <p v-if="danger" class="field-danger">注意 · {{ danger }}</p>
  </div>
</template>

<style scoped>
.field {
  padding: 9px 0;
  border-bottom: 1px solid var(--lacquer-700);
}
.field:last-child {
  border-bottom: none;
}
.field-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.field-label {
  color: var(--rice-100);
  font-weight: 500;
  flex-shrink: 0;
}
.field-key {
  font-size: 11px;
  color: var(--gold-dim);
  flex-shrink: 0;
}
.field-control {
  margin-left: auto;
  width: min(240px, 46%);
  flex-shrink: 0;
}
.field-desc {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: var(--ink-400);
  line-height: 1.55;
  max-width: 62ch;
}
.field-impact {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--celadon-dim);
  line-height: 1.5;
}
.field-danger {
  margin: 3px 0 0;
  font-size: 11px;
  color: var(--cinnabar-bright);
  line-height: 1.5;
}
.is-danger .field-label {
  color: var(--cinnabar-bright);
}
</style>
