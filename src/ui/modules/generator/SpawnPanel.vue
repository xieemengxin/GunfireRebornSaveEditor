<script setup>
import { computed, reactive, ref } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import FieldRow from '@/ui/components/FieldRow.vue'
import SelectedList from '@/ui/components/SelectedList.vue'
import Callout from '@/ui/components/Callout.vue'
import { catalog, heroId, rules } from '@/ui/state'
import {
  aiLevels,
  aiMethods,
  aiVaryingParams,
  decodeFightType,
  resolveAiConfig,
} from '@/data/gameRules'
import { emitSpawn } from '@/core/codegen/emitters'
import { useLiveScript } from './useLiveScript'

const emit = defineEmits(['script'])

const mode = ref('spawn')
const picked = ref([])
const cfgs = reactive({})
const clearFirst = ref(false)
const killScope = ref('all')
const killSid = ref(null)
/* 默认值：半径 5 米够散开，等级增量 0 就是跟当前关卡同级 */
const bulk = reactive({ count: 5, radius: 5, grade: 0 })

/* AI。默认档 2 = 中距离·强，就是游戏各处调用点用的那一档 */
const useAi = ref(true)
const ai = reactive({ level: 2, aggressive: false, methods: [] })
const showAiParams = ref(false)
const aiOverride = reactive({})

const levels = computed(() => aiLevels(rules.value))
const methods = computed(() => aiMethods(rules.value))
const aiMethodMask = computed(() => ai.methods.reduce((n, v) => n | v, 0))
const labelOf = computed(() => rules.value?.ai?.label ?? {})
const timeParams = computed(() => rules.value?.ai?.timeParam ?? [])
const levelLabels = computed(() =>
  Object.fromEntries(levels.value.map((l) => [String(l.value), l.label])),
)

/** 换档位真正会变的参数——告诉用户"调这个到底改了什么" */
const varying = computed(() => aiVaryingParams(rules.value, ai.aggressive))

/** 当前配置算出来的最终 AI 字典，UI 上直接摊开给用户看 */
const resolvedAi = computed(() =>
  resolveAiConfig(rules.value, ai.level, aiMethodMask.value, ai.aggressive, cleanOverride.value),
)
const cleanOverride = computed(() => {
  const out = {}
  for (const [k, v] of Object.entries(aiOverride)) {
    if (v !== '' && v !== null && Number.isFinite(Number(v))) out[k] = Number(v)
  }
  return out
})
/** 摊开时按「会随档位变的排前面」排序 */
const resolvedRows = computed(() =>
  Object.entries(resolvedAi.value)
    .filter(([k]) => k !== 'AIParamLv' && k !== 'AIMethod')
    .map(([k, v]) => ({
      key: k,
      label: labelOf.value[k] ?? '',
      value: v,
      varies: varying.value.includes(k),
      isTime: timeParams.value.includes(k),
      overridden: k in cleanOverride.value,
    }))
    .sort((a, b) => Number(b.varies) - Number(a.varies) || a.key.localeCompare(b.key)),
)
function resetOverride() {
  for (const k of Object.keys(aiOverride)) delete aiOverride[k]
}

const monsters = computed(() =>
  (catalog.value?.monsters ?? []).map((m) => {
    const k = decodeFightType(rules.value, m.fightType ?? 0)
    return {
      ...m,
      kind: k.kind,
      classifyName: k.classifyName,
      desc: `战场 ${m.scene} · ${k.classifyName}`,
    }
  }),
)

const battlefields = computed(() => {
  const s = new Set(monsters.value.map((m) => m.scene))
  return [...s].sort().map((v) => ({ value: v, label: `战场 ${v}` }))
})
const classifies = computed(() => {
  const s = new Set(monsters.value.map((m) => m.classifyName))
  return [...s].sort().map((v) => ({ value: v, label: v }))
})

const chosen = computed(() =>
  picked.value.map((id) => monsters.value.find((m) => m.id === id)).filter(Boolean),
)

function cfg(m) {
  if (!cfgs[m.id]) {
    cfgs[m.id] = {
      // BOSS 默认只刷一只——刷多只会把过关判定搞崩
      count: m.kind === 'BOSS' ? 1 : bulk.count,
      radius: bulk.radius,
      grade: bulk.grade,
      aiLevel: null, // null = 跟随全局
    }
  }
  return cfgs[m.id]
}
function applyBulk() {
  for (const m of chosen.value) {
    const c = cfg(m)
    c.count = m.kind === 'BOSS' ? Math.min(bulk.count, 1) : bulk.count
    c.radius = bulk.radius
    c.grade = bulk.grade
  }
}

/** 选了跨战场的怪时提前提醒 —— 生成器也会报，但这里更显眼 */
const usedFields = computed(() => [...new Set(chosen.value.map((m) => m.scene))])

useLiveScript(emit, () =>
  emitSpawn({
    heroId: heroId.value,
    clearOnly: mode.value === 'clear',
    clearFirst: clearFirst.value,
    killSid: killScope.value === 'one' ? (killSid.value ?? 0) : 0,
    monsters:
      mode.value === 'clear'
        ? []
        : chosen.value.map((m) => ({
            id: m.id,
            name: m.name,
            battlefield: m.scene,
            classifyName: m.classifyName,
            kind: m.kind,
            count: cfg(m).count,
            grade: cfg(m).grade,
            radius: cfg(m).radius,
            aiLevel: cfg(m).aiLevel,
          })),
    useAi: useAi.value,
    ai: {
      level: ai.level,
      method: aiMethodMask.value,
      aggressive: ai.aggressive,
      override: cleanOverride.value,
      levelLabels: levelLabels.value,
      timeParams: timeParams.value,
    },
  }),
)
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>刷怪</h3>
      <span class="sec-api mono">Utils.spawnMonsters · killAllMonsters</span>
    </div>

    <Callout tone="warn" title="怪物是按战场配置的">
      <code class="mono">m_ResMgr.CreateMonster</code> 会先
      <code class="mono">GetMonsterData(SID)</code>，当前战场没配这个怪就直接报
      「战场X未配置怪物」并返回 None。所以一次只能刷同一个战场的怪，
      而且要在那个战场里才有效。569 个怪物分布在 5 个战场。
    </Callout>

    <nav class="steps">
      <button type="button" :class="['step', { on: mode === 'spawn' }]" @click="mode = 'spawn'">
        刷怪
      </button>
      <button type="button" :class="['step', { on: mode === 'clear' }]" @click="mode = 'clear'">
        清场
      </button>
    </nav>

    <template v-if="mode === 'clear'">
      <Callout tone="info" title="清场能解卡门">
        走的是 <code class="mono">Die()</code>，会正常发
        <code class="mono">MSG_WAR_DIE</code>，所以「杀光房间里的怪才开门」这类
        <code class="mono">CKillGroupTrigger</code> 会跟着触发。卡在某个房间进不去时可以用它解。
      </Callout>
      <section class="panel panel-pad">
        <FieldRow
          label="清场范围"
          raw-key="iMonsterSID"
          type="int"
          desc="全清，或者只杀指定 SID 的那一种。"
        >
          <select v-model="killScope" class="control">
            <option value="all">全清</option>
            <option value="one">只杀指定怪物</option>
          </select>
        </FieldRow>
        <FieldRow
          v-if="killScope === 'one'"
          label="目标怪物"
          raw-key="SID"
          type="int"
          desc="只有场上确实存在这个 SID 才会有效果。"
        >
          <select v-model.number="killSid" class="control">
            <option :value="null">选择怪物</option>
            <option v-for="m in monsters" :key="m.id" :value="m.id">
              {{ m.id }} · {{ m.name }}
            </option>
          </select>
        </FieldRow>
      </section>
    </template>

    <template v-else>
      <section class="panel panel-pad">
        <p class="sub">批量默认值</p>
        <div class="bulk">
          <label>
            <span class="hint">数量</span>
            <input v-model.number="bulk.count" class="control n" type="number" min="1" max="50" />
          </label>
          <label>
            <span class="hint">半径 (米)</span>
            <input v-model.number="bulk.radius" class="control n" type="number" min="1" max="30" />
          </label>
          <label>
            <span class="hint">等级增量</span>
            <input v-model.number="bulk.grade" class="control n" type="number" min="0" />
          </label>
          <button class="btn btn-sm" type="button" @click="applyBulk">应用到已选</button>
          <label class="chk">
            <input v-model="clearFirst" type="checkbox" />
            先清场再刷
          </label>
        </div>
        <p class="hint note">
          等级是<strong>增量</strong>不是绝对值：<code class="mono">CreateMonster</code> 里
          <code class="mono">iGrade += GetMonsterBaseGrade(iScene)</code>，
          所以 0 就是跟当前关卡同级，正数才是加强。怪物会均匀铺在玩家周围的圆周上，
          落点先经 <code class="mono">Scene_GetSpace</code> 校正到站得住的位置。
        </p>
      </section>

      <section class="panel panel-pad">
        <p class="sub">
          AI 强度
          <label class="chk">
            <input v-model="useAi" type="checkbox" />
            配置 AI（关掉就走怪物自己的默认行为）
          </label>
        </p>

        <template v-if="useAi">
          <FieldRow
            label="强度档位"
            raw-key="AIParamLv"
            type="int"
            desc="档位名是「距离档 × 强度档」两维合一。2（中距离·强）是游戏十几处调用点用的默认值。"
            impact="强度这维只体现为 DodgeMaxTimes（闪避次数 强 2 / 弱 1），距离这维体现为 NearDis。"
          >
            <select v-model.number="ai.level" class="control">
              <option v-for="l in levels" :key="l.value" :value="l.value">
                {{ l.value }} · {{ l.label }}
              </option>
            </select>
          </FieldRow>

          <FieldRow
            label="叠加行为参数表"
            raw-key="MONSTERAI_TYPE_DEFAULT"
            type="bool"
            desc="再合并一层默认行为表：游击间隔、游击概率、模糊攻击间隔、远程走位半径都跟着档位变。"
            impact="怪会明显更活跃。游戏自己在这些调用点没叠这一层，属于加料。"
          >
            <input v-model="ai.aggressive" type="checkbox" />
          </FieldRow>

          <FieldRow
            label="行为开关"
            raw-key="AIMethod"
            type="int"
            :desc="`MONSTERAI_TYPE_* 的位掩码，当前值 ${aiMethodMask}。`"
            impact="不勾就是 0（默认行为）。"
          >
            <div class="methods">
              <label v-for="m in methods" :key="m.value">
                <input v-model="ai.methods" type="checkbox" :value="m.value" />
                {{ m.label }}
              </label>
            </div>
          </FieldRow>

          <div class="ai-preview">
            <button class="btn btn-sm" type="button" @click="showAiParams = !showAiParams">
              {{ showAiParams ? '收起' : '展开' }}最终参数（{{ resolvedRows.length }} 项）
            </button>
            <button
              v-if="Object.keys(cleanOverride).length"
              class="btn btn-ghost btn-sm"
              type="button"
              @click="resetOverride"
            >
              清除 {{ Object.keys(cleanOverride).length }} 项覆盖
            </button>
            <span class="hint">
              带 <span class="tag tag-amber">随档位变</span> 的才是这个档位真正改到的东西
            </span>
          </div>

          <table v-show="showAiParams" class="aitable">
            <thead>
              <tr>
                <th>参数</th>
                <th>中文名</th>
                <th style="width: 120px">当前值</th>
                <th style="width: 130px">覆盖为</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in resolvedRows" :key="r.key" :class="{ vary: r.varies }">
                <td class="mono k">
                  {{ r.key }}
                  <span v-if="r.varies" class="tag tag-amber">随档位变</span>
                  <span v-if="r.isTime" class="tag tag-muted">时间</span>
                </td>
                <td class="cn">{{ r.label || '—' }}</td>
                <td class="mono v" :class="{ ov: r.overridden }">{{ JSON.stringify(r.value) }}</td>
                <td>
                  <input
                    v-model="aiOverride[r.key]"
                    class="control ov-in"
                    type="number"
                    placeholder="不改"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </template>
      </section>

      <DataTable
        v-model="picked"
        multiple
        :items="monsters"
        :page-size="14"
        :columns="[
          { key: 'idText', label: 'SID', width: '80px', mono: true, tone: 'gold' },
          { key: 'name', label: '名称', width: '170px' },
          { key: 'kind', label: '类型', width: '64px' },
          { key: 'classifyName', label: '分类', width: '90px', tone: 'dim' },
          { key: 'scene', label: '战场', width: '68px', mono: true, tone: 'dim' },
          { key: 'dataSID', label: 'DataSID', width: '78px', mono: true, tone: 'dim' },
        ]"
        :search-keys="['name', 'idText', 'classifyName']"
        :filters="[
          { key: 'scene', label: '战场', options: battlefields },
          {
            key: 'kind',
            label: '类型',
            options: [
              { value: '普通', label: '普通' },
              { value: '精英', label: '精英' },
              { value: 'BOSS', label: 'BOSS' },
            ],
          },
          { key: 'classifyName', label: '分类', options: classifies },
        ]"
      >
        <template #cell-kind="{ row }">
          <span
            class="tag"
            :class="row.kind === 'BOSS' ? 'tag-cinnabar' : row.kind === '精英' ? 'tag-amber' : 'tag-muted'"
          >
            {{ row.kind }}
          </span>
        </template>
      </DataTable>

      <section class="panel panel-pad">
        <p class="sub">
          已选 {{ chosen.length }} 种
          <span v-if="usedFields.length > 1" class="tag tag-cinnabar">
            跨了 {{ usedFields.length }} 个战场，刷不出来
          </span>
          <span v-else-if="usedFields.length === 1" class="tag tag-celadon">
            战场 {{ usedFields[0] }}
          </span>
        </p>
        <SelectedList
          :items="chosen"
          empty-text="还没选怪。上面表格点一行就是选中。"
          @remove="(m) => (picked = picked.filter((x) => x !== m.id))"
        >
          <template #default="{ item }">
            <label>
              数量
              <input
                v-model.number="cfg(item).count"
                class="control"
                type="number"
                min="1"
                max="50"
              />
            </label>
            <label>
              半径
              <input v-model.number="cfg(item).radius" class="control" type="number" min="1" max="30" />
            </label>
            <label>
              等级+
              <input v-model.number="cfg(item).grade" class="control" type="number" min="0" />
            </label>
            <label v-if="useAi">
              AI
              <select class="control" :value="cfg(item).aiLevel ?? ''" @change="cfg(item).aiLevel = $event.target.value === '' ? null : Number($event.target.value)">
                <option value="">跟随全局</option>
                <option v-for="l in levels" :key="l.value" :value="l.value">{{ l.label }}</option>
              </select>
            </label>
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
.sub {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--gold);
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 10px;
}
.bulk {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}
.bulk label {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.bulk .n {
  width: 92px;
}
.chk {
  flex-direction: row !important;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--rice-300);
  cursor: pointer;
}
.chk input {
  accent-color: var(--cinnabar);
  width: 15px;
  height: 15px;
}
.note {
  margin: 10px 0 0;
  max-width: 76ch;
}
.methods {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.methods label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--rice-300);
  cursor: pointer;
  white-space: nowrap;
}
.methods input {
  accent-color: var(--cinnabar);
  width: 14px;
  height: 14px;
}
.ai-preview {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  flex-wrap: wrap;
}
.aitable {
  width: 100%;
  border-collapse: collapse;
  font-size: 11.5px;
  margin-top: 8px;
}
.aitable th {
  text-align: left;
  padding: 4px 8px;
  border-bottom: 1px solid var(--lacquer-550);
  color: var(--ink-400);
  font-size: 10.5px;
  letter-spacing: 0.1em;
  font-family: var(--font-mono);
  font-weight: 500;
}
.aitable td {
  padding: 3px 8px;
  border-bottom: 1px solid var(--lacquer-700);
  vertical-align: middle;
}
.aitable tr.vary .k {
  color: var(--gold-bright);
}
.aitable .k {
  color: var(--gold-dim);
  display: flex;
  align-items: center;
  gap: 6px;
}
.aitable .cn {
  color: var(--rice-300);
}
.aitable .v {
  color: var(--rice-200);
}
.aitable .v.ov {
  color: var(--cinnabar-bright);
}
.ov-in {
  padding: 2px 6px;
  font-size: 11px;
}
code {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gold-bright);
}
</style>
