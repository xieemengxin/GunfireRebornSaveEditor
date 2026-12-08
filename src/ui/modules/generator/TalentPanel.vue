<script setup>
import { computed, reactive, ref } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import SelectedList from '@/ui/components/SelectedList.vue'
import Callout from '@/ui/components/Callout.vue'
import { catalog, heroId, rules } from '@/ui/state'
import { emitTalent } from '@/core/codegen/emitters'
import { useLiveScript } from './useLiveScript'

const emit = defineEmits(['script'])
const picked = ref([])
const levels = reactive({})

const heroes = computed(() => catalog.value?.heroes ?? [])
const maxLv = computed(() => rules.value?.maxLevel?.talent ?? {})

const talents = computed(() =>
  (catalog.value?.talents ?? []).map((t) => ({
    ...t,
    // db 的 UpLevel+1 和反编译的 m_MaxLevel 有 4 条对不上，以反编译为准
    maxLevel: maxLv.value[t.idText] ?? t.maxLevel,
    // 天赋的 Career 对应英雄的 Career（101…）；0 表示所有英雄通用
    careerName:
      t.career === '0'
        ? '通用'
        : (heroes.value.find((h) => String(h.career) === String(t.career))?.name ??
          `职业${t.career}`),
  })),
)
const careerOptions = computed(() => {
  const seen = new Map()
  for (const t of talents.value) if (!seen.has(t.career)) seen.set(t.career, t.careerName)
  return [...seen].map(([value, label]) => ({ value, label }))
})

const chosen = computed(() =>
  picked.value.map((id) => talents.value.find((t) => t.id === id)).filter(Boolean),
)

function levelOf(t) {
  return levels[t.id] ?? 1
}

useLiveScript(emit, () =>
  emitTalent({
    heroId: heroId.value,
    talents: chosen.value.map((t) => ({
      id: t.id,
      name: t.name,
      level: levelOf(t),
      maxLevel: t.maxLevel,
    })),
  }),
)
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>天赋</h3>
      <span class="sec-api mono">Utils.addTalents</span>
    </div>
    <Callout tone="info">
      接口一次只吃一个等级，所以选好之后会按等级自动分组，生成多行调用。
      等级上限取自反编译出来的 <code>m_MaxLevel</code>（471 个天赋里 347 个是 3 级、124 个是 1 级），
      不是 <code>天赋.json</code> 的 <code>UpLevel</code>——那份有 4 条对不上。
      填超了游戏会打一条 err 日志并夹回上限；要是天赋已经在身上，<code>SetLevel</code> 会直接放弃。
    </Callout>

    <DataTable
      v-model="picked"
      multiple
      :items="talents"
      :columns="[
        { key: 'idText', label: 'SID', width: '78px', mono: true, tone: 'gold' },
        { key: 'name', label: '名称', width: '150px' },
        { key: 'careerName', label: '职业', width: '92px', tone: 'dim' },
        { key: 'maxLevel', label: '上限', width: '54px', mono: true, tone: 'dim' },
        { key: 'desc', label: '效果' },
      ]"
      :search-keys="['name', 'idText', 'desc', 'careerName']"
      :filters="[{ key: 'career', label: '职业', options: careerOptions }]"
    />

    <section class="panel panel-pad">
      <p class="sub">已选天赋 · 逐条设等级</p>
      <SelectedList :items="chosen" @remove="(t) => (picked = picked.filter((x) => x !== t.id))">
        <template #default="{ item }">
          <label>
            等级
            <input
              class="control"
              type="number"
              min="1"
              :max="item.maxLevel"
              :value="levelOf(item)"
              @input="levels[item.id] = Number($event.target.value)"
            />
          </label>
          <span class="cap mono">/ {{ item.maxLevel }}</span>
        </template>
      </SelectedList>
    </section>
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.sub {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--gold);
  font-weight: 600;
  letter-spacing: 0.05em;
}
.cap {
  font-size: 11px;
  color: var(--ink-500);
}
</style>
