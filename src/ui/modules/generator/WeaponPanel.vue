<script setup>
import { computed, reactive, ref, watch } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import FieldRow from '@/ui/components/FieldRow.vue'
import Callout from '@/ui/components/Callout.vue'
import { catalog, heroId, rules } from '@/ui/state'
import {
  INSCRIPTION_TYPE_LABEL,
  enhanceFitsWeapon,
  inscriptionFits,
  inscriptionWeight,
  mulToText,
  roundEnhanceMul,
} from '@/data/gameRules'
import { emitWeapon } from '@/core/codegen/emitters'
import { useLiveScript } from './useLiveScript'

const emit = defineEmits(['script'])

const weaponId = ref(null)
const grade = ref(10)
const inscriptionIds = ref([])
const enhanceMode = ref('fixed')
const enhanceId = ref(13804)
/** {强化SID: {属性名: {mul, add}}} —— 每个模组自己的取值，切换回来不会丢 */
const values = reactive({})

const weapons = computed(() => catalog.value?.weapons ?? [])
const inscriptions = computed(() => catalog.value?.inscriptions ?? [])
const maxInscription = computed(() => Number(rules.value?.misc?.MAX_INSCRIPTION_NUM ?? 6))

const weapon = computed(() => weapons.value.find((w) => w.id === weaponId.value) ?? null)
const enhanceRules = computed(() => rules.value?.enhance ?? {})
const rule = computed(() => enhanceRules.value[String(enhanceId.value)] ?? null)

/** 强化模组能不能装在这把武器上，规则来自 m_LimitList / m_ExcludeList */
const enhanceOptions = computed(() =>
  Object.entries(enhanceRules.value).map(([sid, r]) => {
    const id = Number(sid)
    const fits = weapon.value ? enhanceFitsWeapon(r, weapon.value.id, weapon.value.categoryLabel ?? []) : true
    const attr = Object.keys(r.attrs)[0] ?? ''
    return { id, name: r.name, attr, fits, rule: r }
  }),
)

/** 初值取区间上限，等价于游戏里 iMaxAttr=1 的效果 */
function slot(sid, attr) {
  const key = `${sid}:${attr}`
  if (!values[key]) {
    const r = enhanceRules.value[String(sid)]
    const [, mulMax, , addMax] = r?.attrs?.[attr] ?? [0, 0, 0, 0]
    values[key] = { mul: mulMax, add: addMax }
  }
  return values[key]
}

const entries = computed(() => {
  const r = rule.value
  if (!r) return []
  return Object.entries(r.attrs).map(([attr, range]) => {
    const v = slot(enhanceId.value, attr)
    return { attr, range, ...v }
  })
})

function resetToMax() {
  const r = rule.value
  if (!r) return
  for (const [attr, [, mulMax, , addMax]] of Object.entries(r.attrs)) {
    const s = slot(enhanceId.value, attr)
    s.mul = mulMax
    s.add = addMax
  }
}
function resetToMin() {
  const r = rule.value
  if (!r) return
  for (const [attr, [mulMin, , addMin]] of Object.entries(r.attrs)) {
    const s = slot(enhanceId.value, attr)
    s.mul = mulMin
    s.add = addMin
  }
}

/*
 * 铭刻适配走 gameRules 里那份和游戏一致的实现。
 * db 的 JSON 只有 4 段限制，实际是两个三元组共 6 条规则，
 * 而且 limitTag 是「全部命中」不是「命中其一」——之前这里写反了。
 */
const inscRules = computed(() => rules.value?.inscription ?? {})
const weaponTags = computed(
  () => rules.value?.weapon?.[String(weaponId.value)]?.classifyTag ?? weapon.value?.categoryLabel ?? [],
)

const inscriptionRows = computed(() =>
  inscriptions.value.map((i) => {
    const r = inscRules.value[i.idText]
    const others = inscriptionIds.value.filter((x) => x !== i.id)
    const w = inscriptionWeight(rules.value, i.id)
    const fits = weapon.value ? inscriptionFits(r, weapon.value.id, weaponTags.value, others) : true
    return {
      ...i,
      typeName: INSCRIPTION_TYPE_LABEL[r?.type ?? 1] ?? '未知',
      weight: w,
      fit: !w ? '不投放' : fits ? '可装' : '不匹配',
    }
  }),
)
const weaponTypes = computed(() => {
  const s = new Set(weapons.value.map((w) => w.category).filter(Boolean))
  return [...s].sort().map((v) => ({ value: v, label: v }))
})

// 换了武器之后，如果当前强化装不上，自动挑一个能装的
watch(weapon, (w) => {
  if (!w || enhanceMode.value !== 'fixed') return
  const cur = enhanceOptions.value.find((o) => o.id === enhanceId.value)
  if (cur && !cur.fits) {
    const ok = enhanceOptions.value.find((o) => o.fits)
    if (ok) enhanceId.value = ok.id
  }
})

useLiveScript(emit, () =>
  emitWeapon({
    heroId: heroId.value,
    weaponSID: weaponId.value ?? 0,
    weaponName: weapon.value?.name ?? '',
    grade: grade.value,
    inscriptions: inscriptionIds.value
      .map((id) => inscriptions.value.find((i) => i.id === id))
      .filter(Boolean)
      .map((i) => ({ id: i.id, name: i.name })),
    enhanceMode: enhanceMode.value,
    maxInscription: maxInscription.value,
    enhance:
      enhanceMode.value === 'fixed' && rule.value
        ? {
            id: enhanceId.value,
            name: rule.value.name,
            entries: entries.value.map((e) => ({
              attr: e.attr,
              mul: e.mul,
              add: e.add,
              range: e.range,
            })),
          }
        : null,
  }),
)
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>武器</h3>
      <span class="sec-api mono">Utils.addWeapon</span>
    </div>

    <Callout tone="info">
      造一把武器直接塞进背包。铭刻按选择顺序装配，最多 {{ maxInscription }} 个位置；
      强化模组一把武器只能有一个（<code class="mono">MAX_ENHANCE_NUM = 1</code>）。
    </Callout>

    <section>
      <p class="sub">1 · 选武器</p>
      <DataTable
        v-model="weaponId"
        :items="weapons"
        :columns="[
          { key: 'idText', label: 'SID', width: '78px', mono: true, tone: 'gold' },
          { key: 'name', label: '名称', width: '170px' },
          { key: 'category', label: '类别', width: '96px', tone: 'dim' },
          { key: 'desc', label: '描述' },
        ]"
        :filters="[{ key: 'category', label: '类别', options: weaponTypes }]"
      />
    </section>

    <section class="panel panel-pad">
      <FieldRow label="武器等级" raw-key="iGrade" type="int" desc="创建武器时的等级，直接决定基础面板。">
        <input v-model.number="grade" class="control" type="number" min="1" max="99" />
      </FieldRow>

      <FieldRow
        label="强化模组"
        raw-key="m_Enhance"
        type="dict"
        desc="一把武器只能带一个强化模组。"
        impact="改哪个属性由模组本身决定，不能自己指定。"
      >
        <select v-model="enhanceMode" class="control">
          <option value="fixed">指定模组和数值</option>
          <option value="random">随机一个（游戏按权重抽）</option>
          <option value="none">不要强化</option>
        </select>
      </FieldRow>

      <template v-if="enhanceMode === 'fixed'">
        <FieldRow label="选模组" raw-key="SID" type="int" desc="不匹配的模组装上去也不会生效。">
          <select v-model.number="enhanceId" class="control">
            <option v-for="o in enhanceOptions" :key="o.id" :value="o.id">
              {{ o.id }} · {{ o.name }} ({{ o.attr }}){{ o.fits ? '' : ' — 不匹配' }}
            </option>
          </select>
        </FieldRow>

        <div v-if="rule" class="ranges">
          <div class="range-head">
            <span class="hint">
              取值区间来自 <code class="mono">cl_perform/weaponenhance</code> 的
              <code class="mono">m_EnhanceAttr</code>
            </span>
            <button class="btn btn-sm" type="button" @click="resetToMax">拉满</button>
            <button class="btn btn-sm" type="button" @click="resetToMin">取下限</button>
          </div>

          <template v-for="e in entries" :key="e.attr">
            <FieldRow
              :label="`${e.attr} · 倍率`"
              raw-key="value[0]"
              type="int"
              :desc="
                e.range[0] === e.range[1]
                  ? `这个模组不吃倍率（区间是 ${e.range[0]}/${e.range[1]}），值要填在下面的加值里。`
                  : `游戏区间 [${e.range[0]}, ${e.range[1]}]，掷出来的值会被取整到 100 的倍数。当前 = ${mulToText(slot(enhanceId, e.attr).mul)}`
              "
            >
              <input
                v-model.number="slot(enhanceId, e.attr).mul"
                class="control"
                type="number"
                :disabled="e.range[0] === e.range[1] && e.range[0] === 0"
                :step="100"
                @blur="slot(enhanceId, e.attr).mul = roundEnhanceMul(slot(enhanceId, e.attr).mul)"
              />
            </FieldRow>
            <FieldRow
              :label="`${e.attr} · 加值`"
              raw-key="value[1]"
              type="int"
              :desc="
                e.range[2] === e.range[3]
                  ? `这个模组不吃加值（区间是 ${e.range[2]}/${e.range[3]}）。`
                  : `游戏区间 [${e.range[2]}, ${e.range[3]}]，直接加在属性上。`
              "
            >
              <input
                v-model.number="slot(enhanceId, e.attr).add"
                class="control"
                type="number"
                :disabled="e.range[2] === e.range[3] && e.range[2] === 0"
              />
            </FieldRow>
          </template>
        </div>
      </template>
    </section>

    <section>
      <p class="sub">
        2 · 选铭刻
        <span class="sub-note">已选 {{ inscriptionIds.length }} / {{ maxInscription }}</span>
      </p>
      <DataTable
        v-model="inscriptionIds"
        multiple
        :items="inscriptionRows"
        :columns="[
          { key: 'idText', label: 'SID', width: '78px', mono: true, tone: 'gold' },
          { key: 'name', label: '名称', width: '140px' },
          { key: 'typeName', label: '类型', width: '58px', tone: 'dim' },
          { key: 'fit', label: '适配', width: '76px' },
          { key: 'desc', label: '效果' },
        ]"
        :search-keys="['name', 'idText', 'desc']"
        :filters="[
          {
            key: 'fit',
            label: '适配',
            options: [
              { value: '可装', label: '可装' },
              { value: '不匹配', label: '不匹配' },
              { value: '不投放', label: '不投放' },
            ],
          },
          {
            key: 'typeName',
            label: '类型',
            options: [
              { value: '普通', label: '普通' },
              { value: '稀有', label: '稀有' },
              { value: '双子', label: '双子' },
              { value: '专属', label: '专属' },
            ],
          },
        ]"
      >
        <template #cell-fit="{ row }">
          <span
            class="tag"
            :class="row.fit === '可装' ? 'tag-celadon' : row.fit === '不投放' ? 'tag-muted' : 'tag-cinnabar'"
          >
            {{ row.fit }}
          </span>
        </template>
      </DataTable>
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
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--gold);
  letter-spacing: 0.05em;
  font-weight: 600;
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.sub-note {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--ink-400);
  font-weight: 400;
}
.ranges {
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px dashed var(--lacquer-550);
}
.range-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.range-head .hint {
  flex: 1;
}
code {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gold-bright);
}
</style>
