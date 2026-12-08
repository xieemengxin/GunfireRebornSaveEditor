<script setup>
import { computed } from 'vue'
import FieldRow from '@/ui/components/FieldRow.vue'
import Callout from '@/ui/components/Callout.vue'
import ValueEditor from './ValueEditor.vue'
import { SECTIONS } from '@/core/save/schema'
import { archive, revision } from './store'
import { PyDict, pyTypeName } from '@/core/marshal/types'

const sections = computed(() => {
  revision.value
  const root = archive.value?.root
  if (!root) return []
  return SECTIONS.map((s) => {
    const node = root.getPath([...s.path])
    return { ...s, node: node instanceof PyDict ? node : null }
  })
})

function typeOf(node, key) {
  const v = node?.get(key)
  return v === undefined ? '' : pyTypeName(v)
}
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>账号总览</h3>
      <span class="sec-api mono">活动 · 基础</span>
    </div>

    <Callout tone="danger" title="账号 ID 不能改">
      <code>基础.AllDlcInfo.Player</code> 同时是内层三个加密字段的 DES 密钥来源。
      改它等于把武器仓库和赛季数据锁死，游戏读不出来。所以这里没有给它编辑入口。
    </Callout>

    <section v-for="s in sections" :key="s.id" class="panel panel-pad">
      <div class="sec-head">
        <h3>{{ s.title }}</h3>
        <span class="sec-api mono">{{ s.path.join('.') }}</span>
      </div>
      <p class="hint block">{{ s.desc }}</p>

      <template v-if="s.node">
        <FieldRow
          v-for="f in s.fields"
          :key="String(f.key)"
          :label="f.label"
          :raw-key="f.key"
          :type="typeOf(s.node, f.key)"
          :desc="f.desc"
          :impact="f.impact"
          :danger="f.danger"
        >
          <ValueEditor :parent="s.node" :field-key="f.key" :editor="f.editor" />
        </FieldRow>
      </template>
      <p v-else class="hint">存档里没有 {{ s.path.join('.') }} 这个分区。</p>
    </section>
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.block {
  margin: -6px 0 8px;
}
</style>
