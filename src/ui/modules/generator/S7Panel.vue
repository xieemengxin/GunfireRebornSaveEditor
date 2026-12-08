<script setup>
import { computed, reactive, ref } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import SelectedList from '@/ui/components/SelectedList.vue'
import Callout from '@/ui/components/Callout.vue'
import { catalog, heroId, rules } from '@/ui/state'
import { emitS7 } from '@/core/codegen/emitters'
import { useLiveScript } from './useLiveScript'

const emit = defineEmits(['script'])
const tab = ref('module')
const moduleIds = ref([])
const modCfg = reactive({})
const crystalIds = ref([])
const cryCfg = reactive({})

const modRules = computed(() => rules.value?.s7Module ?? {})
const cryRules = computed(() => rules.value?.s7Crystal ?? {})

/* 名称走 db（有中文全称），约束走反编译（db 里根本没有） */
const modules = computed(() =>
  Object.entries(modRules.value).map(([sid, r]) => {
    const dbEntry = (catalog.value?.s7Modules ?? []).find((m) => m.idText === sid)
    return {
      id: Number(sid),
      idText: sid,
      name: dbEntry?.name || r.name,
      desc: dbEntry?.desc || '',
      qualities: r.qualities,
      qualityText: r.qualities.join('/') || '无',
      pointMax: r.pointMax,
      defaultPoint: r.defaultPoint,
      equipNumMax: r.equipNumMax,
    }
  }),
)

const crystals = computed(() =>
  Object.entries(cryRules.value).map(([sid, r]) => {
    const dbEntry = (catalog.value?.s7Crystals ?? []).find((c) => c.idText === sid)
    const pts = r.canChoosePoint
    return {
      id: Number(sid),
      idText: sid,
      name: dbEntry?.name || r.name,
      desc: String(r.crystalType ?? ''),
      canChoosePoint: pts,
      maxPoint: r.maxPoint,
      // m_CanChoosePoint 为空的符能，CreateCrystal 永远返回 None
      creatable: pts.length ? '可创建' : '造不出来',
      pointText: pts.length ? `${pts[0]}~${pts[pts.length - 1]}` : '—',
    }
  }),
)

const chosenModules = computed(() =>
  moduleIds.value.map((id) => modules.value.find((m) => m.id === id)).filter(Boolean),
)
const chosenCrystals = computed(() =>
  crystalIds.value.map((id) => crystals.value.find((c) => c.id === id)).filter(Boolean),
)

function mcfg(m) {
  if (!modCfg[m.id]) {
    const q = m.qualities[0] ?? 1
    modCfg[m.id] = { quality: q, startPoint: Number(m.pointMax?.[String(q)] ?? 0) }
  }
  return modCfg[m.id]
}
function pointMaxOf(m) {
  return Number(m.pointMax?.[String(mcfg(m).quality)] ?? 0)
}
function onModQuality(m, q) {
  const c = mcfg(m)
  c.quality = q
  c.startPoint = Number(m.pointMax?.[String(q)] ?? c.startPoint)
}

function ccfg(c) {
  if (!cryCfg[c.id]) {
    const pts = c.canChoosePoint
    cryCfg[c.id] = {
      totalPoint: pts.length ? pts[pts.length - 1] : 0,
      breakLimit: false,
      targetMaxPoint: c.maxPoint || 999,
    }
  }
  return cryCfg[c.id]
}

useLiveScript(emit, () =>
  emitS7({
    heroId: heroId.value,
    modules: chosenModules.value.map((m) => ({
      id: m.id,
      name: m.name,
      quality: mcfg(m).quality,
      startPoint: mcfg(m).startPoint,
      qualities: m.qualities,
      pointMax: pointMaxOf(m),
      defaultPoint: m.defaultPoint,
    })),
    crystals: chosenCrystals.value.map((c) => ({
      id: c.id,
      name: c.name,
      totalPoint: ccfg(c).totalPoint,
      canChoosePoint: c.canChoosePoint,
      maxPoint: c.maxPoint,
      breakLimit: ccfg(c).breakLimit,
      targetMaxPoint: ccfg(c).targetMaxPoint,
    })),
  }),
)
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>符石 / 符能（第七赛季）</h3>
      <span class="sec-api mono">Utils.AddS7Module · AddS7Crystal</span>
    </div>

    <Callout tone="danger" title="老脚本里那两个范围是编的">
      符石的 <code class="mono">SP</code> 不是"0-30"，它的有效上限是该品质下的
      <code class="mono">m_PointMax</code>，逐个符石都不一样；品质必须是
      <code class="mono">m_QualityConfig</code> 里的键，否则 <code class="mono">CreateModule</code> 直接返回 None。
      符能的总点数也不是"3-8"，必须落在该符能自己的 <code class="mono">m_CanChoosePoint</code> 里——
      237 个符能里有 <strong>94 个这张表是空的</strong>，GM 根本造不出来。
    </Callout>

    <nav class="steps">
      <button type="button" :class="['step', { on: tab === 'module' }]" @click="tab = 'module'">
        符石 Module ({{ modules.length }})
      </button>
      <button type="button" :class="['step', { on: tab === 'crystal' }]" @click="tab = 'crystal'">
        符能 Crystal ({{ crystals.length }})
      </button>
    </nav>

    <template v-if="tab === 'module'">
      <DataTable
        v-model="moduleIds"
        multiple
        :items="modules"
        :columns="[
          { key: 'idText', label: 'SID', width: '78px', mono: true, tone: 'gold' },
          { key: 'name', label: '名称', width: '200px' },
          { key: 'qualityText', label: '可用品质', width: '82px', mono: true, tone: 'dim' },
          { key: 'equipNumMax', label: '可装', width: '54px', mono: true, tone: 'dim' },
          { key: 'desc', label: '说明' },
        ]"
      />
      <section class="panel panel-pad">
        <p class="sub">已选符石 · 点数上限跟着品质走</p>
        <SelectedList
          :items="chosenModules"
          @remove="(m) => (moduleIds = moduleIds.filter((x) => x !== m.id))"
        >
          <template #default="{ item }">
            <label>
              品质
              <select
                class="control"
                :value="mcfg(item).quality"
                @change="onModQuality(item, Number($event.target.value))"
              >
                <option v-for="q in item.qualities" :key="q" :value="q">{{ q }}</option>
              </select>
            </label>
            <label>
              SP
              <input
                v-model.number="mcfg(item).startPoint"
                class="control"
                type="number"
                min="0"
                :max="pointMaxOf(item) || undefined"
              />
            </label>
            <span class="cap mono">
              / {{ pointMaxOf(item) || '?' }}<span v-if="item.defaultPoint"> +{{ item.defaultPoint }}自带</span>
            </span>
          </template>
        </SelectedList>
      </section>
    </template>

    <template v-else>
      <DataTable
        v-model="crystalIds"
        multiple
        :items="crystals"
        :columns="[
          { key: 'idText', label: 'SID', width: '78px', mono: true, tone: 'gold' },
          { key: 'name', label: '名称', width: '180px' },
          { key: 'creatable', label: '可创建', width: '84px' },
          { key: 'pointText', label: '可选点数', width: '90px', mono: true, tone: 'dim' },
          { key: 'maxPoint', label: '上限', width: '54px', mono: true, tone: 'dim' },
          { key: 'desc', label: '类型', mono: true, tone: 'dim' },
        ]"
        :filters="[
          {
            key: 'creatable',
            label: '可创建',
            options: [
              { value: '可创建', label: '可创建' },
              { value: '造不出来', label: '造不出来' },
            ],
          },
        ]"
      >
        <template #cell-creatable="{ row }">
          <span class="tag" :class="row.creatable === '可创建' ? 'tag-celadon' : 'tag-cinnabar'">
            {{ row.creatable }}
          </span>
        </template>
      </DataTable>
      <section class="panel panel-pad">
        <p class="sub">已选符能</p>
        <SelectedList
          :items="chosenCrystals"
          @remove="(c) => (crystalIds = crystalIds.filter((x) => x !== c.id))"
        >
          <template #default="{ item }">
            <label>
              总点数
              <select
                class="control"
                :value="ccfg(item).totalPoint"
                :disabled="!item.canChoosePoint.length"
                @change="ccfg(item).totalPoint = Number($event.target.value)"
              >
                <option v-for="p in item.canChoosePoint" :key="p" :value="p">{{ p }}</option>
              </select>
            </label>
            <label>
              突破
              <input v-model="ccfg(item).breakLimit" type="checkbox" />
            </label>
            <label v-if="ccfg(item).breakLimit">
              上限
              <input v-model.number="ccfg(item).targetMaxPoint" class="control" type="number" />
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
.cap {
  font-size: 11px;
  color: var(--ink-500);
}
:deep(input[type='checkbox']) {
  accent-color: var(--cinnabar);
  width: 15px;
  height: 15px;
}
code {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--gold-bright);
}
</style>
