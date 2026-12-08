<script setup>
import { computed, reactive, ref } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import SelectedList from '@/ui/components/SelectedList.vue'
import Callout from '@/ui/components/Callout.vue'
import { catalog, heroId } from '@/ui/state'
import { emitNpc } from '@/core/codegen/emitters'
import { useLiveScript } from './useLiveScript'

const emit = defineEmits(['script'])
const source = ref('npc')
const picked = ref([])
const cfgs = reactive({})

const list = computed(() => (source.value === 'npc' ? catalog.value?.npcs : catalog.value?.monsters) ?? [])
const categories = computed(() => {
  const key = source.value === 'npc' ? 'category' : 'scene'
  const seen = new Set(list.value.map((n) => n[key]))
  return [...seen].map((v) => ({ value: v, label: String(v) }))
})
const chosen = computed(() => picked.value.map((id) => list.value.find((n) => n.id === id)).filter(Boolean))

function cfg(id) {
  if (!cfgs[id]) cfgs[id] = { count: 1, autoAction: false }
  return cfgs[id]
}

useLiveScript(emit, () =>
  emitNpc({
    heroId: heroId.value,
    npcs: chosen.value.map((n) => ({
      id: n.id,
      name: n.name,
      count: cfg(n.id).count,
      autoAction: cfg(n.id).autoAction,
    })),
  }),
)
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>NPC / 怪物</h3>
      <span class="sec-api mono">Utils.CloneNpc</span>
    </div>
    <Callout tone="info">
      生成在玩家正前方 3 米，落点会先经 <code>Scene_GetSpace</code> 校正到能站的地方。
      勾"自动行为"会在生成后立刻触发它自己的 <code>m_ActionFunc</code>——商店、宝箱这类 NPC 需要它才会开门。
    </Callout>

    <nav class="steps">
      <button type="button" :class="['step', { on: source === 'npc' }]" @click="source = 'npc'; picked = []">
        战斗 NPC
      </button>
      <button type="button" :class="['step', { on: source === 'monster' }]" @click="source = 'monster'; picked = []">
        怪物
      </button>
    </nav>

    <DataTable
      v-model="picked"
      multiple
      :items="list"
      :columns="[
        { key: 'idText', label: 'ID', width: '86px', mono: true, tone: 'gold' },
        { key: 'name', label: '名称', width: '190px' },
        { key: 'desc', label: '来源', tone: 'dim' },
      ]"
      :filters="[{ key: source === 'npc' ? 'category' : 'scene', label: source === 'npc' ? '类别' : '场景', options: categories }]"
    />

    <section class="panel panel-pad">
      <p class="sub">已选 · 逐条设数量</p>
      <SelectedList :items="chosen" @remove="(n) => (picked = picked.filter((x) => x !== n.id))">
        <template #default="{ item }">
          <label>
            数量
            <input v-model.number="cfg(item.id).count" class="control" type="number" min="1" max="50" />
          </label>
          <label>
            自动行为
            <input v-model="cfg(item.id).autoAction" type="checkbox" />
          </label>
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
.steps {
  display: flex;
  gap: 2px;
  padding: 2px;
  background: var(--lacquer-900);
  border: 1px solid var(--lacquer-550);
  border-radius: var(--r-sm);
  align-self: flex-start;
}
.step {
  padding: 5px 16px;
  border: none;
  background: transparent;
  color: var(--rice-300);
  cursor: pointer;
  border-radius: 2px;
  font-size: 12.5px;
}
.step.on {
  background: var(--lacquer-700);
  color: var(--gold-bright);
  font-weight: 600;
}
.sub {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--gold);
  font-weight: 600;
}
:deep(input[type='checkbox']) {
  accent-color: var(--cinnabar);
  width: 15px;
  height: 15px;
}
</style>
