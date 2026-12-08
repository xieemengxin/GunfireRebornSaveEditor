<script setup>
import { computed, reactive, ref } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import SelectedList from '@/ui/components/SelectedList.vue'
import Callout from '@/ui/components/Callout.vue'
import { catalog, heroId, rules } from '@/ui/state'
import { qualityLabel } from '@/data/gameData'
import { emitRelic } from '@/core/codegen/emitters'
import { useLiveScript } from './useLiveScript'

const emit = defineEmits(['script'])
const picked = ref([])
const levels = reactive({})

const maxLv = computed(() => rules.value?.maxLevel?.relic ?? {})

const relics = computed(() =>
  (catalog.value?.relics ?? []).map((r) => ({
    ...r,
    qualityName: qualityLabel(r.quality),
    // 反编译的 m_MaxLevel 才是真的：242 个秘券里 36 个只有 1 级
    maxLevel: maxLv.value[r.idText] ?? Object.keys(r.levelDesc ?? {}).length ?? 1,
  })),
)
const qualityOptions = computed(() => {
  const seen = new Map()
  for (const r of relics.value) if (!seen.has(r.quality)) seen.set(r.quality, r.qualityName)
  return [...seen].map(([value, label]) => ({ value, label }))
})
const chosen = computed(() =>
  picked.value.map((id) => relics.value.find((r) => r.id === id)).filter(Boolean),
)

function levelOf(r) {
  return Math.min(levels[r.id] ?? r.maxLevel, r.maxLevel)
}
function setAll(lv) {
  for (const r of chosen.value) levels[r.id] = Math.min(lv, r.maxLevel)
}

const onlyLv1 = computed(() => chosen.value.filter((r) => r.maxLevel < 2).length)

useLiveScript(emit, () =>
  emitRelic({
    heroId: heroId.value,
    relics: chosen.value.map((r) => ({
      id: r.id,
      name: r.name,
      level: levelOf(r),
      maxLevel: r.maxLevel,
    })),
  }),
)
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>秘券</h3>
      <span class="sec-api mono">Utils.addRelics</span>
    </div>
    <Callout tone="warn" title="不是所有秘券都有 2 级">
      1 是普通效果，2 是强化效果。但反编译里 242 个秘券中有 <strong>36 个 m_MaxLevel 就是 1</strong>，
      给它们填 2 会被夹回去；如果这张券已经在身上，重复添加时游戏会走"等级不够就忽略"的分支。
      所以等级是逐条设的，上限跟着每张券自己走。
    </Callout>

    <DataTable
      v-model="picked"
      multiple
      :items="relics"
      :columns="[
        { key: 'idText', label: 'SID', width: '78px', mono: true, tone: 'gold' },
        { key: 'name', label: '名称', width: '150px' },
        { key: 'qualityName', label: '品质', width: '74px', tone: 'dim' },
        { key: 'maxLevel', label: '上限', width: '54px', mono: true, tone: 'dim' },
        { key: 'desc', label: '效果' },
      ]"
      :filters="[{ key: 'quality', label: '品质', options: qualityOptions }]"
    />

    <section class="panel panel-pad">
      <p class="sub">
        已选 {{ chosen.length }} 张
        <span v-if="onlyLv1" class="tag tag-amber">其中 {{ onlyLv1 }} 张只有 1 级</span>
        <span class="spacer" />
        <button class="btn btn-sm" type="button" @click="setAll(1)">全设 1 级</button>
        <button class="btn btn-sm" type="button" @click="setAll(2)">全设 2 级（会按上限夹）</button>
      </p>
      <SelectedList :items="chosen" @remove="(r) => (picked = picked.filter((x) => x !== r.id))">
        <template #default="{ item }">
          <label>
            等级
            <select
              class="control"
              :value="levelOf(item)"
              @change="levels[item.id] = Number($event.target.value)"
            >
              <option v-for="lv in item.maxLevel" :key="lv" :value="lv">{{ lv }}</option>
            </select>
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
  display: flex;
  align-items: center;
  gap: 8px;
}
.spacer {
  flex: 1;
}
.cap {
  font-size: 11px;
  color: var(--ink-500);
}
</style>
