<script setup>
import { computed } from 'vue'
import { PyDict } from '@/core/marshal/types'
import { describe } from '@/core/save/diff'
import { heroOptions } from '@/ui/state'
import { touch } from './store'

const props = defineProps({
  parent: { type: Object, required: true }, // PyDict
  fieldKey: { type: [String, Number], required: true },
  editor: { type: Object, required: true },
})

const raw = computed(() => props.parent?.get(props.fieldKey))
const exists = computed(() => props.parent instanceof PyDict && props.parent.has(props.fieldKey))

function write(v) {
  props.parent.set(props.fieldKey, v)
  touch()
}

const numValue = computed({
  get: () => (typeof raw.value === 'bigint' ? Number(raw.value) : (raw.value ?? 0)),
  set: (v) => {
    const n = Number(v)
    if (Number.isFinite(n)) write(Math.trunc(n))
  },
})

const textValue = computed({
  get: () => (raw.value === null || raw.value === undefined ? '' : String(raw.value)),
  set: (v) => write(String(v)),
})

/** Unix 秒 <-> datetime-local */
const dateValue = computed({
  get: () => {
    const n = Number(raw.value)
    if (!Number.isFinite(n) || n <= 0) return ''
    const d = new Date(n * 1000)
    const p = (x) => String(x).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
  },
  set: (v) => {
    const t = new Date(v).getTime()
    if (Number.isFinite(t)) write(Math.floor(t / 1000))
  },
})

/** 只读展示：容器要给出"dict(12)"这种摘要，不能是 [object Object] */
const readonlyText = computed(() => {
  if (raw.value === undefined) return '—'
  return describe(raw.value)
})

const durationText = computed(() => {
  const n = Number(raw.value)
  if (!Number.isFinite(n)) return ''
  const h = Math.floor(n / 3600)
  const m = Math.floor((n % 3600) / 60)
  return `${h} 小时 ${m} 分`
})
</script>

<template>
  <span v-if="!exists" class="missing">存档里没有这个键</span>

  <input
    v-else-if="editor.kind === 'int'"
    v-model.number="numValue"
    class="control"
    type="number"
    :min="editor.min"
    :max="editor.max"
    :step="editor.step ?? 1"
  />

  <input v-else-if="editor.kind === 'text'" v-model="textValue" class="control" :maxlength="editor.maxLength" />

  <input v-else-if="editor.kind === 'timestamp'" v-model="dateValue" class="control" type="datetime-local" />

  <div v-else-if="editor.kind === 'duration'" class="dur">
    <input v-model.number="numValue" class="control" type="number" min="0" />
    <span class="dur-h mono">{{ durationText }}</span>
  </div>

  <select v-else-if="editor.kind === 'select'" v-model.number="numValue" class="control">
    <option v-for="o in (editor.source === 'hero' ? heroOptions : (editor.options ?? []))" :key="o.value" :value="o.value">
      {{ o.label }}
    </option>
  </select>

  <span v-else class="ro mono">{{ readonlyText }}</span>
</template>

<style scoped>
.missing {
  font-size: 11px;
  color: var(--ink-500);
  font-style: italic;
}
.ro {
  font-size: 11.5px;
  color: var(--celadon);
  word-break: break-all;
}
.dur {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dur .control {
  flex: 1;
}
.dur-h {
  font-size: 10.5px;
  color: var(--ink-400);
  white-space: nowrap;
}
</style>
