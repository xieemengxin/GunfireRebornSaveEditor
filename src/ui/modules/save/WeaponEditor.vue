<script setup>
import { computed, reactive, ref, watch } from 'vue'
import Modal from '@/ui/components/Modal.vue'
import DataTable from '@/ui/components/DataTable.vue'
import FieldRow from '@/ui/components/FieldRow.vue'
import Callout from '@/ui/components/Callout.vue'
import { catalog, rules } from '@/ui/state'
import {
  INSCRIPTION_TYPE_LABEL,
  inscriptionFits,
  inscriptionWeight,
  roundEnhanceMul,
  validateStoreWeapon,
} from '@/data/gameRules'

/*
 * 武器仓库的二级编辑页：选武器 -> 配铭刻 -> 配强化。
 * 校验完全照游戏读档时的 CheckWeapon 来，不合规的地方会明说游戏会怎么丢。
 */
const props = defineProps({
  /** 槽位号；新增时是 null */
  slot: { type: Number, default: null },
  /** 已有条目 {sid, inscriptions, enhance}；新增时是 null */
  value: { type: Object, default: null },
  /** 已被占用的槽位，用于新增时提示 */
  usedSlots: { type: Array, default: () => [] },
})
const emit = defineEmits(['save', 'close'])

const step = ref('weapon')
const slotNo = ref(props.slot ?? nextFreeSlot())
const weaponSid = ref(props.value?.sid ?? null)
const picked = ref([...(props.value?.inscriptions ?? [])])
const enhanceSid = ref(firstEnhanceSid())
const enhanceVals = reactive({})

function nextFreeSlot() {
  for (let i = 1; i <= 20; i++) if (!props.usedSlots.includes(i)) return i
  return 1
}
function firstEnhanceSid() {
  const keys = Object.keys(props.value?.enhance ?? {})
  return keys.length ? Number(keys[0]) : 0
}

// 把已有强化的数值灌进来，没有的取区间上限
watch(
  () => [enhanceSid.value, rules.value],
  () => {
    const r = rules.value?.enhance?.[String(enhanceSid.value)]
    if (!r) return
    const existing = props.value?.enhance?.[String(enhanceSid.value)] ?? {}
    for (const [attr, range] of Object.entries(r.attrs)) {
      const key = `${enhanceSid.value}:${attr}`
      if (enhanceVals[key]) continue
      const cur = existing[attr]
      enhanceVals[key] = cur
        ? { mul: cur[0], add: cur[1] }
        : { mul: range[1], add: range[3] }
    }
  },
  { immediate: true },
)

const weaponRules = computed(() => rules.value?.weapon ?? {})
const inscRules = computed(() => rules.value?.inscription ?? {})
const enhanceRules = computed(() => rules.value?.enhance ?? {})
const maxInscription = computed(() => Number(rules.value?.misc?.MAX_INSCRIPTION_NUM ?? 6))
const geminiMax = computed(() => Number(rules.value?.misc?.GEMINI_NUM ?? 1))
const exclusiveMax = computed(() => Number(rules.value?.misc?.EXCLUSIVE_NUM ?? 3))

/** 只列真能进仓库的武器：投放池里有、且不是基础武器 */
const weapons = computed(() => {
  const put = rules.value?.weaponPut ?? {}
  const fundamental = Number(rules.value?.misc?.EQUIP_TYPE_FUNDAMENTALWEAPON ?? 0)
  return (catalog.value?.weapons ?? []).map((w) => {
    const r = weaponRules.value[w.idText]
    const droppable = !!put[w.idText]
    const isFund = !!(r && fundamental && r.type === fundamental)
    return {
      ...w,
      classifyTag: r?.classifyTag ?? w.categoryLabel ?? [],
      tagText: (r?.classifyTag ?? []).join(', '),
      usable: droppable && !isFund ? '可入库' : '不可入库',
      why: !droppable ? '不在投放池' : isFund ? '基础武器' : '',
    }
  })
})
const weapon = computed(() => weapons.value.find((w) => w.id === weaponSid.value) ?? null)
const tags = computed(() => weapon.value?.classifyTag ?? [])

/** 铭刻表：适配判定按已选顺序逐条算，和游戏 CheckInscription 一致 */
const inscriptions = computed(() =>
  (catalog.value?.inscriptions ?? []).map((i) => {
    const r = inscRules.value[i.idText]
    const w = inscriptionWeight(rules.value, i.id)
    const others = picked.value.filter((x) => x !== i.id)
    const fits = weapon.value ? inscriptionFits(r, weapon.value.id, tags.value, others) : true
    return {
      ...i,
      typeName: INSCRIPTION_TYPE_LABEL[r?.type ?? 1] ?? '未知',
      type: r?.type ?? 1,
      weight: w,
      fit: !w ? '不投放' : fits ? '可装' : '不匹配',
    }
  }),
)
const inscById = computed(() => new Map(inscriptions.value.map((i) => [i.id, i])))
const chosen = computed(() => picked.value.map((id) => inscById.value.get(id)).filter(Boolean))
const geminiCount = computed(() => chosen.value.filter((i) => i.type === 3).length)
const exclusiveCount = computed(() => chosen.value.filter((i) => i.type === 4).length)

const enhanceEntries = computed(() => {
  const r = enhanceRules.value[String(enhanceSid.value)]
  if (!r) return []
  return Object.entries(r.attrs).map(([attr, range]) => ({
    attr,
    range,
    slot: enhanceVals[`${enhanceSid.value}:${attr}`] ?? { mul: range[1], add: range[3] },
  }))
})

const enhanceOptions = computed(() =>
  Object.entries(enhanceRules.value).map(([sid, r]) => {
    const id = Number(sid)
    const fits = weapon.value
      ? !r.excludeWeapon.includes(weapon.value.id) &&
        (!r.limitCategory.length || r.limitCategory.some((t) => tags.value.includes(t))) &&
        !r.excludeCategory.some((t) => tags.value.includes(t))
      : true
    return { id, name: r.name, attr: Object.keys(r.attrs)[0] ?? '', fits }
  }),
)

/** 当前配置，喂给校验器 */
const draft = computed(() => {
  const enh = {}
  const r = enhanceRules.value[String(enhanceSid.value)]
  if (enhanceSid.value && r) {
    enh[String(enhanceSid.value)] = Object.fromEntries(
      enhanceEntries.value.map((e) => [e.attr, [e.slot.mul, e.slot.add]]),
    )
  }
  return { sid: weaponSid.value ?? 0, inscriptions: [...picked.value], enhance: enh }
})
const issues = computed(() => validateStoreWeapon(rules.value, draft.value))
const errors = computed(() => issues.value.filter((i) => i.level === 'error'))
const warns = computed(() => issues.value.filter((i) => i.level === 'warn'))

const slotTaken = computed(
  () => props.slot === null && props.usedSlots.includes(slotNo.value),
)

function fillBest() {
  // 按适配 + 权重挑满 6 条，双子和专属按上限收着
  const pool = inscriptions.value
    .filter((i) => i.weight > 0)
    .sort((a, b) => b.weight - a.weight)
  const out = []
  let g = 0
  let e = 0
  for (const i of pool) {
    if (out.length >= maxInscription.value) break
    if (!weapon.value) break
    if (!inscriptionFits(inscRules.value[i.idText], weapon.value.id, tags.value, out)) continue
    if (i.type === 3 && g >= geminiMax.value) continue
    if (i.type === 4 && e >= exclusiveMax.value) continue
    if (i.type === 3) g++
    if (i.type === 4) e++
    out.push(i.id)
  }
  picked.value = out
}

function submit() {
  emit('save', { slot: slotNo.value, ...draft.value })
}

const STEPS = [
  { id: 'weapon', label: '1 · 武器' },
  { id: 'inscription', label: '2 · 铭刻' },
  { id: 'enhance', label: '3 · 强化' },
]
</script>

<template>
  <Modal
    :title="slot === null ? '新增仓库武器' : `编辑槽位 ${slot}`"
    width="min(1080px, 94vw)"
    @close="$emit('close')"
  >
    <Callout tone="warn" title="游戏读档时会真的校验">
      <code class="mono">LoadEquip</code> 会先跑 <code class="mono">CheckWeapon</code>：
      武器不在投放池 → <strong>整条记录丢掉</strong>；铭刻超 {{ maxInscription }} 个、
      双子超 {{ geminiMax }} 个或专属超 {{ exclusiveMax }} 个 → <strong>铭刻全清</strong>；
      强化数值越界 → <strong>那个强化丢掉</strong>。下面标红的都是这类硬错误。
    </Callout>

    <div class="head">
      <label class="slot">
        槽位
        <input v-model.number="slotNo" class="control" type="number" min="1" :disabled="slot !== null" />
      </label>
      <span v-if="slotTaken" class="tag tag-cinnabar">槽位 {{ slotNo }} 已被占用</span>
      <span class="sum">
        <span class="mono">{{ weapon ? weapon.name : '未选武器' }}</span>
        · 铭刻 {{ picked.length }}/{{ maxInscription }}
        · 双子 {{ geminiCount }}/{{ geminiMax }}
        · 专属 {{ exclusiveCount }}/{{ exclusiveMax }}
        · {{ enhanceSid ? enhanceRules[String(enhanceSid)]?.name : '无强化' }}
      </span>
    </div>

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

    <template v-if="step === 'weapon'">
      <DataTable
        v-model="weaponSid"
        :items="weapons"
        :page-size="9"
        :columns="[
          { key: 'idText', label: 'SID', width: '74px', mono: true, tone: 'gold' },
          { key: 'name', label: '名称', width: '150px' },
          { key: 'category', label: '类别', width: '86px', tone: 'dim' },
          { key: 'usable', label: '入库', width: '82px' },
          { key: 'tagText', label: '分类标签', width: '110px', mono: true, tone: 'dim' },
          { key: 'desc', label: '描述' },
        ]"
        :filters="[
          {
            key: 'usable',
            label: '入库',
            options: [
              { value: '可入库', label: '可入库' },
              { value: '不可入库', label: '不可入库' },
            ],
          },
        ]"
      >
        <template #cell-usable="{ row }">
          <span class="tag" :class="row.usable === '可入库' ? 'tag-celadon' : 'tag-cinnabar'">
            {{ row.usable }}{{ row.why ? `·${row.why}` : '' }}
          </span>
        </template>
      </DataTable>
      <p class="hint">
        「分类标签」就是 <code class="mono">m_ClassifyTag</code>，铭刻的限制和排斥比对的正是它。
        投放池有 116 条武器记录，其中只有 73 条可投放。
      </p>
    </template>

    <template v-else-if="step === 'inscription'">
      <div class="bar">
        <button class="btn btn-sm" type="button" :disabled="!weapon" @click="fillBest">
          按权重自动填满
        </button>
        <button class="btn btn-ghost btn-sm" type="button" @click="picked = []">清空</button>
        <span class="hint">
          点表格切换选中；顺序就是装配顺序，铭刻互斥按这个顺序判定
        </span>
      </div>
      <ul v-if="chosen.length" class="chips">
        <li
          v-for="(i, n) in chosen"
          :key="i.id"
          class="tag"
          :class="i.fit === '可装' ? 'tag-gold' : 'tag-cinnabar'"
        >
          {{ n + 1 }}. {{ i.id }} {{ i.name }}
          <button class="chip-x" type="button" @click="picked = picked.filter((x) => x !== i.id)">
            ×
          </button>
        </li>
      </ul>
      <DataTable
        v-model="picked"
        multiple
        :items="inscriptions"
        :page-size="9"
        :columns="[
          { key: 'idText', label: 'SID', width: '74px', mono: true, tone: 'gold' },
          { key: 'name', label: '名称', width: '140px' },
          { key: 'typeName', label: '类型', width: '62px' },
          { key: 'fit', label: '适配', width: '76px' },
          { key: 'weight', label: '权重', width: '56px', mono: true, tone: 'dim' },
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
    </template>

    <template v-else>
      <FieldRow
        label="强化模组"
        raw-key="Com.Enhance.EH"
        type="dict"
        desc="一把武器只能有一个强化模组（MAX_ENHANCE_NUM = 1）。"
      >
        <select v-model.number="enhanceSid" class="control">
          <option :value="0">不装强化</option>
          <option v-for="o in enhanceOptions" :key="o.id" :value="o.id">
            {{ o.id }} · {{ o.name }} ({{ o.attr }}){{ o.fits ? '' : ' — 不匹配' }}
          </option>
        </select>
      </FieldRow>

      <template v-for="e in enhanceEntries" :key="e.attr">
        <FieldRow
          :label="`${e.attr} · 倍率`"
          raw-key="value[0]"
          type="int"
          :desc="
            e.range[0] === e.range[1]
              ? `这个模组不吃倍率（区间 ${e.range[0]}/${e.range[1]}），值填在下面的加值里。`
              : `游戏要求 [${e.range[0]}, ${e.range[1]}]，越界会让 CheckEnhance 把整个强化丢掉。`
          "
        >
          <input
            v-model.number="e.slot.mul"
            class="control"
            type="number"
            :step="100"
            :disabled="e.range[0] === e.range[1] && e.range[0] === 0"
            @blur="e.slot.mul = roundEnhanceMul(e.slot.mul)"
          />
        </FieldRow>
        <FieldRow
          :label="`${e.attr} · 加值`"
          raw-key="value[1]"
          type="int"
          :desc="
            e.range[2] === e.range[3]
              ? `这个模组不吃加值（区间 ${e.range[2]}/${e.range[3]}）。`
              : `游戏要求 [${e.range[2]}, ${e.range[3]}]。`
          "
        >
          <input
            v-model.number="e.slot.add"
            class="control"
            type="number"
            :disabled="e.range[2] === e.range[3] && e.range[2] === 0"
          />
        </FieldRow>
      </template>
      <p v-if="!enhanceSid" class="hint">不装强化。存进去就是 <code class="mono">EH: {}</code>。</p>
    </template>

    <div v-if="issues.length" class="issues">
      <p v-for="(i, n) in errors" :key="`e${n}`" class="issue err">{{ i.message }}</p>
      <p v-for="(i, n) in warns" :key="`w${n}`" class="issue warn">{{ i.message }}</p>
    </div>
    <p v-else-if="weaponSid" class="issue ok">全部通过游戏的 CheckWeapon 校验。</p>

    <template #footer>
      <button class="btn" type="button" @click="$emit('close')">取消</button>
      <button
        class="btn btn-primary"
        type="button"
        :disabled="!weaponSid || slotTaken"
        @click="submit"
      >
        {{ errors.length ? `仍然写入（有 ${errors.length} 处会被游戏丢掉）` : '写入槽位' }}
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.slot {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--rice-300);
}
.slot .control {
  width: 82px;
}
.sum {
  margin-left: auto;
  font-size: 12px;
  color: var(--ink-400);
}
.sum .mono {
  color: var(--rice-100);
}
.steps {
  display: flex;
  gap: 2px;
  padding: 2px;
  background: var(--lacquer-900);
  border: 1px solid var(--lacquer-550);
  border-radius: var(--r-sm);
  align-self: flex-start;
  margin-bottom: 12px;
  width: fit-content;
}
.step {
  padding: 5px 18px;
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
.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.chips {
  list-style: none;
  margin: 0 0 10px;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.chip-x {
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
  padding: 0 0 0 4px;
  font-size: 13px;
  line-height: 1;
}
.issues {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 12px;
}
.issue {
  margin: 0;
  font-size: 12px;
  padding: 7px 10px;
  border-radius: var(--r-sm);
  line-height: 1.55;
}
.issue.err {
  background: var(--cinnabar-wash);
  border-left: 2px solid var(--cinnabar);
  color: var(--cinnabar-bright);
}
.issue.warn {
  background: var(--amber-wash);
  border-left: 2px solid var(--amber);
  color: var(--amber);
}
.issue.ok {
  margin-top: 12px;
  background: var(--celadon-wash);
  border-left: 2px solid var(--celadon);
  color: var(--celadon-bright);
}
code {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gold-bright);
}
</style>
