<script setup>
import { computed, ref } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import FieldRow from '@/ui/components/FieldRow.vue'
import Callout from '@/ui/components/Callout.vue'
import { catalog, heroId, rules } from '@/ui/state'
import { emitBenediction } from '@/core/codegen/emitters'
import { useLiveScript } from './useLiveScript'

const emit = defineEmits(['script'])
const picked = ref([])
const grade = ref(1)

const heroes = computed(() => catalog.value?.heroes ?? [])
const maxLv = computed(() => rules.value?.maxLevel?.benediction ?? {})

const items = computed(() =>
  (catalog.value?.benedictions ?? []).map((b) => ({
    ...b,
    maxLevel: maxLv.value[b.idText] ?? 1,
    // UseHero 存的是 Career（101…），拿英雄 ID（201…）去找永远找不到
    heroName:
      b.useHero === '0' || !b.useHero
        ? '通用'
        : (heroes.value.find((h) => String(h.career) === String(b.useHero))?.name ??
          `职业${b.useHero}`),
  })),
)
const heroOptions = computed(() => {
  const seen = new Map()
  for (const b of items.value) if (!seen.has(b.useHero)) seen.set(b.useHero, b.heroName)
  return [...seen].map(([value, label]) => ({ value, label }))
})
const chosen = computed(() =>
  picked.value.map((id) => items.value.find((b) => b.id === id)).filter(Boolean),
)

useLiveScript(emit, () =>
  emitBenediction({
    heroId: heroId.value,
    items: chosen.value.map((b) => ({
      id: b.id,
      name: b.name,
      level: grade.value,
      maxLevel: b.maxLevel,
    })),
  }),
)
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>灵佑</h3>
      <span class="sec-api mono">Utils.addBenedictions</span>
    </div>
    <Callout tone="danger" title="等级只能填 1">
      反编译里 123 个灵佑的 <code>m_MaxLevel</code> 全都是 1。老脚本那句
      <code>benGrade = 99</code> 是以讹传讹：首次添加会打一条 err 日志再夹回 1，
      而如果这个灵佑已经在身上，<code>SetLevel(99)</code> 越界会直接 return，等级根本不动。
    </Callout>
    <Callout tone="info">
      灵佑分通用和英雄专属两类，按 <code>UseHero</code> 归类——它存的是英雄的
      <code>Career</code>（101…），不是英雄 ID（201…）。
    </Callout>

    <section class="panel panel-pad">
      <FieldRow
        label="灵佑等级"
        raw-key="iLevel"
        type="int"
        desc="传给 AddBenediction 的等级。"
        impact="所有灵佑的 m_MaxLevel 都是 1，填别的只会被夹回来。"
      >
        <input v-model.number="grade" class="control" type="number" min="1" max="1" />
      </FieldRow>
    </section>

    <DataTable
      v-model="picked"
      multiple
      :items="items"
      :columns="[
        { key: 'idText', label: 'SID', width: '78px', mono: true, tone: 'gold' },
        { key: 'name', label: '名称', width: '150px' },
        { key: 'heroName', label: '适用', width: '92px', tone: 'dim' },
        { key: 'desc', label: '效果' },
      ]"
      :search-keys="['name', 'idText', 'desc', 'heroName']"
      :filters="[{ key: 'useHero', label: '适用', options: heroOptions }]"
    />
    <p class="hint">已选 {{ chosen.length }} 个。</p>
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
</style>
