<script setup>
import { computed, ref } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import FieldRow from '@/ui/components/FieldRow.vue'
import Callout from '@/ui/components/Callout.vue'
import ValueEditor from './ValueEditor.vue'
import { archive, revision, touch } from './store'
import { catalog, toast } from '@/ui/state'
import { PyDict, PyTuple } from '@/core/marshal/types'
import { describe } from '@/core/save/diff'

const tab = ref('record')

const result = computed(() => {
  revision.value
  const v = archive.value?.root?.getPath(['战绩', 'WarResult'])
  return v instanceof PyDict ? v : null
})

const evi = computed(() => {
  revision.value
  const v = result.value?.get('EVI')
  return v instanceof PyDict ? v : null
})

/** WarRecord 是断点续战数据：一条记录 = 一局没打完的战斗 */
const records = computed(() => {
  revision.value
  const v = archive.value?.root?.getPath(['战绩', 'WarRecord'])
  if (!(v instanceof PyDict)) return []
  return v.keys().map((k) => {
    const d = v.get(k)
    const g = (key) => (d instanceof PyDict ? d.get(key) : undefined)
    const hero = g('Hero')
    const level = g('Level')
    const heroSid = hero instanceof PyDict ? Number(hero.get('SID') ?? 0) : 0
    const saveTime = Number(g('SaveTime') ?? 0)
    return {
      id: Number(k),
      idText: String(k),
      name: (catalog.value?.heroes ?? []).find((h) => h.id === heroSid)?.name ?? `英雄 ${heroSid}`,
      round: Number(g('Round') ?? 0),
      cycle: Number(g('Cycle') ?? 0),
      season: Number(g('SeasonNum') ?? 0),
      levelId: level instanceof PyDict ? String(level.get('LevelID') ?? '') : '',
      layer: level instanceof PyDict ? String(level.get('LayerNum') ?? '') : '',
      saveTime,
      desc: saveTime ? new Date(saveTime * 1000).toLocaleString('zh-CN') : '',
    }
  })
})

/** WarResult 的 12 张子表，逐张说明它装的是什么 */
const RESULT_TABLES = [
  { key: 'RI', label: '通关记录', desc: '关卡 ID → 元组：最高周目、时间之类的成绩。' },
  { key: 'VI', label: '通关详情', desc: '关卡 ID → 五元组，比 RI 多带英雄和武器。' },
  { key: 'Li', label: '路线记录', desc: '关卡 ID → 每层走过的房间 ID。' },
  { key: 'HI', label: '隐藏房记录', desc: '关卡 ID → 已发现的隐藏房间。' },
  { key: 'LR', label: '最近一局掉落', desc: '关卡 ID → 上一局拿到的物品 ID 列表。' },
  { key: 'SI', label: '技能使用次数', desc: '技能 ID → 累计使用次数。' },
  { key: 'PI', label: '个人数据', desc: '(关卡, 难度) → 伤害、击杀、用时等统计。' },
  { key: 'PSI', label: '赛季个人数据', desc: '赛季号 → (关卡, 难度) → 同上。' },
  { key: 'RW', label: '战斗回放摘要', desc: '(关卡, 难度) → 每次通关的配装与伤害。' },
  { key: 'TI', label: '主题统计', desc: '(关卡, 难度) → 各主题出现次数。' },
  { key: 'Re', label: 'Re', desc: '含义未确认，实测是空元组。' },
  { key: 'EVI', label: '无尽记录', desc: '无尽模式的最高层数，下面可以直接改。' },
]

const tableRows = computed(() => {
  revision.value
  if (!result.value) return []
  return RESULT_TABLES.map((t) => {
    const v = result.value.get(t.key)
    return {
      id: t.key,
      idText: t.key,
      name: t.label,
      desc: t.desc,
      size: v instanceof PyDict ? v.size : v instanceof PyTuple ? v.items.length : 0,
      value: describe(v),
      exists: v !== undefined,
    }
  })
})

function clearTable(row) {
  const v = result.value?.get(row.id)
  if (v instanceof PyDict) {
    v.clear()
    touch()
    toast(`已清空 战绩.WarResult.${row.id}`, 'ok')
  } else {
    toast(`${row.id} 不是可清空的表`, 'warn')
  }
}

function deleteRecord(row) {
  const v = archive.value?.root?.getPath(['战绩', 'WarRecord'])
  if (v instanceof PyDict) {
    v.delete(row.id)
    touch()
    toast(`已删除第 ${row.idText} 场的续战数据`, 'ok')
  }
}
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>战绩</h3>
      <span class="sec-api mono">战绩.WarResult · WarRecord</span>
    </div>

    <nav class="steps">
      <button type="button" :class="['step', { on: tab === 'record' }]" @click="tab = 'record'">
        续战数据 ({{ records.length }})
      </button>
      <button type="button" :class="['step', { on: tab === 'result' }]" @click="tab = 'result'">
        统计表
      </button>
    </nav>

    <template v-if="tab === 'record'">
      <Callout tone="warn" title="这是没打完的那一局">
        <code class="mono">WarRecord</code> 存的是断点续战数据，键是战斗场次号（对应
        <code class="mono">基础.FightIndex</code>）。删掉之后游戏里的「继续战斗」就没了，
        这一局的进度直接作废。卡在某一关进不去时删它可以解开，别的情况不要动。
      </Callout>

      <DataTable
        :items="records"
        :model-value="null"
        :page-size="10"
        :columns="[
          { key: 'idText', label: '场次', width: '70px', mono: true, tone: 'gold' },
          { key: 'name', label: '英雄', width: '90px' },
          { key: 'round', label: '周目', width: '58px', mono: true },
          { key: 'cycle', label: '轮回', width: '58px', mono: true },
          { key: 'season', label: '赛季', width: '58px', mono: true },
          { key: 'levelId', label: '关卡 ID', width: '92px', mono: true, tone: 'dim' },
          { key: 'layer', label: '层数', width: '58px', mono: true, tone: 'dim' },
          { key: 'desc', label: '保存时间', width: '160px', mono: true, tone: 'dim' },
          { key: 'ops', label: '', width: '70px' },
        ]"
        :search-keys="['name', 'idText', 'levelId']"
        empty-text="没有未完成的战斗"
      >
        <template #cell-ops="{ row }">
          <button class="btn btn-ghost btn-sm danger" type="button" @click.stop="deleteRecord(row)">
            删除
          </button>
        </template>
      </DataTable>
    </template>

    <template v-else>
      <Callout tone="info">
        这些表是纯统计，改了不影响任何玩法数值，只影响游戏里的记录展示。
        每张表都可以整体清空——清空是不可逆的，导出前记得看改动清单。
      </Callout>

      <section v-if="evi" class="panel panel-pad">
        <p class="sub">无尽模式记录 · <code class="mono">WarResult.EVI</code></p>
        <FieldRow
          v-for="k in evi.keys()"
          :key="String(k)"
          :label="String(k) === 'EndlessMaxLevelNum' ? '无尽最高层数' : String(k) === 'RealEndlessMaxLevelNum' ? '无尽真实最高层数' : String(k)"
          :raw-key="k"
          type="int"
          desc="无尽模式的层数记录。两个字段游戏里分别用于展示和内部比对。"
        >
          <ValueEditor :parent="evi" :field-key="k" :editor="{ kind: 'int', min: 0 }" />
        </FieldRow>
      </section>

      <DataTable
        :items="tableRows"
        :model-value="null"
        :page-size="14"
        :columns="[
          { key: 'idText', label: '键', width: '62px', mono: true, tone: 'gold' },
          { key: 'name', label: '内容', width: '130px' },
          { key: 'value', label: '规模', width: '92px', mono: true, tone: 'dim' },
          { key: 'desc', label: '说明' },
          { key: 'ops', label: '', width: '70px' },
        ]"
        empty-text="存档里没有 战绩.WarResult"
      >
        <template #cell-ops="{ row }">
          <button
            v-if="row.exists && row.size"
            class="btn btn-ghost btn-sm danger"
            type="button"
            @click.stop="clearTable(row)"
          >
            清空
          </button>
        </template>
      </DataTable>
    </template>
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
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
.danger:hover {
  color: var(--cinnabar-bright);
}
code {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gold-bright);
}
</style>
