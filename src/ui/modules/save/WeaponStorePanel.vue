<script setup>
import { computed, ref } from 'vue'
import DataTable from '@/ui/components/DataTable.vue'
import Callout from '@/ui/components/Callout.vue'
import WeaponEditor from './WeaponEditor.vue'
import { archive, revision, touch } from './store'
import { catalog, rules, toast } from '@/ui/state'
import { PyDict, PyTuple } from '@/core/marshal/types'
import { INSCRIPTION_TYPE_LABEL, validateStoreWeapon } from '@/data/gameRules'

/** null = 没开编辑器；{slot, value} = 正在编辑 */
const editing = ref(null)

const store = computed(() => {
  revision.value
  const v = archive.value?.root?.getPath(['基础', 'WeaponStore'])
  return v instanceof PyDict ? v : null
})

const weapons = computed(() => catalog.value?.weapons ?? [])
const inscriptions = computed(() => catalog.value?.inscriptions ?? [])
const enhanceRules = computed(() => rules.value?.enhance ?? {})

/** 把一条仓库记录读成普通 JS 对象 */
function readEntry(node) {
  const out = { sid: 0, inscriptions: [], enhance: {} }
  if (!(node instanceof PyDict)) return out
  out.sid = Number(node.get('SID') ?? 0)
  const com = node.get('Com')
  if (!(com instanceof PyDict)) return out

  const insc = com.get('Inscription')
  if (insc instanceof PyDict) {
    const list = insc.get('Inscription')
    if (Array.isArray(list)) out.inscriptions = list.map(Number)
  }
  const enh = com.get('Enhance')
  if (enh instanceof PyDict) {
    const eh = enh.get('EH')
    if (eh instanceof PyDict) {
      for (const [sid, attrs] of eh.entries()) {
        if (!(attrs instanceof PyDict)) continue
        const a = {}
        for (const [name, tup] of attrs.entries()) {
          if (tup instanceof PyTuple) a[String(name)] = [Number(tup.items[0]), Number(tup.items[1])]
        }
        out.enhance[String(sid)] = a
      }
    }
  }
  return out
}

const rows = computed(() => {
  revision.value
  if (!store.value) return []
  return store.value.keys().map((slot) => {
    const e = readEntry(store.value.get(slot))
    const w = weapons.value.find((x) => x.id === e.sid)
    const enhSid = Object.keys(e.enhance)[0]
    const enhRule = enhSid ? enhanceRules.value[enhSid] : null
    const enhAttr = enhSid ? Object.entries(e.enhance[enhSid])[0] : null
    const problems = validateStoreWeapon(rules.value, e)
    return {
      id: Number(slot),
      idText: String(slot),
      slot,
      sid: e.sid,
      name: w?.name ?? `未知武器 ${e.sid}`,
      category: w?.category ?? '',
      insCount: e.inscriptions.length,
      insNames: e.inscriptions
        .map((i) => inscriptions.value.find((x) => x.id === i)?.name ?? i)
        .join('、'),
      enhanceText: enhRule
        ? `${enhRule.name} ${enhAttr ? `${enhAttr[0]} (${enhAttr[1][0]}, ${enhAttr[1][1]})` : ''}`
        : '无',
      badCount: problems.filter((p) => p.level === 'error').length,
      entry: e,
      desc: e.inscriptions.join(', '),
    }
  })
})

const usedSlots = computed(() => rows.value.map((r) => r.id))
const totalBad = computed(() => rows.value.reduce((n, r) => n + r.badCount, 0))

function openNew() {
  editing.value = { slot: null, value: null }
}
function openEdit(row) {
  editing.value = { slot: row.id, value: row.entry }
}

/** 写回 PyDict。已有条目就地改，尽量保留 SealedIns / TEHI 这些没碰过的键 */
function save({ slot, sid, inscriptions: inscList, enhance }) {
  const st = store.value
  if (!st) return

  let node = st.get(slot)
  if (!(node instanceof PyDict)) {
    node = new PyDict([
      ['SID', sid],
      [
        'Com',
        new PyDict([
          ['Enhance', new PyDict([['EH', new PyDict()], ['TEHI', new PyDict()]])],
          ['Inscription', new PyDict([['Inscription', []], ['SealedIns', []]])],
        ]),
      ],
    ])
    st.set(slot, node)
  }
  node.set('SID', sid)

  let com = node.get('Com')
  if (!(com instanceof PyDict)) {
    com = new PyDict()
    node.set('Com', com)
  }

  let inscCom = com.get('Inscription')
  if (!(inscCom instanceof PyDict)) {
    inscCom = new PyDict([['SealedIns', []]])
    com.set('Inscription', inscCom)
  }
  inscCom.set('Inscription', inscList.map((n) => Number(n)))
  if (!inscCom.has('SealedIns')) inscCom.set('SealedIns', [])

  let enhCom = com.get('Enhance')
  if (!(enhCom instanceof PyDict)) {
    enhCom = new PyDict([['TEHI', new PyDict()]])
    com.set('Enhance', enhCom)
  }
  const eh = new PyDict()
  for (const [esid, attrs] of Object.entries(enhance)) {
    const a = new PyDict()
    for (const [name, [mul, add]] of Object.entries(attrs)) {
      a.set(name, new PyTuple([Number(mul), Number(add)]))
    }
    eh.set(Number(esid), a)
  }
  enhCom.set('EH', eh)
  if (!enhCom.has('TEHI')) enhCom.set('TEHI', new PyDict())

  touch()
  editing.value = null
  toast(`槽位 ${slot} 已写入`, 'ok')
}

function removeSlot(row) {
  store.value?.delete(row.slot)
  touch()
  toast(`已移除槽位 ${row.idText}`, 'ok')
}
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>武器仓库</h3>
      <span class="sec-api mono">基础.WeaponStore</span>
    </div>

    <Callout tone="warn" title="这一段是加密的">
      武器仓库在文件里是一段 DES 密文，密钥由账号 ID 推出来。工具已经解开并验过特征码，
      导出时会按同样的规则重新加密并重算特征码。键是<strong>槽位号</strong>，不是武器 ID。
    </Callout>

    <div class="bar">
      <button class="btn btn-primary btn-sm" type="button" :disabled="!store" @click="openNew">
        新增武器
      </button>
      <span class="hint">
        选武器、配铭刻、配强化都在二级页面里做，会按游戏读档时的 CheckWeapon 逐条校验。
      </span>
      <span v-if="totalBad" class="tag tag-cinnabar">
        当前有 {{ totalBad }} 处会被游戏丢掉
      </span>
    </div>

    <DataTable
      :items="rows"
      :model-value="null"
      :page-size="12"
      :columns="[
        { key: 'idText', label: '槽位', width: '58px', mono: true, tone: 'gold' },
        { key: 'sid', label: 'SID', width: '64px', mono: true, tone: 'gold' },
        { key: 'name', label: '武器', width: '130px' },
        { key: 'insCount', label: '铭刻', width: '54px', mono: true },
        { key: 'enhanceText', label: '强化', width: '180px', tone: 'dim' },
        { key: 'insNames', label: '铭刻明细', tone: 'dim' },
        { key: 'ops', label: '', width: '108px' },
      ]"
      :search-keys="['name', 'idText', 'insNames']"
      empty-text="仓库是空的，点上面「新增武器」加一把"
    >
      <template #cell-insCount="{ row }">
        <span class="tag" :class="row.badCount ? 'tag-cinnabar' : 'tag-muted'">
          {{ row.insCount }}{{ row.badCount ? ` ⚠${row.badCount}` : '' }}
        </span>
      </template>
      <template #cell-ops="{ row }">
        <button class="btn btn-ghost btn-sm" type="button" @click.stop="openEdit(row)">编辑</button>
        <button class="btn btn-ghost btn-sm danger" type="button" @click.stop="removeSlot(row)">
          删除
        </button>
      </template>
    </DataTable>

    <WeaponEditor
      v-if="editing"
      :slot="editing.slot"
      :value="editing.value"
      :used-slots="usedSlots"
      @save="save"
      @close="editing = null"
    />
  </div>
</template>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.danger:hover {
  color: var(--cinnabar-bright);
}
</style>
