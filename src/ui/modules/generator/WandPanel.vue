<script setup>
import { computed, reactive, ref } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import FieldRow from '@/ui/components/FieldRow.vue'
import SelectedList from '@/ui/components/SelectedList.vue'
import Callout from '@/ui/components/Callout.vue'
import { catalog, heroId, rules } from '@/ui/state'
import { wandFinalValue, wandFloatingOptions, wandQualitiesFor } from '@/data/gameRules'
import { emitWand } from '@/core/codegen/emitters'
import { useLiveScript } from './useLiveScript'

const emit = defineEmits(['script'])
const step = ref('wand')
const wandId = ref(null)
const wandLevel = ref(1)
const compIds = ref([])
const compCfg = reactive({})
const abilityIds = ref([])
/** 品质和浮动是逐条独立存的：m_WandAbility[SID] = (品质, 浮动) */
const abilityCfg = reactive({})
const bulkQuality = ref(4)

const wandRules = computed(() => rules.value?.wand ?? {})
const compRules = computed(() => rules.value?.wandComp ?? {})
const compMax = computed(() => Number(rules.value?.misc?.COMP_ONELEVEL_MAX ?? 99))

const wands = computed(() =>
  (catalog.value?.wands ?? []).map((w) => {
    // 等级取自 m_LevelInfo 的键：21 个令牌里 20 个是 1-3，初始令牌只有 1 级
    const levels = wandRules.value[w.idText]?.levels ?? [1, 2, 3]
    return { ...w, levels, levelText: levels.join('/') }
  }),
)
const comps = computed(() =>
  (catalog.value?.wandComps ?? []).map((c) => {
    // ValidAddComp 要求等级在 m_ActionInfo 里，不在就直接返回 0
    const levels = compRules.value[c.idText]?.levels ?? []
    return { ...c, levels, levelText: levels.join('/') || '—' }
  }),
)
const abilityRules = computed(() => rules.value?.wandAbility ?? {})

const abilities = computed(() =>
  (catalog.value?.wandAbilities ?? []).map((a) => {
    const r = abilityRules.value[a.idText]
    const allowed = wandQualitiesFor(r)
    return {
      ...a,
      kind: a.abilityType === 'ABILITY_TYPE_NEGATIVE' ? '负面' : '正面',
      rule: r,
      allowed,
      // 有固定品质表的词条不吃浮动，Enable 时直接查表
      fixedValue: !!(r && Object.keys(r.qualityValue).length),
      reverse: r?.reverse ?? 0,
      baseValue: r?.baseValue ?? 0,
      qualityText: allowed.join('/'),
    }
  }),
)

const wand = computed(() => wands.value.find((w) => w.id === wandId.value) ?? null)
const chosenComps = computed(() =>
  compIds.value.map((id) => comps.value.find((c) => c.id === id)).filter(Boolean),
)
const chosenAbilities = computed(() =>
  abilityIds.value.map((id) => abilities.value.find((a) => a.id === id)).filter(Boolean),
)

function cfg(c) {
  if (!compCfg[c.id]) {
    // 默认取该魂玉自己最高的那一档，而不是写死 3
    const lv = c.levels.length ? c.levels[c.levels.length - 1] : 1
    compCfg[c.id] = { level: lv, count: compMax.value }
  }
  return compCfg[c.id]
}

/** 每条词条自己的品质 + 浮动，默认取该品质区间的上限 */
function acfg(a) {
  if (!abilityCfg[a.id]) {
    const q = a.allowed.includes(4) ? 4 : a.allowed[a.allowed.length - 1] ?? 1
    abilityCfg[a.id] = { quality: q, floating: topFloating(a, q) }
  }
  return abilityCfg[a.id]
}

function optionsFor(a, q) {
  if (a.fixedValue) return [0]
  return rules.value ? wandFloatingOptions(rules.value, q, a.reverse) : [0]
}
function topFloating(a, q) {
  const opts = optionsFor(a, q)
  return a.reverse ? opts[0] : opts[opts.length - 1]
}
function onQualityChange(a, q) {
  const c = acfg(a)
  c.quality = q
  c.floating = topFloating(a, q)
}
function applyBulkQuality() {
  for (const a of chosenAbilities.value) {
    if (a.allowed.includes(bulkQuality.value)) onQualityChange(a, bulkQuality.value)
  }
}
function finalOf(a) {
  const c = acfg(a)
  if (!a.rule) return null
  return wandFinalValue(a.rule, c.quality, c.floating)
}

useLiveScript(emit, () =>
  emitWand({
    heroId: heroId.value,
    wand: wand.value
      ? {
          id: wand.value.id,
          name: wand.value.name,
          level: wand.value.levels.includes(wandLevel.value)
            ? wandLevel.value
            : wand.value.levels[wand.value.levels.length - 1] ?? 1,
          levels: wand.value.levels,
        }
      : null,
    compMax: compMax.value,
    comps: chosenComps.value.map((c) => ({
      id: c.id,
      name: c.name,
      level: cfg(c).level,
      count: cfg(c).count,
      levels: c.levels,
    })),
    abilities: chosenAbilities.value.map((a) => {
      const c = acfg(a)
      return {
        id: a.id,
        name: a.name,
        quality: c.quality,
        floating: c.floating,
        allowedQualities: a.allowed,
        floatingOptions: optionsFor(a, c.quality),
        fixedValue: a.fixedValue,
      }
    }),
  }),
)

const STEPS = [
  { id: 'wand', label: '1 · 令牌' },
  { id: 'comp', label: '2 · 魂玉' },
  { id: 'ability', label: '3 · 词条' },
]
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>令牌（第五赛季）</h3>
      <span class="sec-api mono">Master.m_WandCon.*</span>
    </div>
    <Callout tone="warn" title="三步是有顺序的">
      先把令牌加进背包，再加魂玉，最后加词条——词条作用在
      <code>m_CurWand</code>（当前手持的令牌）上，所以加词条前要先在游戏里把目标令牌拿到手。
      右边会分成三段代码，可以分别执行。
    </Callout>

    <nav class="steps">
      <button
        v-for="s in STEPS"
        :key="s.id"
        type="button"
        :class="['step', { on: step === s.id }]"
        @click="step = s.id"
      >
        {{ s.label }}
      </button>
    </nav>

    <template v-if="step === 'wand'">
      <section class="panel panel-pad">
        <FieldRow
          label="令牌等级"
          raw-key="wandLevel"
          type="int"
          :desc="
            wand
              ? `「${wand.name}」的 m_LevelInfo 只有 ${wand.levelText} 这几档。`
              : '等级档位取自各令牌的 m_LevelInfo，多数是 1-3，初始令牌只有 1 级。'
          "
        >
          <select v-model.number="wandLevel" class="control">
            <option v-for="lv in (wand ? wand.levels : [1, 2, 3])" :key="lv" :value="lv">
              {{ lv }}
            </option>
          </select>
        </FieldRow>
      </section>
      <DataTable
        v-model="wandId"
        :items="wands"
        :columns="[
          { key: 'idText', label: 'SID', width: '78px', mono: true, tone: 'gold' },
          { key: 'name', label: '名称', width: '150px' },
          { key: 'levelText', label: '等级档', width: '70px', mono: true, tone: 'dim' },
          { key: 'desc', label: '说明' },
        ]"
      />
    </template>

    <template v-else-if="step === 'comp'">
      <Callout tone="warn" title="魂玉的等级不是随便填的">
        <code class="mono">ValidAddComp</code> 要求等级必须在该魂玉的
        <code class="mono">m_ActionInfo</code> 里，否则直接返回 0。140 个魂玉里
        34 个只有 1 级、45 个只有 2 级、25 个只有 3 级，只有 19 个是 1-3 全有。
        单个等级的持有上限是 <code class="mono">COMP_ONELEVEL_MAX = {{ compMax }}</code>。
      </Callout>
      <DataTable
        v-model="compIds"
        multiple
        :items="comps"
        :columns="[
          { key: 'idText', label: 'SID', width: '78px', mono: true, tone: 'gold' },
          { key: 'name', label: '名称', width: '150px' },
          { key: 'levelText', label: '等级档', width: '70px', mono: true, tone: 'dim' },
          { key: 'desc', label: '效果' },
        ]"
      />
      <section class="panel panel-pad">
        <p class="sub">已选魂玉 · 逐条设等级和数量</p>
        <SelectedList :items="chosenComps" @remove="(c) => (compIds = compIds.filter((x) => x !== c.id))">
          <template #default="{ item }">
            <label>
              等级
              <select
                class="control"
                :value="cfg(item).level"
                :disabled="!item.levels.length"
                @change="cfg(item).level = Number($event.target.value)"
              >
                <option v-for="lv in item.levels" :key="lv" :value="lv">{{ lv }}</option>
              </select>
            </label>
            <label>
              数量
              <input
                v-model.number="cfg(item).count"
                class="control"
                type="number"
                min="1"
                :max="compMax"
              />
            </label>
          </template>
        </SelectedList>
      </section>
    </template>

    <template v-else>
      <Callout tone="danger" title="品质和浮动都有硬约束">
        品质只有 <code class="mono">1-4</code>；有固定品质表的词条（<code class="mono">m_QualityValue</code> 非空）
        只认表里那几档，别的会让 <code class="mono">ValidAddWandAbility</code> 直接返回 0。
        浮动值按品质分档、步长 10：正向 Q1 0–20 / Q2 40–100 / Q3 120–160 / Q4 180–200，反向反过来。
        它在联机协议里只占 <strong>1 个字节</strong>，老脚本那个 9999 会直接溢出。
      </Callout>

      <div class="bulk">
        <span class="hint">批量设品质</span>
        <select v-model.number="bulkQuality" class="control bulk-q">
          <option v-for="q in [1, 2, 3, 4]" :key="q" :value="q">品质 {{ q }}</option>
        </select>
        <button class="btn btn-sm" type="button" @click="applyBulkQuality">
          应用到已选（浮动自动取该档上界）
        </button>
      </div>

      <DataTable
        v-model="abilityIds"
        multiple
        :items="abilities"
        :columns="[
          { key: 'idText', label: 'SID', width: '78px', mono: true, tone: 'gold' },
          { key: 'name', label: '名称', width: '150px' },
          { key: 'kind', label: '正负', width: '58px', tone: 'dim' },
          { key: 'qualityText', label: '可用品质', width: '82px', mono: true, tone: 'dim' },
          { key: 'desc', label: '效果' },
        ]"
        :search-keys="['name', 'idText', 'desc']"
        :filters="[
          {
            key: 'kind',
            label: '正负',
            options: [
              { value: '正面', label: '正面' },
              { value: '负面', label: '负面' },
            ],
          },
        ]"
      />

      <section class="panel panel-pad">
        <p class="sub">已选词条 · 逐条设品质与浮动</p>
        <SelectedList
          :items="chosenAbilities"
          @remove="(a) => (abilityIds = abilityIds.filter((x) => x !== a.id))"
        >
          <template #default="{ item }">
            <label>
              品质
              <select
                class="control"
                :value="acfg(item).quality"
                @change="onQualityChange(item, Number($event.target.value))"
              >
                <option v-for="q in item.allowed" :key="q" :value="q">{{ q }}</option>
              </select>
            </label>
            <label>
              浮动
              <select
                class="control"
                :value="acfg(item).floating"
                :disabled="item.fixedValue"
                @change="acfg(item).floating = Number($event.target.value)"
              >
                <option v-for="f in optionsFor(item, acfg(item).quality)" :key="f" :value="f">
                  {{ f }}
                </option>
              </select>
            </label>
            <span class="final mono" :title="item.fixedValue ? '固定品质表，不参与浮动' : '基础值 × (100+浮动)/100'">
              → {{ finalOf(item) }}
            </span>
          </template>
        </SelectedList>
      </section>
    </template>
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
.step:hover {
  color: var(--rice-100);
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
.bulk {
  display: flex;
  align-items: center;
  gap: 8px;
}
.bulk-q {
  width: 110px;
}
.final {
  font-size: 11px;
  color: var(--celadon-bright);
  min-width: 56px;
}
code {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gold-bright);
}
</style>
