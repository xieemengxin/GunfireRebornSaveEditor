<script setup>
/** 已选条目 + 每条自己的参数。武器铭刻之外的多选面板都用它。 */
defineProps({
  items: { type: Array, required: true },
  emptyText: { type: String, default: '还没有选择任何条目' },
})
defineEmits(['remove'])
</script>

<template>
  <div class="sel">
    <p v-if="!items.length" class="sel-empty">{{ emptyText }}</p>
    <div v-for="it in items" :key="it.id" class="sel-row">
      <span class="sel-id mono">{{ it.id }}</span>
      <span class="sel-name">{{ it.name }}</span>
      <div class="sel-params"><slot :item="it" /></div>
      <button class="btn btn-ghost btn-sm sel-x" type="button" @click="$emit('remove', it)">
        移除
      </button>
    </div>
  </div>
</template>

<style scoped>
.sel {
  display: flex;
  flex-direction: column;
}
.sel-empty {
  margin: 0;
  padding: 16px;
  text-align: center;
  color: var(--ink-500);
  font-size: 12px;
}
.sel-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid var(--lacquer-700);
}
.sel-row:last-child {
  border-bottom: none;
}
.sel-id {
  color: var(--gold);
  font-size: 11.5px;
  width: 62px;
  flex-shrink: 0;
}
.sel-name {
  color: var(--rice-100);
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sel-params {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-shrink: 0;
}
.sel-params :deep(.control) {
  width: 84px;
}
.sel-params :deep(label) {
  font-size: 11px;
  color: var(--ink-400);
  display: flex;
  align-items: center;
  gap: 4px;
}
.sel-x {
  flex-shrink: 0;
  color: var(--ink-400);
}
.sel-x:hover {
  color: var(--cinnabar-bright);
}
</style>
