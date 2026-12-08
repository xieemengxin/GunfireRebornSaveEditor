<script setup>
import { computed, ref, watch } from 'vue'

/*
 * 游戏数据选择器。武器、天赋、秘券、铭刻、怪物……都用它。
 * 一屏之内要能搜到、筛到、看清 ID，所以 ID 列固定用等宽金色。
 */
const props = defineProps({
  items: { type: Array, required: true },
  /** [{ key, label, width?, mono?, tone? }] */
  columns: { type: Array, required: true },
  /** 参与搜索的字段 */
  searchKeys: { type: Array, default: () => ['name', 'idText', 'desc'] },
  /** [{ key, label, options: [{value,label}] }] */
  filters: { type: Array, default: () => [] },
  multiple: { type: Boolean, default: false },
  modelValue: { type: [Array, Number, String, null], default: null },
  pageSize: { type: Number, default: 12 },
  emptyText: { type: String, default: '没有匹配的条目' },
  placeholder: { type: String, default: '搜索名称、ID 或描述' },
})
const emit = defineEmits(['update:modelValue', 'pick'])

const q = ref('')
const page = ref(1)
// 每个筛选器都要有初值，否则 select 没有选中项，浏览器会渲染成一片空白
const active = ref(Object.fromEntries(props.filters.map((f) => [f.key, ''])))

watch(
  () => props.filters,
  (fs) => {
    for (const f of fs) if (active.value[f.key] === undefined) active.value[f.key] = ''
  },
  { immediate: true, deep: true },
)

const filtered = computed(() => {
  let list = props.items
  for (const f of props.filters) {
    const v = active.value[f.key]
    if (v !== undefined && v !== '' && v !== null) {
      list = list.filter((it) => String(it[f.key]) === String(v))
    }
  }
  const term = q.value.trim().toLowerCase()
  if (term) {
    list = list.filter((it) =>
      props.searchKeys.some((k) => String(it[k] ?? '').toLowerCase().includes(term)),
    )
  }
  return list
})

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / props.pageSize)))
const paged = computed(() => {
  const start = (page.value - 1) * props.pageSize
  return filtered.value.slice(start, start + props.pageSize)
})

watch([q, active], () => (page.value = 1), { deep: true })
watch(pageCount, (n) => {
  if (page.value > n) page.value = n
})

const selectedSet = computed(() => {
  if (props.multiple) return new Set((props.modelValue ?? []).map((x) => String(x)))
  return new Set(props.modelValue === null || props.modelValue === undefined ? [] : [String(props.modelValue)])
})

function isSelected(row) {
  return selectedSet.value.has(String(row.id))
}

function toggle(row) {
  if (props.multiple) {
    const cur = [...(props.modelValue ?? [])]
    const i = cur.findIndex((x) => String(x) === String(row.id))
    if (i >= 0) cur.splice(i, 1)
    else cur.push(row.id)
    emit('update:modelValue', cur)
  } else {
    emit('update:modelValue', isSelected(row) ? null : row.id)
  }
  emit('pick', row)
}

function clearAll() {
  emit('update:modelValue', props.multiple ? [] : null)
}
</script>

<template>
  <div class="dt">
    <div class="dt-bar">
      <input v-model="q" class="control dt-search" type="search" :placeholder="placeholder" />
      <select
        v-for="f in filters"
        :key="f.key"
        v-model="active[f.key]"
        class="control dt-filter"
        :aria-label="f.label"
      >
        <option value="">{{ f.label }}·全部</option>
        <option v-for="o in f.options" :key="o.value" :value="o.value">{{ o.label }}</option>
      </select>
      <span class="dt-count mono">{{ filtered.length }} / {{ items.length }}</span>
      <button
        v-if="multiple && (modelValue ?? []).length"
        class="btn btn-ghost btn-sm"
        type="button"
        @click="clearAll"
      >
        清空所选 ({{ (modelValue ?? []).length }})
      </button>
    </div>

    <div class="dt-wrap">
      <table class="dt-table">
        <thead>
          <tr>
            <th v-for="c in columns" :key="c.key" :style="c.width ? { width: c.width } : null">
              {{ c.label }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in paged"
            :key="row.id"
            :class="{ sel: isSelected(row) }"
            tabindex="0"
            @click="toggle(row)"
            @keydown.enter.prevent="toggle(row)"
            @keydown.space.prevent="toggle(row)"
          >
            <td
              v-for="c in columns"
              :key="c.key"
              :class="[c.mono ? 'mono' : '', c.tone ? `tone-${c.tone}` : '']"
            >
              <slot :name="`cell-${c.key}`" :row="row">{{ row[c.key] }}</slot>
            </td>
          </tr>
          <tr v-if="!paged.length">
            <td :colspan="columns.length" class="dt-empty">{{ emptyText }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="pageCount > 1" class="dt-page">
      <button class="btn btn-ghost btn-sm" type="button" :disabled="page === 1" @click="page = 1">
        ⟪
      </button>
      <button class="btn btn-ghost btn-sm" type="button" :disabled="page === 1" @click="page--">
        上一页
      </button>
      <span class="mono dt-pageno">{{ page }} / {{ pageCount }}</span>
      <button
        class="btn btn-ghost btn-sm"
        type="button"
        :disabled="page === pageCount"
        @click="page++"
      >
        下一页
      </button>
      <button
        class="btn btn-ghost btn-sm"
        type="button"
        :disabled="page === pageCount"
        @click="page = pageCount"
      >
        ⟫
      </button>
    </div>
  </div>
</template>

<style scoped>
.dt-bar {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.dt-search {
  flex: 1 1 200px;
  min-width: 150px;
}
.dt-filter {
  width: auto;
  min-width: 110px;
  flex: 0 0 auto;
}
.dt-count {
  font-size: 11px;
  color: var(--ink-500);
  margin-left: auto;
}
.dt-wrap {
  border: 1px solid var(--lacquer-550);
  border-radius: var(--r-sm);
  overflow: hidden;
  background: var(--lacquer-900);
}
.dt-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
thead th {
  text-align: left;
  padding: 7px 10px;
  background: var(--lacquer-700);
  border-bottom: 1px solid var(--lacquer-550);
  font-size: 10.5px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ink-400);
  font-weight: 500;
  font-family: var(--font-mono);
}
tbody tr {
  cursor: pointer;
  border-bottom: 1px solid var(--lacquer-800);
}
tbody tr:last-child {
  border-bottom: none;
}
tbody tr:hover {
  background: var(--lacquer-800);
}
tbody tr.sel {
  background: var(--cinnabar-wash);
}
tbody tr.sel td:first-child {
  box-shadow: inset 2px 0 0 var(--cinnabar);
}
tbody td {
  padding: 6px 10px;
  vertical-align: top;
  color: var(--rice-200);
}
.tone-gold {
  color: var(--gold);
}
.tone-dim {
  color: var(--ink-400);
}
.dt-empty {
  text-align: center;
  padding: 26px;
  color: var(--ink-500);
}
.dt-page {
  display: flex;
  align-items: center;
  gap: 4px;
  justify-content: center;
  margin-top: 8px;
}
.dt-pageno {
  font-size: 11.5px;
  color: var(--rice-300);
  padding: 0 8px;
}
</style>
