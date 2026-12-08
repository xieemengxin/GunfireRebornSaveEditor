<script setup>
import { computed, ref } from 'vue'
import FieldRow from '@/ui/components/FieldRow.vue'
import Callout from '@/ui/components/Callout.vue'
import { heroId, rules } from '@/ui/state'
import { mulToText } from '@/data/gameRules'
import { emitAttribute } from '@/core/codegen/emitters'
import { useLiveScript } from './useLiveScript'

const emit = defineEmits(['script'])

/* 属性名取自游戏的 STR_ENUM 表，标注的是它在游戏里的实际作用 */
const HERO_ATTRS = [
  { attr: 'Att', label: '攻击力', note: '角色基础攻击' },
  { attr: 'HP', label: '当前生命', note: '立即改变当前血量' },
  { attr: 'HPMax', label: '生命上限', note: '改上限，不会自动回满' },
  { attr: 'Armor', label: '当前护甲', note: '' },
  { attr: 'ArmorMax', label: '护甲上限', note: '' },
  { attr: 'Speed', label: '移动速度', note: '' },
  { attr: 'AttSpeed', label: '攻击速度', note: '' },
  { attr: 'RHP', label: '生命回复', note: '' },
]
const WEAPON_ATTRS = [
  { attr: 'Att', label: '武器伤害', note: '' },
  { attr: 'CrazyEff', label: '暴击倍率', note: '' },
  { attr: 'MaxBullet', label: '弹匣容量', note: '' },
  { attr: 'CurBullet', label: '当前子弹', note: '' },
  { attr: 'FillTime', label: '装填时间', note: '数值越小越快' },
  { attr: 'AttDis', label: '射程', note: '' },
  { attr: 'Trajectory', label: '弹道数', note: '多重射击' },
  { attr: 'Pierce', label: '穿透', note: '' },
]

// 默认 10000 = 翻倍（不是 20000——倍率是增量，不是乘数）
const heroRows = ref(HERO_ATTRS.map((a) => ({ ...a, on: false, mul: 10000, add: 0 })))
const weaponRows = ref(WEAPON_ATTRS.map((a) => ({ ...a, on: false, mul: 10000, add: 0 })))

const attrLimit = computed(() => rules.value?.attrLimit ?? {})
function limitOf(attr) {
  const l = attrLimit.value[attr]
  return Array.isArray(l) ? l : null
}
function limitText(attr) {
  const l = limitOf(attr)
  return l ? `游戏硬边界 [${l[0]}, ${l[1]}]` : ''
}

// 倍率是增量：90000 => ×10，10000 => ×2
const PRESETS = [
  { id: 'dps', label: '攻击 ×10', apply: () => set('hero', ['Att'], 90000, 0) },
  { id: 'tank', label: '生命护甲 ×10', apply: () => set('hero', ['HPMax', 'ArmorMax'], 90000, 0) },
  { id: 'fast', label: '移速攻速 +30%', apply: () => set('hero', ['Speed', 'AttSpeed'], 3000, 0) },
  { id: 'clear', label: '全部清空', apply: () => clear() },
]

function set(which, attrs, mul, add) {
  const rows = which === 'hero' ? heroRows : weaponRows
  for (const r of rows.value) {
    if (attrs.includes(r.attr)) {
      r.on = true
      r.mul = mul
      r.add = add
    }
  }
}
function clear() {
  for (const r of [...heroRows.value, ...weaponRows.value]) r.on = false
}

const chosenHero = computed(() => heroRows.value.filter((r) => r.on))
const chosenWeapon = computed(() => weaponRows.value.filter((r) => r.on))

useLiveScript(emit, () =>
  emitAttribute({
    heroId: heroId.value,
    hero: chosenHero.value.map((r) => ({
      attr: r.attr, label: r.label, mul: r.mul, add: r.add, limit: limitOf(r.attr),
    })),
    weapon: chosenWeapon.value.map((r) => ({
      attr: r.attr, label: r.label, mul: r.mul, add: r.add, limit: limitOf(r.attr),
    })),
  }),
)
</script>

<template>
  <div class="stack">
    <div class="sec-head">
      <h3>属性</h3>
      <span class="sec-api mono">Utils.setHeroAttr · setHoldWeaponAttr</span>
    </div>
    <Callout tone="danger" title="倍率是增量，不是乘数">
      真正的算式是
      <code>最终值 = 基础值 × (10000 + 倍率) ÷ 10000 + 加值</code>（<code>cl_object/baseattr.py</code>）。
      所以 <strong>0 才是不变</strong>，10000 是翻倍，90000 才是十倍。
      之前这里写的"10000 不变、20000 翻倍、100000 十倍"是错的，整整差一档。
      倍率低于 -10000 会被游戏夹住并发一条 err 告警。
    </Callout>
    <Callout tone="info">
      部分属性在 <code>g_LimitInfo</code> 里有硬边界，最终值会被夹回区间内，堆再多也没用。
      武器属性作用在<strong>当前手持</strong>的那把武器上。
    </Callout>

    <div class="presets">
      <span class="hint">快速套用</span>
      <button v-for="p in PRESETS" :key="p.id" class="btn btn-sm" type="button" @click="p.apply()">
        {{ p.label }}
      </button>
    </div>

    <section class="panel panel-pad">
      <p class="sub">角色属性</p>
      <FieldRow
        v-for="r in heroRows"
        :key="`h-${r.attr}`"
        :label="r.label"
        :raw-key="r.attr"
        type="int"
        :desc="[r.note, limitText(r.attr)].filter(Boolean).join('；')"
        :impact="r.on ? `倍率 ${mulToText(r.mul)}` : ''"
      >
        <div class="triple">
          <input v-model="r.on" type="checkbox" />
          <label>×<input v-model.number="r.mul" class="control" type="number" :disabled="!r.on" /></label>
          <label>+<input v-model.number="r.add" class="control" type="number" :disabled="!r.on" /></label>
        </div>
      </FieldRow>
    </section>

    <section class="panel panel-pad">
      <p class="sub">手持武器属性</p>
      <FieldRow
        v-for="r in weaponRows"
        :key="`w-${r.attr}`"
        :label="r.label"
        :raw-key="r.attr"
        type="int"
        :desc="[r.note, limitText(r.attr)].filter(Boolean).join('；')"
        :impact="r.on ? `倍率 ${mulToText(r.mul)}` : ''"
      >
        <div class="triple">
          <input v-model="r.on" type="checkbox" />
          <label>×<input v-model.number="r.mul" class="control" type="number" :disabled="!r.on" /></label>
          <label>+<input v-model.number="r.add" class="control" type="number" :disabled="!r.on" /></label>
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
.presets {
  display: flex;
  gap: 8px;
  align-items: center;
}
.sub {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--gold);
  font-weight: 600;
}
.triple {
  display: flex;
  align-items: center;
  gap: 6px;
}
.triple input[type='checkbox'] {
  accent-color: var(--cinnabar);
  width: 15px;
  height: 15px;
  flex-shrink: 0;
}
.triple label {
  display: flex;
  align-items: center;
  gap: 3px;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--ink-400);
}
.triple .control {
  width: 84px;
}
</style>
