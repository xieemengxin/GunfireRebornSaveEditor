<script setup>
import { computed, reactive, ref } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import FieldRow from '@/ui/components/FieldRow.vue'
import SelectedList from '@/ui/components/SelectedList.vue'
import Callout from '@/ui/components/Callout.vue'
import { catalog, heroId, rules } from '@/ui/state'
import { dicePointBounds } from '@/data/gameRules'
import { emitDice } from '@/core/codegen/emitters'
import { useLiveScript } from './useLiveScript'

const emit = defineEmits(['script'])
const picked = ref([])
const qualities = reactive({})
const useAnchor = ref(false)
const anchor = ref(1)
const useEnergy = ref(false)
const energy = ref(9999)

const dice = computed(() => catalog.value?.dice ?? [])
const bounds = computed(() => (rules.value ? dicePointBounds(rules.value) : [0, 0]))
const pointTable = computed(() => rules.value?.dice?.tempPointRange ?? {})
const chosen = computed(() => picked.value.map((id) => dice.value.find((d) => d.id === id)).filter(Boolean))

function qualityOf(d) {
  return qualities[d.id] ?? (d.qualities?.[d.qualities.length - 1] ?? 1)
}

useLiveScript(emit, () =>
  emitDice({
    heroId: heroId.value,
    dice: chosen.value.map((d) => ({
      id: d.id,
      name: d.name,
      quality: qualityOf(d),
      qualities: d.qualities ?? [],
    })),
    anchorPoints: useAnchor.value ? anchor.value : null,
    energy: useEnergy.value ? energy.value : null,
    pointBounds: bounds.value,
  }),
)
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>骰子（第六赛季）</h3>
      <span class="sec-api mono">Utils.AddDice</span>
    </div>
    <Callout tone="info">
      每个骰面自己有可用品质区间，选择器里列的就是该骰面实际支持的品质。
      「锚定点数」是骰子的<strong>点数总和</strong>，不是骰子面数——游戏里按周目和品质分档
      （周目1 最高 6 点，周目2 最高 12，周目3 最高 18），roll 的下限是
      <code class="mono">max(锚定, 上次生效点数) + 1</code>。
    </Callout>

    <section class="panel panel-pad">
      <FieldRow
        label="锚定点数"
        raw-key="SetDiceAnchorPoints"
        type="int"
        :desc="`点数总和的锚定值，游戏取值范围 ${bounds[0]}~${bounds[1]}。`"
        impact="roll 的下限会变成 max(锚定, 上次生效点数) + 1。"
      >
        <div class="pair">
          <input v-model="useAnchor" type="checkbox" />
          <input
            v-model.number="anchor"
            class="control"
            type="number"
            min="0"
            :max="bounds[1]"
            :disabled="!useAnchor"
          />
        </div>
      </FieldRow>
      <FieldRow label="骰子货币" raw-key="SetDiceEnergy" type="int" desc="用来重掷、购买道具的资源。">
        <div class="pair">
          <input v-model="useEnergy" type="checkbox" />
          <input v-model.number="energy" class="control" type="number" :disabled="!useEnergy" />
        </div>
      </FieldRow>
    </section>

    <DataTable
      v-model="picked"
      multiple
      :items="dice"
      :columns="[
        { key: 'idText', label: 'SID', width: '78px', mono: true, tone: 'gold' },
        { key: 'name', label: '名称', width: '150px' },
        { key: 'desc', label: '效果' },
      ]"
    />

    <section v-if="Object.keys(pointTable).length" class="panel panel-pad">
      <p class="sub">各周目的点数分档 · <code class="mono">CDiceElement.TempPointRange</code></p>
      <table class="pt">
        <thead>
          <tr><th>周目</th><th>品质</th><th>点数</th></tr>
        </thead>
        <tbody>
          <template v-for="(byQ, round) in pointTable" :key="round">
            <tr v-for="(pts, q) in byQ" :key="round + '-' + q">
              <td class="mono">{{ round }}</td>
              <td class="mono">{{ q }}</td>
              <td class="mono dim">{{ pts.join(', ') }}</td>
            </tr>
          </template>
        </tbody>
      </table>
    </section>

    <section class="panel panel-pad">
      <p class="sub">已选骰面 · 逐条设品质</p>
      <SelectedList :items="chosen" @remove="(d) => (picked = picked.filter((x) => x !== d.id))">
        <template #default="{ item }">
          <label>
            品质
            <select
              class="control"
              :value="qualityOf(item)"
              @change="qualities[item.id] = Number($event.target.value)"
            >
              <option v-for="q in item.qualities" :key="q" :value="q">{{ q }}</option>
            </select>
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
.pair {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pair input[type='checkbox'] {
  accent-color: var(--cinnabar);
  width: 15px;
  height: 15px;
  flex-shrink: 0;
}
.sub {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--gold);
  font-weight: 600;
}
.pt {
  border-collapse: collapse;
  font-size: 11.5px;
}
.pt th {
  text-align: left;
  padding: 3px 14px 3px 0;
  color: var(--ink-400);
  font-weight: 500;
  font-size: 10.5px;
  letter-spacing: 0.1em;
}
.pt td {
  padding: 2px 14px 2px 0;
  color: var(--rice-200);
}
.pt .dim {
  color: var(--ink-400);
}
code {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gold-bright);
}
</style>
