<script setup>
import { computed, ref } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import Callout from '@/ui/components/Callout.vue'
import { archive, revision, touch } from './store'
import { catalog } from '@/ui/state'
import { PyDict } from '@/core/marshal/types'
import { planSetHeroGrade } from '@/core/save/ops'
import PlanDialog from './PlanDialog.vue'

const bulkGrade = ref(5)
const plan = ref(null)

const rows = computed(() => {
  revision.value
  const item = archive.value?.root?.getPath(['英雄', 'Hero', 'Item'])
  if (!(item instanceof PyDict)) return []
  return item.keys().map((k) => {
    const d = item.get(k)
    const name = (catalog.value?.heroes ?? []).find((h) => h.id === Number(k))?.name ?? '未知英雄'
    return {
      id: Number(k),
      idText: String(k),
      name,
      hg: d instanceof PyDict ? Number(d.get('HG') ?? 0) : 0,
      desc: '',
    }
  })
})

const current = computed(() => {
  revision.value
  const h = archive.value?.root?.getPath(['英雄', 'Hero', 'Hero'])
  return h === undefined ? null : Number(h)
})

function setGrade(row, v) {
  const item = archive.value?.root?.getPath(['英雄', 'Hero', 'Item'])
  if (!(item instanceof PyDict)) return
  const d = item.get(row.id)
  if (d instanceof PyDict) {
    d.set('HG', Math.max(0, Math.trunc(Number(v) || 0)))
    touch()
  }
}

function openBulk() {
  plan.value = planSetHeroGrade(archive.value.root, rows.value.map((r) => r.id), bulkGrade.value)
}
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>英雄</h3>
      <span class="sec-api mono">英雄.Hero.Item</span>
    </div>

    <Callout tone="info">
      <code>HG</code> 是英雄等级（Hero Grade），决定该英雄的基础面板和可用天赋槽。
      只有存档里已经出现过的英雄才能改——没解锁的英雄凭空造一条记录容易让游戏读崩。
      当前出战英雄：<code class="mono">{{ current ?? '未知' }}</code>。
    </Callout>

    <div class="bulk">
      <span class="hint">批量设为</span>
      <input v-model.number="bulkGrade" class="control bulk-n" type="number" min="0" max="99" />
      <button class="btn btn-sm" type="button" @click="openBulk">应用到全部 {{ rows.length }} 个英雄</button>
    </div>

    <DataTable
      :items="rows"
      :model-value="null"
      :page-size="20"
      :columns="[
        { key: 'idText', label: '英雄 ID', width: '90px', mono: true, tone: 'gold' },
        { key: 'name', label: '名称', width: '170px' },
        { key: 'hg', label: 'HG 等级', width: '150px' },
      ]"
      :search-keys="['name', 'idText']"
      empty-text="存档里还没有任何英雄记录"
    >
      <template #cell-hg="{ row }">
        <input
          class="control grade"
          type="number"
          min="0"
          max="99"
          :value="row.hg"
          @click.stop
          @input="setGrade(row, $event.target.value)"
        />
      </template>
    </DataTable>

    <PlanDialog v-if="plan" :plan="plan" @close="plan = null" />
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.bulk {
  display: flex;
  align-items: center;
  gap: 8px;
}
.bulk-n {
  width: 76px;
}
.grade {
  width: 100px;
}
</style>
