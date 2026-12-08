<script setup>
import { computed, reactive, ref } from 'vue'
import Callout from '@/ui/components/Callout.vue'
import DataTable from '@/ui/components/DataTable.vue'
import PlanDialog from './PlanDialog.vue'
import { archive, revision } from './store'
import { catalog, rules } from '@/ui/state'
import { REWARD_ITEM_LABEL, UNLOCK_TYPE_LABEL } from '@/data/gameRules'
import { PyDict } from '@/core/marshal/types'
import { planUnlockCosmetics, planUnlockDoc, planUnlockHandbook } from '@/core/save/ops'

const plan = ref(null)
const opts = reactive({
  weaponSkin: true,
  emotion: true,
  border: true,
  standbyAction: true,
  replace: false,
  markShopSource: true,
})
const view = ref('weaponSkin')

/* 一键秘卷档：把每条解锁卡在差一步，进游戏边打边掉 */
const doc = reactive({
  legacy: true,
  modern: false,
  // 只装备周目门槛 <= 这个值的；1 = 普通周目就能刷
  maxRoundLimit: 1,
  clearHandbook: false,
})

/** 按周目门槛能装备多少条 */
const armable = computed(() => {
  const all = Object.values(rules.value?.unlockProgress ?? {})
  const hit = all.filter((r) => doc.maxRoundLimit <= 0 || r.roundLimit <= doc.maxRoundLimit)
  const byType = {}
  for (const r of hit) {
    const k = UNLOCK_TYPE_LABEL[r.type] ?? `类型${r.type}`
    byType[k] = (byType[k] ?? 0) + 1
  }
  return { total: all.length, hit: hit.length, byType, skipped: all.length - hit.length }
})

/** 各周目门槛各有多少条 */
const roundBuckets = computed(() => {
  const c = {}
  for (const r of Object.values(rules.value?.unlockProgress ?? {})) {
    c[r.roundLimit] = (c[r.roundLimit] ?? 0) + 1
  }
  return Object.entries(c).sort((a, b) => Number(a[0]) - Number(b[0]))
})

const legacyStat = computed(() => {
  revision.value
  const all = rules.value?.unlockProgress ?? {}
  const node = archive.value?.root?.getPath(['图鉴', 'unlockprogress'])
  const pg = node instanceof PyDict ? node.get('PG') : undefined
  const dn = node instanceof PyDict ? node.get('DN') : undefined
  const byType = {}
  for (const r of Object.values(all)) {
    const k = UNLOCK_TYPE_LABEL[r.type] ?? `类型${r.type}`
    byType[k] = (byType[k] ?? 0) + 1
  }
  return {
    total: Object.keys(all).length,
    done: dn instanceof PyDict ? dn.size : 0,
    progress: pg instanceof PyDict ? pg.size : 0,
    byType,
  }
})

const modernStat = computed(() => {
  revision.value
  const all = rules.value?.newUnlockProgress ?? {}
  const node = archive.value?.root?.getPath(['图鉴', 'newunlockprogress'])
  const pv = node instanceof PyDict ? node.get('PV') : undefined
  const dn = node instanceof PyDict ? node.get('DN') : undefined
  const byType = {}
  for (const r of Object.values(all)) {
    const k = REWARD_ITEM_LABEL[r.itemType] ?? `类型${r.itemType}`
    byType[k] = (byType[k] ?? 0) + 1
  }
  return {
    total: Object.keys(all).length,
    done: dn instanceof PyDict ? dn.size : 0,
    progress: pv instanceof PyDict ? pv.size : 0,
    byType,
  }
})

function openDoc() {
  plan.value = planUnlockDoc(
    archive.value.root,
    {
      unlockProgress: rules.value?.unlockProgress ?? {},
      newUnlockProgress: rules.value?.newUnlockProgress ?? {},
    },
    { ...doc },
  )
}

const acc = computed(() => Number(archive.value?.accountId ?? 0))

const KINDS = [
  {
    id: 'weaponSkin',
    name: '武器皮肤',
    path: () => ['图鉴', 'weaponskincon', acc.value, 'UL'],
    catalog: 'weaponSkins',
  },
  {
    id: 'emotion',
    name: '表情',
    path: () => ['图鉴', 'emotion', 'RD', acc.value, 'RU'],
    catalog: 'emotions',
  },
  { id: 'border', name: '头像框', path: () => ['图鉴', 'cheek', 'RD', acc.value, 'RU'], catalog: 'borders' },
  {
    id: 'standbyAction',
    name: '候场动作',
    path: () => ['图鉴', 'standbyaction', acc.value, 'UL'],
    catalog: 'standbyActions',
  },
]

function nodeFor(kind) {
  revision.value
  const v = archive.value?.root?.getPath(kind.path())
  return v instanceof PyDict ? v : null
}

const stats = computed(() => {
  revision.value
  return KINDS.map((k) => {
    const node = nodeFor(k)
    const total = (catalog.value?.[k.catalog] ?? []).length
    return { ...k, have: node ? node.size : 0, total, exists: !!node }
  })
})

const activeKind = computed(() => KINDS.find((k) => k.id === view.value) ?? KINDS[0])

const rows = computed(() => {
  revision.value
  const node = nodeFor(activeKind.value)
  const list = catalog.value?.[activeKind.value.catalog] ?? []
  return list.map((it) => {
    const v = node?.get(it.id)
    return {
      id: it.id,
      idText: it.idText,
      name: it.name,
      desc: it.desc,
      state: v === undefined ? '未解锁' : '已解锁',
      value: v === undefined ? '—' : String(v),
    }
  })
})

function openUnlock() {
  const kinds = KINDS.filter((k) => opts[k.id]).map((k) => k.id)
  plan.value = planUnlockCosmetics(archive.value.root, archive.value.accountId, catalog.value, {
    kinds,
    replace: opts.replace,
    markShopSource: opts.markShopSource,
  })
}
function openHandbook() {
  plan.value = planUnlockHandbook(archive.value.root, catalog.value, ['sublimation', 'animamodule'])
}
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>图鉴解锁</h3>
      <span class="sec-api mono">图鉴.weaponskincon · emotion · cheek · standbyaction</span>
    </div>

    <Callout tone="danger" title="这里修掉了一个老 bug">
      这些解锁表在游戏里用的是<strong>整数键</strong>（实测 <code class="mono">weaponskincon.UL</code>
      的键是 <code class="mono">1303</code> / <code class="mono">10001</code>）。
      老版本后端写的是 <code class="mono">str(id)</code> 字符串键，游戏按整数查不到，
      于是「一键解锁」提示成功、进游戏却什么都没有。本工具写整数键。
    </Callout>

    <section class="panel panel-pad">
      <p class="sub">外观解锁情况</p>
      <div class="stats">
        <button
          v-for="s in stats"
          :key="s.id"
          type="button"
          :class="['stat', { on: view === s.id }]"
          @click="view = s.id"
        >
          <span class="stat-name">{{ s.name }}</span>
          <span class="stat-num mono">{{ s.have }} <i>/ {{ s.total }}</i></span>
          <span v-if="!s.exists" class="tag tag-muted">无此表</span>
        </button>
      </div>
    </section>

    <section class="panel panel-pad doc">
      <p class="sub">一键秘卷档</p>
      <Callout tone="info" title="把每条解锁都卡在差一步，进游戏边打边掉">
        局内完成解锁时给的是真东西（<code class="mono">cl_progressunlock.AddProgress</code>）：<br />
        <strong>秘卷</strong>直接掉在怪物尸体旁当场捡；<strong>武器</strong>是现造一把，
        等级 <code class="mono">GetWeaponRewardGrade + 1</code>，BOSS 关还再 +1 级、多一条铭刻，
        并且带上 <code class="mono">m_UnlockInscription</code> 指定的优先铭刻。<br />
        所以<strong>不能直接写成目标值</strong>——那样登录时
        <code class="mono">ChangeProgressTarget</code> 会一次性判完成，只点亮图鉴，局内什么都不掉。
      </Callout>
      <Callout tone="warn" title="两条必须知道的机制">
        <code class="mono">GetWarData</code> 只把 <strong>PG 里的</strong>条目带进战斗，
        <code class="mono">DN</code> 里的不会——所以已经解锁过的想重新刷，必须先从 DN 挪出来，
        这个操作<strong>总是会做</strong>。<br />
        它还会按 <code class="mono">iRound &lt; m_RoundLimit</code> 过滤：<template
          v-for="(b, i) in roundBuckets"
          :key="b[0]"
        >{{ i ? '，' : '' }}门槛 {{ b[0] }} 的有 {{ b[1] }} 条</template>。低周目下高门槛的那些根本不会进战斗。
      </Callout>

      <div class="stats">
        <div class="stat stat-static">
          <span class="stat-name">老系统 · 秘卷/武器</span>
          <span class="stat-num mono">{{ legacyStat.done }} <i>/ {{ legacyStat.total }} 已完成</i></span>
          <span class="hint">
            {{ Object.entries(legacyStat.byType).map(([k, v]) => `${k} ${v}`).join(' · ') }}
            ，进行中 {{ legacyStat.progress }}
          </span>
        </div>
        <div class="stat stat-static">
          <span class="stat-name">新系统 · 模组/表情</span>
          <span class="stat-num mono">{{ modernStat.done }} <i>/ {{ modernStat.total }} 已完成</i></span>
          <span class="hint">
            {{ Object.entries(modernStat.byType).map(([k, v]) => `${k} ${v}`).join(' · ') }}
            ，进行中 {{ modernStat.progress }}
          </span>
        </div>
      </div>

      <div class="opts">
        <label>
          <input v-model="doc.legacy" type="checkbox" />
          老系统 · 秘卷 + 武器（{{ armable.total }} 条，秘卷档的正主）
        </label>
        <label>
          <input v-model="doc.modern" type="checkbox" />
          新系统 · 灵魂模组 + 表情（{{ modernStat.total }} 条，只解锁不掉落）
        </label>
      </div>
      <div class="opts opts-2">
        <label class="row">
          <span>只装备周目门槛 ≤</span>
          <select v-model.number="doc.maxRoundLimit" class="control round-sel">
            <option :value="1">1 · 普通</option>
            <option :value="2">2 · 精英</option>
            <option :value="3">3 · 噩梦</option>
            <option :value="0">不筛（全写）</option>
          </select>
          <span class="hint">
            当前能装备 <strong>{{ armable.hit }}</strong> 条（{{
              Object.entries(armable.byType).map(([k, v]) => `${k} ${v}`).join(' · ')
            }}）<template v-if="armable.skipped">，跳过 {{ armable.skipped }} 条</template>
          </span>
        </label>
        <label>
          <input v-model="doc.clearHandbook" type="checkbox" />
          连图鉴收集记录一起清（<code class="mono">relic.I</code> /
          <code class="mono">weapon.I</code> / <code class="mono">KMI</code>）—— 其实不需要
        </label>
      </div>
      <div class="acts">
        <button class="btn btn-primary btn-sm" type="button" @click="openDoc">预览并写入</button>
      </div>
    </section>

    <section class="panel panel-pad">
      <p class="sub">一键解锁外观</p>
      <div class="opts">
        <label v-for="k in KINDS" :key="k.id">
          <input v-model="opts[k.id]" type="checkbox" />
          {{ k.name }}
        </label>
      </div>
      <div class="opts opts-2">
        <label>
          <input v-model="opts.replace" type="checkbox" />
          先清空原表再写（关掉就是增量补齐，更安全）
        </label>
        <label>
          <input v-model="opts.markShopSource" type="checkbox" />
          赛季商店的物品标 <code class="mono">BuyGoods-&lt;商品ID&gt;</code> 来源
        </label>
      </div>
      <div class="acts">
        <button class="btn btn-primary btn-sm" type="button" @click="openUnlock">预览并写入</button>
        <button class="btn btn-sm" type="button" @click="openHandbook">升华 / 灵魂模组拉满</button>
      </div>
      <p class="hint note">
        点下去先看清单，确认了才写。清单会列出每张表的完整路径、条数和值的约定。
      </p>
    </section>

    <DataTable
      :items="rows"
      :model-value="null"
      :page-size="14"
      :columns="[
        { key: 'idText', label: 'ID', width: '80px', mono: true, tone: 'gold' },
        { key: 'name', label: '名称', width: '170px' },
        { key: 'state', label: '状态', width: '76px' },
        { key: 'value', label: '存档里的值', width: '130px', mono: true, tone: 'dim' },
        { key: 'desc', label: '说明' },
      ]"
      :filters="[
        {
          key: 'state',
          label: '状态',
          options: [
            { value: '已解锁', label: '已解锁' },
            { value: '未解锁', label: '未解锁' },
          ],
        },
      ]"
    >
      <template #cell-state="{ row }">
        <span class="tag" :class="row.state === '已解锁' ? 'tag-celadon' : 'tag-muted'">
          {{ row.state }}
        </span>
      </template>
    </DataTable>

    <PlanDialog v-if="plan" :plan="plan" @close="plan = null" />
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sub {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--gold);
  font-weight: 600;
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 8px;
}
.stat {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 9px 12px;
  background: var(--lacquer-900);
  border: 1px solid var(--lacquer-600);
  border-radius: var(--r-sm);
  cursor: pointer;
  text-align: left;
}
.stat:hover {
  border-color: var(--lacquer-500);
}
.stat.on {
  border-color: var(--cinnabar-dim);
  background: var(--cinnabar-wash);
}
.stat-static {
  cursor: default;
}
.stat-static:hover {
  border-color: var(--lacquer-600);
}
.doc .opts-2 label {
  align-items: flex-start;
}
.doc .opts-2 .row {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.round-sel {
  width: 130px;
}
.stat-name {
  font-size: 12px;
  color: var(--rice-300);
}
.stat.on .stat-name {
  color: var(--rice-100);
}
.stat-num {
  font-size: 17px;
  color: var(--rice-100);
}
.stat-num i {
  font-size: 11px;
  color: var(--ink-500);
  font-style: normal;
}
.opts {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.opts-2 {
  flex-direction: column;
  gap: 6px;
}
.opts label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--rice-300);
  cursor: pointer;
}
.opts input[type='checkbox'] {
  accent-color: var(--cinnabar);
  width: 15px;
  height: 15px;
}
.acts {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}
.note {
  margin: 8px 0 0;
}
code {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gold-bright);
}
</style>
