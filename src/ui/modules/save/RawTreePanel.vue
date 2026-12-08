<script setup>
import { computed, ref } from 'vue'
import Callout from '@/ui/components/Callout.vue'
import TreeNode from './TreeNode.vue'
import { archive, revision } from './store'
import { PyDict, PySet, PyTuple, pyTypeName } from '@/core/marshal/types'
import { describe } from '@/core/save/diff'

const q = ref('')
const results = ref([])
const autoOpen = ref(new Set())
const searched = ref(false)

const root = computed(() => {
  revision.value
  return archive.value?.root ?? null
})

/** 全树搜索：键名、值、路径都命中。上限 200 条，够定位就行。 */
function search() {
  const term = q.value.trim().toLowerCase()
  results.value = []
  autoOpen.value = new Set()
  searched.value = !!term
  if (!term || !root.value) return

  const hits = []
  const seen = new Set()
  const walk = (node, path) => {
    if (hits.length >= 200) return
    if (node !== null && typeof node === 'object') {
      if (seen.has(node)) return
      seen.add(node)
    }
    if (node instanceof PyDict) {
      for (const [k, v] of node.entries()) {
        const label = k instanceof PyTuple ? `(${k.items.join(', ')})` : String(k)
        const p = `${path}.${label}`
        const isLeaf = !(v instanceof PyDict || Array.isArray(v) || v instanceof PyTuple || v instanceof PySet)
        if (
          label.toLowerCase().includes(term) ||
          (isLeaf && describe(v).toLowerCase().includes(term))
        ) {
          hits.push({ path: p, type: pyTypeName(v), value: describe(v) })
        }
        walk(v, p)
      }
    } else if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, `${path}[${i}]`))
    } else if (node instanceof PyTuple) {
      node.items.forEach((v, i) => walk(v, `${path}[${i}]`))
    }
  }
  walk(root.value, '')
  results.value = hits

  // 命中路径的每一级都展开
  const opened = new Set()
  for (const h of hits) {
    let acc = ''
    for (const seg of h.path.split('.').slice(1)) {
      acc += `.${seg}`
      opened.add(acc)
    }
  }
  autoOpen.value = opened
}

function clear() {
  q.value = ''
  results.value = []
  autoOpen.value = new Set()
  searched.value = false
}
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>原始数据树</h3>
      <span class="sec-api mono">兜底编辑器</span>
    </div>

    <Callout tone="warn" title="没有护栏">
      这里直接操作解密后的 Python 对象树，专用于其他面板没覆盖到的字段。
      每个节点都标了真实类型（<code class="mono">int</code> /
      <code class="mono">tuple</code> / <code class="mono">bytes</code> …），
      点值就能改，改动会照常进导出前的清单。改之前先想清楚——游戏对结构是有要求的。
    </Callout>

    <div class="bar">
      <input
        v-model="q"
        class="control"
        type="search"
        placeholder="搜索键名或值，例如 WeaponStore、SG、886393608"
        @keydown.enter="search"
      />
      <button class="btn btn-sm" type="button" @click="search">搜索</button>
      <button v-if="searched" class="btn btn-ghost btn-sm" type="button" @click="clear">清除</button>
      <span v-if="searched" class="mono hits">
        {{ results.length }}{{ results.length >= 200 ? '+' : '' }} 处命中
      </span>
    </div>

    <ul v-if="searched && results.length" class="hitlist scroll-y">
      <li v-for="(r, i) in results.slice(0, 40)" :key="i">
        <span class="mono h-path">{{ r.path }}</span>
        <span class="tag tag-muted">{{ r.type }}</span>
        <span class="mono h-val">{{ r.value }}</span>
      </li>
      <li v-if="results.length > 40" class="h-more">还有 {{ results.length - 40 }} 处，已在下方树中展开。</li>
    </ul>

    <div v-if="root" class="tree scroll-y">
      <ul class="tree-root">
        <TreeNode :value="root" :node-key="null" path="" :depth="0" :auto-open="autoOpen" />
      </ul>
    </div>
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
}
.bar {
  display: flex;
  gap: 8px;
  align-items: center;
}
.bar .control {
  flex: 1;
}
.hits {
  font-size: 11px;
  color: var(--ink-400);
}
.hitlist {
  list-style: none;
  margin: 0;
  padding: 8px 10px;
  max-height: 190px;
  background: var(--lacquer-900);
  border: 1px solid var(--lacquer-600);
  border-radius: var(--r-sm);
}
.hitlist li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 0;
  font-size: 11px;
}
.h-path {
  color: var(--gold);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}
.h-val {
  color: var(--rice-300);
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.h-more {
  color: var(--ink-500);
  padding-top: 4px;
}
.tree {
  background: var(--lacquer-900);
  border: 1px solid var(--lacquer-600);
  border-radius: var(--r-sm);
  padding: 8px 4px;
  max-height: 62vh;
}
.tree-root {
  margin: 0;
  padding: 0;
}
code {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gold-bright);
}
</style>
