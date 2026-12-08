<script setup>
import { computed } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import FieldRow from '@/ui/components/FieldRow.vue'
import Callout from '@/ui/components/Callout.vue'
import ValueEditor from './ValueEditor.vue'
import { archive, revision } from './store'
import { catalog } from '@/ui/state'
import { PyDict } from '@/core/marshal/types'

const petRoot = computed(() => {
  revision.value
  const v = archive.value?.root?.getPath(['其他3', 'Pet'])
  return v instanceof PyDict ? v : null
})

const rows = computed(() => {
  revision.value
  const pets = petRoot.value?.get('Pet')
  if (!(pets instanceof PyDict)) return []
  return pets.keys().map((slot) => {
    const d = pets.get(slot)
    const sid = d instanceof PyDict ? Number(d.get('SID') ?? 0) : 0
    const info = (catalog.value?.pets ?? []).find((p) => p.id === sid)
    const ability = d instanceof PyDict ? d.get('Ability') : []
    const offset = d instanceof PyDict ? d.get('Offset') : null
    return {
      id: Number(slot),
      idText: String(slot),
      sid,
      name: info?.name ?? `未知宠物 ${sid}`,
      quality: info?.quality ?? '',
      abilities: Array.isArray(ability) ? ability.join(', ') : '',
      offset:
        offset instanceof PyDict
          ? offset.entries().map(([k, v]) => `${k}=${v}`).join(' ')
          : '',
    }
  })
})
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>宠物</h3>
      <span class="sec-api mono">其他3.Pet</span>
    </div>

    <Callout tone="info">
      <code class="mono">Pet</code> 的键是背包槽位，<code class="mono">SID</code> 才是宠物本体。
      <code class="mono">Offset</code> 是各条属性的成长偏移（1–10），<code class="mono">Ability</code>
      是它带的技能 ID 列表。要改技能组合请用「原始数据树」，那里能看到完整结构。
    </Callout>

    <section v-if="petRoot" class="panel panel-pad">
      <FieldRow
        label="当前出战宠物"
        raw-key="CurPet"
        type="int"
        desc="指向 Pet 里的槽位号，不是宠物 SID。"
      >
        <ValueEditor :parent="petRoot" field-key="CurPet" :editor="{ kind: 'int', min: 0 }" />
      </FieldRow>
      <FieldRow
        label="宠物系统开关"
        raw-key="FuncOpen"
        type="int"
        desc="0 关闭，1 开启。关掉游戏里就看不到宠物入口。"
      >
        <ValueEditor :parent="petRoot" field-key="FuncOpen" :editor="{ kind: 'int', min: 0, max: 1 }" />
      </FieldRow>
    </section>

    <DataTable
      :items="rows"
      :model-value="null"
      :page-size="14"
      :columns="[
        { key: 'idText', label: '槽位', width: '58px', mono: true, tone: 'gold' },
        { key: 'sid', label: 'SID', width: '70px', mono: true, tone: 'gold' },
        { key: 'name', label: '名称', width: '160px' },
        { key: 'offset', label: '成长偏移', width: '210px', mono: true, tone: 'dim' },
        { key: 'abilities', label: '技能 ID', mono: true, tone: 'dim' },
      ]"
      :search-keys="['name', 'idText', 'sid']"
      empty-text="存档里没有宠物"
    />
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
code {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gold-bright);
}
</style>
