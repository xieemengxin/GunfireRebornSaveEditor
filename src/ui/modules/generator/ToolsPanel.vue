<script setup>
import { computed, reactive } from 'vue'
import FieldRow from '@/ui/components/FieldRow.vue'
import Callout from '@/ui/components/Callout.vue'
import { heroId, rules } from '@/ui/state'
import { emitTools } from '@/core/codegen/emitters'
import { useLiveScript } from './useLiveScript'

const emit = defineEmits(['script'])
const f = reactive({
  relife: false,
  gsCashOn: false,
  gsCash: 100000,
  warCashOn: false,
  warCash: 100000,
  rollOn: false,
  roll: 10,
  warNumOn: false,
  warNum: 4,
  roundOn: false,
  round: 1,
  cycleOn: false,
  cycle: 1,
})

const roundMax = computed(() => Number(rules.value?.misc?.ROUND_MAX ?? 3))
const cycleMax = computed(() => Number(rules.value?.misc?.CYCLE_MAX ?? 10))
const cycleByRound = computed(() => rules.value?.misc?.MAX_CYCLE ?? { 1: 0, 2: 0, 3: 10 })
const cycleCap = computed(() => Number(cycleByRound.value[String(f.round)] ?? 0))

useLiveScript(emit, () =>
  emitTools({
    heroId: heroId.value,
    relife: f.relife,
    gsCash: f.gsCashOn ? f.gsCash : null,
    warCash: f.warCashOn ? f.warCash : null,
    relicRollNum: f.rollOn ? f.roll : null,
    warNum: f.warNumOn ? f.warNum : null,
    round: f.roundOn ? f.round : null,
    cycle: f.cycleOn ? f.cycle : null,
    roundMax: roundMax.value,
    cycleMax: cycleMax.value,
    cycleByRound: cycleByRound.value,
  }),
)
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>实用工具</h3>
      <span class="sec-api mono">Utils.relife · addGSCash · setRound …</span>
    </div>
    <Callout tone="info">勾上的项才会出现在脚本里。这些是局内立即生效的操作。</Callout>
    <Callout tone="warn" title="周目和轮回是两回事">
      老版本这里只有一个"周目"、范围写成 0-10，其实混了两个字段：
      <code class="mono">m_Round</code> 是 1-3 的普通/精英/噩梦，
      <code class="mono">m_Cycle</code> 才是 0-10 的轮回难度。设轮回需要
      <code class="mono">Utils.setCycle</code>（新版 Utils.py 才有）。
    </Callout>

    <section class="panel panel-pad">
      <FieldRow label="原地复活" raw-key="relife" type="bool" desc="以 GM 类型触发复活，不消耗复活次数。">
        <input v-model="f.relife" type="checkbox" />
      </FieldRow>

      <FieldRow
        label="加精魄"
        raw-key="addGSCash"
        type="int"
        desc="局外货币（灵魂精粹）。"
        impact="退出结算后保留。"
      >
        <div class="pair">
          <input v-model="f.gsCashOn" type="checkbox" />
          <input v-model.number="f.gsCash" class="control" type="number" :disabled="!f.gsCashOn" />
        </div>
      </FieldRow>

      <FieldRow label="加铜币" raw-key="addWarCash" type="int" desc="局内货币，出本即失效。">
        <div class="pair">
          <input v-model="f.warCashOn" type="checkbox" />
          <input v-model.number="f.warCash" class="control" type="number" :disabled="!f.warCashOn" />
        </div>
      </FieldRow>

      <FieldRow
        label="秘券刷新次数上限"
        raw-key="AddMaxRelicRollNum"
        type="int"
        desc="加的是上限，不是当前次数。"
      >
        <div class="pair">
          <input v-model="f.rollOn" type="checkbox" />
          <input v-model.number="f.roll" class="control" type="number" :disabled="!f.rollOn" />
        </div>
      </FieldRow>

      <FieldRow
        label="战场人数"
        raw-key="setWarNum"
        type="int"
        desc="联机人数的模拟值。"
        impact="同时影响怪物数量、血量和掉落件数。改大 = 更难但掉落更多。"
      >
        <div class="pair">
          <input v-model="f.warNumOn" type="checkbox" />
          <input v-model.number="f.warNum" class="control" type="number" min="1" max="4" :disabled="!f.warNumOn" />
        </div>
      </FieldRow>

      <FieldRow
        label="周目"
        raw-key="m_Round"
        type="int"
        :desc="`只有 1~${roundMax} 三档（ROUND_MAX）：1 普通、2 精英、3 噩梦。`"
        impact="决定怪物强度档位和可掉落的物品池。这不是轮回难度。"
      >
        <div class="pair">
          <input v-model="f.roundOn" type="checkbox" />
          <select v-model.number="f.round" class="control" :disabled="!f.roundOn">
            <option :value="1">1 · 普通</option>
            <option :value="2">2 · 精英</option>
            <option :value="3">3 · 噩梦</option>
          </select>
        </div>
      </FieldRow>

      <FieldRow
        label="轮回"
        raw-key="m_Cycle"
        type="int"
        :desc="`真正的轮回难度，0 表示不开轮回。MAX_CYCLE 只在噩梦周目(3)下给到 ${cycleMax}，周目 1/2 都是 0。`"
        :impact="`当前周目 ${f.round} 下的轮回上限是 ${cycleCap}。`"
      >
        <div class="pair">
          <input v-model="f.cycleOn" type="checkbox" />
          <input
            v-model.number="f.cycle"
            class="control"
            type="number"
            min="0"
            :max="cycleMax"
            :disabled="!f.cycleOn"
          />
        </div>
      </FieldRow>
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
.pair .control {
  flex: 1;
}
code {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gold-bright);
}
:deep(input[type='checkbox']) {
  accent-color: var(--cinnabar);
  width: 15px;
  height: 15px;
  flex-shrink: 0;
}
</style>
