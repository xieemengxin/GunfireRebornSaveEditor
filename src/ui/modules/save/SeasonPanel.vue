<script setup>
import { computed, ref } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import FieldRow from '@/ui/components/FieldRow.vue'
import Callout from '@/ui/components/Callout.vue'
import PlanDialog from './PlanDialog.vue'
import ValueEditor from './ValueEditor.vue'
import { archive, revision, touch } from './store'
import { catalog, toast } from '@/ui/state'
import { PyDict, PyTuple } from '@/core/marshal/types'
import { SEASON_REWARD_FIELDS, SEASON_TASK_FIELDS, seasonFieldsFor } from '@/core/save/schema'
import {
  newSeasonReward,
  newSeasonTask,
  planClaimRewards,
  planCompleteTasks,
  planResetTasks,
  planSetSeasonLevel,
  seasonKey,
} from '@/core/save/ops'

const season = ref(Number(localStorage.getItem('gmpro.season') || 6))
const tab = ref('progress')
const plan = ref(null)
const targetLevel = ref(100)
const targetExp = ref(0)
const pickedTasks = ref([])

const seasons = computed(() => (catalog.value?.seasons ?? []).filter((s) => s.season > 0))
const meta = computed(() => seasons.value.find((s) => s.season === season.value) ?? null)
const accountId = computed(() => archive.value?.accountId ?? '0')
const key = computed(() => seasonKey(season.value, accountId.value))

function setSeason(v) {
  season.value = Number(v)
  localStorage.setItem('gmpro.season', String(season.value))
  pickedTasks.value = []
}

const rewardNode = computed(() => {
  revision.value
  const d = archive.value?.root?.getPath(['其他3', 'SeasonReward'])
  if (!(d instanceof PyDict)) return null
  const v = d.get(key.value)
  return v instanceof PyDict ? v : null
})

const taskNode = computed(() => {
  revision.value
  const d = archive.value?.root?.getPath(['其他3', 'SeasonTask'])
  if (!(d instanceof PyDict)) return null
  const v = d.get(key.value)
  return v instanceof PyDict ? v : null
})

const talentNode = computed(() => {
  revision.value
  const d = archive.value?.root?.getPath(['其他3', 'SeasonTalent'])
  if (!(d instanceof PyDict)) return null
  const v = d.get(key.value)
  return v instanceof PyDict ? v : null
})

/** 存档里这个赛季实际存在的字段，和 schema 声明取交集——这是老版本写错键的根因 */
const rewardFields = computed(() => {
  const cap = meta.value?.maxLevel ?? 999
  const declared = seasonFieldsFor(SEASON_REWARD_FIELDS, season.value).map((f) =>
    // 等级类字段的上限来自 SeasonData.MaxLevel，各赛季不一样（S6 是 65000）
    f.key === 'SG' || f.key === 'RG'
      ? { ...f, editor: { ...f.editor, max: cap }, desc: `${f.desc.replace(/。$/, '')}。本赛季上限 ${cap}。` }
      : f,
  )
  if (!rewardNode.value) return declared
  const present = new Set(rewardNode.value.keys().map(String))
  return declared.map((f) => ({ ...f, present: present.has(f.key) }))
})

const extraKeys = computed(() => {
  if (!rewardNode.value) return []
  const declared = new Set(SEASON_REWARD_FIELDS.map((f) => f.key))
  return rewardNode.value.keys().filter((k) => !declared.has(String(k)))
})

const taskCatalog = computed(() => catalog.value?.seasonTasks?.[season.value] ?? [])
const rewardCatalog = computed(() => catalog.value?.seasonRewards?.[season.value] ?? [])

const claimedSet = computed(() => {
  revision.value
  const rc = rewardNode.value?.get('RC')
  const set = new Set()
  if (rc instanceof PyDict) for (const k of rc.keys()) set.add(Number(k))
  return set
})

const currentLevel = computed(() => {
  revision.value
  return Number(rewardNode.value?.get('SG') ?? 0)
})

const rewardRows = computed(() =>
  rewardCatalog.value.map((r) => ({
    id: r.id,
    idText: r.idText,
    name: r.awards.map((a) => `${a.typeLabel}${a.num > 1 ? ` ×${a.num}` : ''}`).join(' + ') || r.name,
    level: r.level,
    desc: r.awards.map((a) => `${a.typeLabel} SID ${a.sid} ×${a.num}`).join('，'),
    state: claimedSet.value.has(r.id) ? '已领取' : currentLevel.value >= r.level ? '可领取' : '等级不够',
  })),
)
const pickedRewards = ref([])

const doneMap = computed(() => {
  revision.value
  const dt = taskNode.value?.get('DT')
  const m = new Map()
  if (dt instanceof PyDict) for (const [k, v] of dt.entries()) m.set(Number(k), Number(v))
  return m
})
const progressMap = computed(() => {
  revision.value
  const unt = taskNode.value?.get('UNT')
  const m = new Map()
  if (unt instanceof PyDict) for (const [k, v] of unt.entries()) m.set(Number(k), Number(v))
  return m
})

const taskRows = computed(() =>
  taskCatalog.value.map((t) => {
    const done = doneMap.value.has(t.id)
    return {
      id: t.id,
      idText: t.idText,
      name: t.desc,
      desc: t.desc,
      state: done ? '已完成' : progressMap.value.has(t.id) ? '进行中' : '未开始',
      when: done ? new Date(doneMap.value.get(t.id) * 1000).toLocaleString('zh-CN') : '',
      difficulty: t.difficulty,
    }
  }),
)

const doneCount = computed(() => doneMap.value.size)
const claimedCount = computed(() => {
  revision.value
  const rc = rewardNode.value?.get('RC')
  return rc instanceof PyDict ? rc.size : 0
})

function createSeason() {
  const root = archive.value?.root
  if (!root) return
  const rw = root.getPath(['其他3', 'SeasonReward'])
  const tk = root.getPath(['其他3', 'SeasonTask'])
  if (rw instanceof PyDict && !(rw.get(key.value) instanceof PyDict)) {
    rw.set(key.value, newSeasonReward(season.value))
  }
  if (tk instanceof PyDict && !(tk.get(key.value) instanceof PyDict)) {
    tk.set(key.value, newSeasonTask())
  }
  touch()
  toast(`已为第 ${season.value} 赛季建好数据结构`, 'ok')
}

function applyLevel() {
  plan.value = planSetSeasonLevel(
    archive.value.root,
    accountId.value,
    season.value,
    targetLevel.value,
    targetExp.value,
    meta.value?.maxLevel ?? 999,
  )
}
function maxLevel() {
  targetLevel.value = meta.value?.maxLevel ?? 999
  applyLevel()
}
function completePicked() {
  plan.value = planCompleteTasks(
    archive.value.root,
    accountId.value,
    season.value,
    pickedTasks.value.length ? pickedTasks.value : taskCatalog.value.map((t) => t.id),
    Math.floor(Date.now() / 1000),
  )
}
function resetTasks() {
  plan.value = planResetTasks(archive.value.root, accountId.value, season.value)
}
function claimAll() {
  const ids = rewardCatalog.value.length
    ? rewardCatalog.value.map((r) => r.id)
    : taskCatalog.value.map((t) => t.id)
  plan.value = planClaimRewards(archive.value.root, accountId.value, season.value, ids, true)
}
function claimPicked(claimed) {
  const ids = pickedRewards.value.length ? [...pickedRewards.value] : rewardCatalog.value.map((r) => r.id)
  plan.value = planClaimRewards(archive.value.root, accountId.value, season.value, ids, claimed)
}
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>赛季</h3>
      <span class="sec-api mono">其他3.SeasonReward · SeasonTask · SeasonTalent</span>
    </div>

    <Callout tone="info" title="赛季数据的键是元组">
      每个赛季的数据挂在 <code class="mono">({{ season }}, {{ accountId }})</code> 这个
      <strong>(赛季号, 账号ID) 元组键</strong>下。工具直接用元组定位，不是拿字符串去猜。
      另外各赛季的字段集并不一样——下面只显示这个赛季真实存在的字段。
    </Callout>

    <div class="picker">
      <select class="control season-sel" :value="season" @change="setSeason($event.target.value)">
        <option v-for="s in seasons" :key="s.season" :value="s.season">
          S{{ s.season }} · {{ s.name }}
        </option>
      </select>
      <span v-if="meta" class="tag tag-gold">等级上限 {{ meta.maxLevel }}</span>
      <span class="tag" :class="rewardNode ? 'tag-celadon' : 'tag-muted'">
        {{ rewardNode ? '有奖励数据' : '无奖励数据' }}
      </span>
      <span class="tag" :class="taskNode ? 'tag-celadon' : 'tag-muted'">
        {{ taskNode ? `已完成 ${doneCount} 个任务` : '无任务数据' }}
      </span>
      <button v-if="!rewardNode || !taskNode" class="btn btn-sm" type="button" @click="createSeason">
        建立该赛季数据
      </button>
    </div>

    <p v-if="meta" class="hint desc">{{ meta.desc }}</p>

    <nav class="steps">
      <button type="button" :class="['step', { on: tab === 'progress' }]" @click="tab = 'progress'">
        进度与奖励
      </button>
      <button type="button" :class="['step', { on: tab === 'tasks' }]" @click="tab = 'tasks'">
        任务 {{ doneCount ? `(${doneCount})` : '' }}
      </button>
      <button type="button" :class="['step', { on: tab === 'talent' }]" @click="tab = 'talent'">
        赛季天赋
      </button>
    </nav>

    <template v-if="tab === 'progress'">
      <section v-if="rewardNode" class="panel panel-pad">
        <p class="sub">赛季进度</p>
        <FieldRow
          v-for="f in rewardFields"
          :key="f.key"
          :label="f.label"
          :raw-key="f.key"
          :type="f.present === false ? '不存在' : ''"
          :desc="f.desc"
        >
          <ValueEditor :parent="rewardNode" :field-key="f.key" :editor="f.editor" />
        </FieldRow>

        <template v-if="extraKeys.length">
          <p class="sub extra">存档里还有这些未收录的键</p>
          <FieldRow
            v-for="k in extraKeys"
            :key="String(k)"
            :label="String(k)"
            :raw-key="k"
            desc="本工具还没为它写说明，可以在「原始数据树」里查看和修改。"
          >
            <ValueEditor :parent="rewardNode" :field-key="k" :editor="{ kind: 'readonly' }" />
          </FieldRow>
        </template>
      </section>
      <Callout v-else tone="warn">
        存档里没有第 {{ season }} 赛季的奖励数据。点上面的「建立该赛季数据」会按该赛季的字段集造一条空记录
        （S1/S2 只有 RC/SG/CE，S3 起多 SGC/RG，S6 起多 SSG）。
      </Callout>

      <section class="panel panel-pad">
        <p class="sub">快速操作</p>
        <div class="quick">
          <label>
            <span class="hint">目标等级</span>
            <input v-model.number="targetLevel" class="control q-n" type="number" min="0" />
          </label>
          <label>
            <span class="hint">当前经验</span>
            <input v-model.number="targetExp" class="control q-n" type="number" min="0" />
          </label>
          <button class="btn btn-sm" type="button" @click="applyLevel">设置等级</button>
          <button class="btn btn-sm" type="button" @click="maxLevel">
            拉到上限 {{ meta?.maxLevel ?? 999 }}
          </button>
          <button class="btn btn-sm" type="button" @click="claimAll">
            全部奖励标记为已领（当前 {{ claimedCount }} 条）
          </button>
        </div>
        <p class="hint note">
          老版本这里写死「满级 300」。真实上限在 <code class="mono">SeasonData.MaxLevel</code>：
          S1/S2 是 999，S3 起是 65000。按钮读的是这个值。
        </p>
      </section>

      <section>
        <p class="sub">
          赛季奖励
          <span class="sub-note mono">
            {{ rewardRows.filter((r) => r.state === '已领取').length }} / {{ rewardRows.length }} 已领
          </span>
        </p>
        <div class="quick reward-acts">
          <button class="btn btn-sm" type="button" @click="claimPicked(true)">
            {{ pickedRewards.length ? `标记所选 ${pickedRewards.length} 条为已领` : '标记全部为已领' }}
          </button>
          <button class="btn btn-sm" type="button" @click="claimPicked(false)">
            {{ pickedRewards.length ? '取消所选的领取标记' : '取消全部领取标记' }}
          </button>
        </div>
        <DataTable
          v-model="pickedRewards"
          multiple
          :items="rewardRows"
          :page-size="15"
          :columns="[
            { key: 'idText', label: '奖励 ID', width: '82px', mono: true, tone: 'gold' },
            { key: 'level', label: '需要等级', width: '82px', mono: true },
            { key: 'state', label: '状态', width: '82px' },
            { key: 'name', label: '奖励内容', width: '180px' },
            { key: 'desc', label: '明细', tone: 'dim' },
          ]"
          :filters="[
            {
              key: 'state',
              label: '状态',
              options: [
                { value: '已领取', label: '已领取' },
                { value: '可领取', label: '可领取' },
                { value: '等级不够', label: '等级不够' },
              ],
            },
          ]"
          empty-text="这个赛季没有奖励定义（检查 db/Season_Reward1.json / Season_Reward2.json）"
        >
          <template #cell-state="{ row }">
            <span
              class="tag"
              :class="row.state === '已领取' ? 'tag-celadon' : row.state === '可领取' ? 'tag-amber' : 'tag-muted'"
            >
              {{ row.state }}
            </span>
          </template>
        </DataTable>
      </section>
    </template>

    <template v-else-if="tab === 'tasks'">
      <section class="panel panel-pad">
        <p class="sub">任务操作</p>
        <div class="quick">
          <button class="btn btn-sm" type="button" @click="completePicked">
            {{ pickedTasks.length ? `完成所选 ${pickedTasks.length} 个` : `完成全部 ${taskCatalog.length} 个` }}
          </button>
          <button class="btn btn-sm" type="button" @click="resetTasks">清空完成记录</button>
        </div>
        <p class="hint note">
          <code class="mono">DT</code> 存的是「任务 ID → 完成时刻的 Unix 时间戳」，
          <code class="mono">UNT</code> 存的是「任务 ID → 当前进度」。标记完成时会同时把它从 UNT 里移走。
        </p>
      </section>

      <DataTable
        v-model="pickedTasks"
        multiple
        :items="taskRows"
        :page-size="15"
        :columns="[
          { key: 'idText', label: '任务 ID', width: '82px', mono: true, tone: 'gold' },
          { key: 'state', label: '状态', width: '72px' },
          { key: 'desc', label: '任务内容' },
          { key: 'when', label: '完成时间', width: '150px', mono: true, tone: 'dim' },
        ]"
        :filters="[
          {
            key: 'state',
            label: '状态',
            options: [
              { value: '已完成', label: '已完成' },
              { value: '进行中', label: '进行中' },
              { value: '未开始', label: '未开始' },
            ],
          },
        ]"
        empty-text="这个赛季没有任务数据（检查 db/Season{N}_Task.json）"
      >
        <template #cell-state="{ row }">
          <span
            class="tag"
            :class="row.state === '已完成' ? 'tag-celadon' : row.state === '进行中' ? 'tag-amber' : 'tag-muted'"
          >
            {{ row.state }}
          </span>
        </template>
      </DataTable>
    </template>

    <template v-else>
      <section class="panel panel-pad">
        <p class="sub">赛季天赋 · <code class="mono">SeasonTalent[({{ season }}, {{ accountId }})].ST</code></p>
        <template v-if="talentNode">
          <p class="hint">
            <code class="mono">ST</code> 是「天赋 ID → 等级」。共
            {{ (talentNode.get('ST')?.size) ?? 0 }} 条。
          </p>
          <div class="talents">
            <div v-for="[k, v] in (talentNode.get('ST')?.entries() ?? [])" :key="String(k)" class="talent">
              <span class="mono t-id">{{ k }}</span>
              <input
                class="control t-v"
                type="number"
                :value="Number(v)"
                @input="talentNode.get('ST').set(k, Number($event.target.value)); touch()"
              />
            </div>
          </div>
        </template>
        <Callout v-else tone="info">
          这个赛季没有天赋记录。赛季天赋只有 S3–S6 在存档里出现过；没打过的赛季不会有这一条。
        </Callout>
      </section>
    </template>

    <PlanDialog v-if="plan" :plan="plan" @close="plan = null" />
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.picker {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.season-sel {
  width: 230px;
}
.desc {
  margin: -8px 0 0;
  max-width: 74ch;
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
.sub.extra {
  margin-top: 14px;
}
.quick {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
.quick label {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.q-n {
  width: 108px;
}
.note {
  margin: 10px 0 0;
  max-width: 74ch;
}
.sub-note {
  font-size: 11px;
  color: var(--ink-400);
  font-weight: 400;
  margin-left: 8px;
}
.reward-acts {
  margin-bottom: 8px;
}
.talents {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 6px;
  margin-top: 8px;
}
.talent {
  display: flex;
  align-items: center;
  gap: 6px;
}
.t-id {
  color: var(--gold);
  font-size: 11.5px;
  width: 52px;
}
.t-v {
  width: 68px;
}
</style>
