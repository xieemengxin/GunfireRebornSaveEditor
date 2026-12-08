<script setup>
import { computed, ref, shallowRef } from 'vue'
import CodeCard from '@/ui/components/CodeCard.vue'
import WeaponPanel from './WeaponPanel.vue'
import TalentPanel from './TalentPanel.vue'
import RelicPanel from './RelicPanel.vue'
import BenedictionPanel from './BenedictionPanel.vue'
import WandPanel from './WandPanel.vue'
import DicePanel from './DicePanel.vue'
import S7Panel from './S7Panel.vue'
import AttributePanel from './AttributePanel.vue'
import NpcPanel from './NpcPanel.vue'
import SpawnPanel from './SpawnPanel.vue'
import ToolsPanel from './ToolsPanel.vue'

/*
 * 侧栏标签同时是 API 索引：每个面板旁边写着它产出的 Utils 接口。
 * 这样"我要调 addBenedictions 该点哪儿"是一眼的事。
 */
const MODULES = [
  { id: 'weapon', name: '武器', api: 'addWeapon', comp: WeaponPanel },
  { id: 'talent', name: '天赋', api: 'addTalents', comp: TalentPanel },
  { id: 'relic', name: '秘券', api: 'addRelics', comp: RelicPanel },
  { id: 'benediction', name: '灵佑', api: 'addBenedictions', comp: BenedictionPanel },
  { id: 'wand', name: '令牌', api: 'm_WandCon.*', comp: WandPanel },
  { id: 'dice', name: '骰子', api: 'AddDice', comp: DicePanel },
  { id: 's7', name: '符石符能', api: 'AddS7Module', comp: S7Panel },
  { id: 'attribute', name: '属性', api: 'setHeroAttr', comp: AttributePanel },
  { id: 'npc', name: 'NPC', api: 'CloneNpc', comp: NpcPanel },
  { id: 'spawn', name: '刷怪', api: 'spawnMonsters', comp: SpawnPanel },
  { id: 'tools', name: '实用工具', api: 'relife 等', comp: ToolsPanel },
]

const activeId = ref(localStorage.getItem('gmpro.gen') || 'weapon')
const script = shallowRef(null)

const active = computed(() => MODULES.find((m) => m.id === activeId.value) ?? MODULES[0])

function select(id) {
  activeId.value = id
  localStorage.setItem('gmpro.gen', id)
  script.value = null
}
</script>

<template>
  <div class="wb">
    <nav class="rail scroll-y" aria-label="脚本模块">
      <p class="rail-cap eyebrow">模块 · 对应接口</p>
      <button
        v-for="m in MODULES"
        :key="m.id"
        type="button"
        :class="['rail-item', { on: m.id === activeId }]"
        @click="select(m.id)"
      >
        <span class="rail-name">{{ m.name }}</span>
        <span class="rail-api mono">{{ m.api }}</span>
      </button>
    </nav>

    <section class="stage scroll-y">
      <component :is="active.comp" @script="(s) => (script = s)" />
    </section>

    <CodeCard class="outpane scroll-y" :script="script" />
  </div>
</template>

<style scoped>
.wb {
  display: grid;
  grid-template-columns: var(--rail-w) minmax(0, 1fr) var(--out-w);
  width: 100%;
  min-height: 0;
}

.rail {
  border-right: 1px solid var(--lacquer-550);
  background: var(--lacquer-900);
  padding: 12px 8px;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.rail-cap {
  padding: 0 8px 8px;
  margin: 0;
}
.rail-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  width: 100%;
  padding: 7px 10px;
  border: none;
  border-left: 2px solid transparent;
  background: transparent;
  cursor: pointer;
  text-align: left;
  border-radius: 0 var(--r-sm) var(--r-sm) 0;
  transition: background 0.12s;
}
.rail-item:hover {
  background: var(--lacquer-800);
}
.rail-item.on {
  background: var(--lacquer-700);
  border-left-color: var(--cinnabar);
}
.rail-name {
  font-size: 13px;
  color: var(--rice-300);
}
.rail-item.on .rail-name {
  color: var(--rice-100);
  font-weight: 600;
}
.rail-api {
  font-size: 10px;
  color: var(--gold-dim);
  letter-spacing: 0.02em;
}
.rail-item.on .rail-api {
  color: var(--gold);
}

.stage {
  padding: 18px 22px 40px;
  min-width: 0;
}

.outpane {
  border-left: 1px solid var(--lacquer-550);
  background: var(--lacquer-850);
}

@media (max-width: 1280px) {
  .wb {
    grid-template-columns: 160px minmax(0, 1fr) 340px;
  }
}
@media (max-width: 1024px) {
  /* 窄屏改成整页纵向滚动：网格里 auto 行会把 1fr 行挤成 0 高 */
  .wb {
    display: flex;
    flex-direction: column;
    overflow-y: auto;
  }
  .rail {
    flex: 0 0 auto;
    flex-direction: row;
    overflow-x: auto;
    overflow-y: hidden;
    border-right: none;
    border-bottom: 1px solid var(--lacquer-550);
    position: sticky;
    top: 0;
    z-index: 5;
  }
  .rail-cap {
    display: none;
  }
  .rail-item {
    border-left: none;
    border-bottom: 2px solid transparent;
    border-radius: var(--r-sm) var(--r-sm) 0 0;
    white-space: nowrap;
    width: auto;
    flex: 0 0 auto;
  }
  .rail-item.on {
    border-left-color: transparent;
    border-bottom-color: var(--cinnabar);
  }
  .stage,
  .outpane {
    flex: 0 0 auto;
    overflow: visible;
  }
  .stage {
    padding: 14px 12px 20px;
  }
  .outpane {
    border-left: none;
    border-top: 1px solid var(--lacquer-550);
  }
}
</style>
