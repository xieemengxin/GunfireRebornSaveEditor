<script setup>
import { computed, ref } from 'vue'
import { archive, fileName, loadError, loading, openFile } from './store'
import SaveInspector from './SaveInspector.vue'
import OverviewPanel from './OverviewPanel.vue'
import WeaponStorePanel from './WeaponStorePanel.vue'
import SeasonPanel from './SeasonPanel.vue'
import HandbookPanel from './HandbookPanel.vue'
import HeroPanel from './HeroPanel.vue'
import PetPanel from './PetPanel.vue'
import WarRecordPanel from './WarRecordPanel.vue'
import RawTreePanel from './RawTreePanel.vue'

const SECTIONS = [
  { id: 'overview', name: '总览', hint: '活动 · 基础', comp: OverviewPanel },
  { id: 'hero', name: '英雄', hint: '英雄.Hero', comp: HeroPanel },
  { id: 'weapon', name: '武器仓库', hint: '基础.WeaponStore', comp: WeaponStorePanel },
  { id: 'season', name: '赛季', hint: '其他3.Season*', comp: SeasonPanel },
  { id: 'handbook', name: '图鉴解锁', hint: '图鉴.*', comp: HandbookPanel },
  { id: 'pet', name: '宠物', hint: '其他3.Pet', comp: PetPanel },
  { id: 'war', name: '战绩', hint: '战绩.WarResult', comp: WarRecordPanel },
  { id: 'raw', name: '原始数据树', hint: '兜底编辑器', comp: RawTreePanel },
]

const activeId = ref('overview')
const active = computed(() => SECTIONS.find((s) => s.id === activeId.value) ?? SECTIONS[0])
const dragging = ref(false)
const input = ref(null)

function onDrop(e) {
  dragging.value = false
  const f = e.dataTransfer?.files?.[0]
  if (f) openFile(f)
}
function onPick(e) {
  const f = e.target.files?.[0]
  if (f) openFile(f)
  e.target.value = ''
}
</script>

<template>
  <div v-if="!archive" class="drop-wrap">
    <div
      class="drop"
      :class="{ over: dragging }"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <p class="drop-title">把存档拖进来</p>
      <p class="drop-sub">
        或者
        <button class="btn btn-sm" type="button" @click="input.click()">选择文件</button>
      </p>
      <input ref="input" type="file" accept=".dat" hidden @change="onPick" />

      <dl class="drop-facts">
        <div>
          <dt>文件在哪</dt>
          <dd class="mono">%USERPROFILE%\AppData\LocalLow\Duoyi\Gunfire Reborn\user_1.dat</dd>
        </div>
        <div>
          <dt>会上传吗</dt>
          <dd>不会。解密、编辑、重新加密、算校验码全部在你这台机器的浏览器里跑，没有后端。</dd>
        </div>
        <div>
          <dt>会不会改坏</dt>
          <dd>原始文件不动。导出的是新文件，文件名带时间戳，导出前给改动清单，导出后自动重新解一遍自检。</dd>
        </div>
      </dl>

      <p v-if="loading" class="drop-state">正在解密…</p>
      <p v-if="loadError" class="drop-state err">{{ loadError }}</p>
    </div>
  </div>

  <div v-else class="wb">
    <nav class="rail scroll-y" aria-label="存档分区">
      <p class="rail-cap eyebrow">分区 · 存档路径</p>
      <button
        v-for="s in SECTIONS"
        :key="s.id"
        type="button"
        :class="['rail-item', { on: s.id === activeId }]"
        @click="activeId = s.id"
      >
        <span class="rail-name">{{ s.name }}</span>
        <span class="rail-api mono">{{ s.hint }}</span>
      </button>
      <p class="rail-file mono" :title="fileName">{{ fileName }}</p>
    </nav>

    <section class="stage scroll-y">
      <component :is="active.comp" />
    </section>

    <SaveInspector class="outpane scroll-y" />
  </div>
</template>

<style scoped>
.drop-wrap {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: center;
  padding: 32px;
}
.drop {
  max-width: 620px;
  width: 100%;
  border: 1px dashed var(--lacquer-500);
  border-radius: var(--r-lg);
  background: var(--lacquer-800);
  padding: 40px 36px;
  text-align: center;
  transition: border-color 0.15s, background 0.15s;
}
.drop.over {
  border-color: var(--cinnabar);
  background: var(--cinnabar-wash);
}
.drop-title {
  font-family: var(--font-display);
  font-size: 22px;
  letter-spacing: 0.12em;
  color: var(--rice-100);
  margin: 0 0 6px;
}
.drop-sub {
  margin: 0 0 24px;
  color: var(--ink-400);
  font-size: 12.5px;
}
.drop-facts {
  margin: 0;
  text-align: left;
  border-top: 1px solid var(--lacquer-600);
}
.drop-facts > div {
  display: grid;
  grid-template-columns: 78px 1fr;
  gap: 14px;
  padding: 10px 0;
  border-bottom: 1px solid var(--lacquer-700);
}
.drop-facts dt {
  font-size: 11px;
  color: var(--gold);
  letter-spacing: 0.1em;
  padding-top: 1px;
}
.drop-facts dd {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--rice-300);
  word-break: break-all;
}
.drop-state {
  margin: 18px 0 0;
  color: var(--ink-400);
  font-size: 12.5px;
}
.drop-state.err {
  color: var(--cinnabar-bright);
}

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
}
.rail-item.on .rail-api {
  color: var(--gold);
}
.rail-file {
  margin: auto 0 0;
  padding: 10px 10px 0;
  border-top: 1px solid var(--lacquer-700);
  font-size: 10.5px;
  color: var(--ink-500);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
  .rail-cap,
  .rail-file {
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
