<script setup>
import { computed, ref, watch } from 'vue'
import { PyBytes, PyDict, PyFloat, PySet, PyTuple, pyTypeName } from '@/core/marshal/types'
import { describe } from '@/core/save/diff'
import { revision, touch } from './store'

const props = defineProps({
  nodeKey: { type: [String, Number, Object, Boolean, null], default: null },
  value: { type: null, required: true },
  parent: { type: Object, default: null },
  path: { type: String, default: '' },
  depth: { type: Number, default: 0 },
  autoOpen: { type: Set, default: null },
})

const open = ref(props.depth === 0 || (props.autoOpen?.has(props.path) ?? false))

// 搜索命中后 autoOpen 会换一个新 Set，已经建好的节点得跟着展开
watch(
  () => props.autoOpen,
  (set) => {
    if (set?.has(props.path)) open.value = true
  },
)
const editing = ref(false)
const draft = ref('')

const type = computed(() => {
  revision.value
  return pyTypeName(props.value)
})
const container = computed(() => ['dict', 'list', 'tuple', 'set', 'frozenset'].includes(type.value))
const summary = computed(() => {
  revision.value
  return describe(props.value)
})

const keyText = computed(() => {
  const k = props.nodeKey
  if (k === null) return '(root)'
  if (k instanceof PyTuple) return `(${k.items.join(', ')})`
  return String(k)
})

const children = computed(() => {
  revision.value
  const v = props.value
  if (v instanceof PyDict) {
    return v.entries().map(([k, val]) => ({
      k,
      val,
      parent: v,
      path: `${props.path}.${k instanceof PyTuple ? `(${k.items.join(', ')})` : k}`,
    }))
  }
  if (Array.isArray(v)) return v.map((val, i) => ({ k: i, val, parent: null, path: `${props.path}[${i}]` }))
  if (v instanceof PyTuple)
    return v.items.map((val, i) => ({ k: i, val, parent: null, path: `${props.path}[${i}]` }))
  if (v instanceof PySet)
    return v.items.map((val, i) => ({ k: i, val, parent: null, path: `${props.path}{${i}}` }))
  return []
})

const editable = computed(
  () =>
    props.parent instanceof PyDict &&
    ['int', 'float', 'str', 'bool', 'None'].includes(type.value),
)

function startEdit() {
  if (!editable.value) return
  const v = props.value
  draft.value = v === null ? '' : v instanceof PyFloat ? String(v.value) : String(v)
  editing.value = true
}

function commit() {
  if (!(props.parent instanceof PyDict)) return
  const raw = draft.value
  let next
  switch (type.value) {
    case 'int': {
      const n = Number(raw)
      if (!Number.isFinite(n)) return cancel()
      next = Number.isSafeInteger(n) ? Math.trunc(n) : BigInt(raw)
      break
    }
    case 'float': {
      const n = Number(raw)
      if (!Number.isFinite(n)) return cancel()
      next = new PyFloat(n)
      break
    }
    case 'bool':
      next = raw === 'true' || raw === 'True' || raw === '1'
      break
    case 'None':
      next = raw === '' ? null : raw
      break
    default:
      next = raw
  }
  props.parent.set(props.nodeKey, next)
  touch()
  editing.value = false
}

function cancel() {
  editing.value = false
}

function del() {
  if (!(props.parent instanceof PyDict)) return
  props.parent.delete(props.nodeKey)
  touch()
}
</script>

<template>
  <li class="tn">
    <div class="tn-row" :style="{ paddingLeft: `${depth * 13}px` }">
      <button
        v-if="container && children.length"
        class="tn-caret"
        type="button"
        :aria-expanded="open"
        @click="open = !open"
      >
        {{ open ? '▾' : '▸' }}
      </button>
      <span v-else class="tn-caret tn-caret-empty">·</span>

      <span class="tn-key mono">{{ keyText }}</span>
      <span class="tag tag-muted tn-type">{{ type }}</span>

      <template v-if="editing">
        <input
          v-model="draft"
          class="control tn-input"
          @keydown.enter.prevent="commit"
          @keydown.esc.prevent="cancel"
        />
        <button class="btn btn-ghost btn-sm" type="button" @click="commit">写入</button>
        <button class="btn btn-ghost btn-sm" type="button" @click="cancel">取消</button>
      </template>
      <template v-else>
        <span class="tn-val mono" :class="{ editable }" @click="startEdit">{{ summary }}</span>
        <span v-if="container && children.length" class="tn-count mono">{{ children.length }}</span>
        <button v-if="parent" class="btn btn-ghost btn-sm tn-del" type="button" @click="del">删除</button>
      </template>
    </div>

    <ul v-if="open && children.length" class="tn-kids">
      <TreeNode
        v-for="c in children"
        :key="c.path"
        :node-key="c.k"
        :value="c.val"
        :parent="c.parent"
        :path="c.path"
        :depth="depth + 1"
        :auto-open="autoOpen"
      />
    </ul>
  </li>
</template>

<script>
export default { name: 'TreeNode' }
</script>

<style scoped>
.tn {
  list-style: none;
}
.tn-kids {
  margin: 0;
  padding: 0;
}
.tn-row {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 1px 6px;
  border-radius: 2px;
  min-height: 22px;
}
.tn-row:hover {
  background: var(--lacquer-800);
}
.tn-caret {
  border: none;
  background: transparent;
  color: var(--ink-400);
  cursor: pointer;
  width: 14px;
  padding: 0;
  font-size: 10px;
  flex-shrink: 0;
}
.tn-caret-empty {
  color: var(--lacquer-500);
  text-align: center;
  cursor: default;
}
.tn-key {
  color: var(--gold);
  font-size: 11.5px;
  flex-shrink: 0;
}
.tn-type {
  font-size: 9.5px;
  padding: 0 5px;
  flex-shrink: 0;
}
.tn-val {
  color: var(--rice-200);
  font-size: 11.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.tn-val.editable {
  cursor: text;
  border-bottom: 1px dashed var(--lacquer-500);
}
.tn-val.editable:hover {
  color: var(--cinnabar-bright);
  border-bottom-color: var(--cinnabar-dim);
}
.tn-count {
  font-size: 10px;
  color: var(--ink-500);
  margin-left: auto;
  flex-shrink: 0;
}
.tn-input {
  width: 200px;
  padding: 2px 6px;
  font-family: var(--font-mono);
  font-size: 11.5px;
}
.tn-del {
  opacity: 0;
  color: var(--ink-500);
  flex-shrink: 0;
}
.tn-row:hover .tn-del {
  opacity: 1;
}
.tn-del:hover {
  color: var(--cinnabar-bright);
}
</style>
