<script setup>
import { computed, ref, watch } from 'vue'
import { catalogError, catalogLoading, catalogProgress, heroId, toastList } from './ui/state'
import GeneratorWorkbench from './ui/modules/generator/GeneratorWorkbench.vue'
import SaveWorkbench from './ui/modules/save/SaveWorkbench.vue'
import AboutDialog from './ui/components/AboutDialog.vue'

const mode = ref(localStorage.getItem('gmpro.mode') || 'script')
const showAbout = ref(false)

/* 主题：温木（暖褐暗色）/ 宣纸（浅色）。组件只认 tokens.css 里的变量。 */
const theme = ref(localStorage.getItem('gmpro.theme') || 'dark')
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t)
}
applyTheme(theme.value)
watch(theme, (t) => {
  applyTheme(t)
  localStorage.setItem('gmpro.theme', t)
})
function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
}

function setMode(m) {
  mode.value = m
  localStorage.setItem('gmpro.mode', m)
}

const heroInput = computed({
  get: () => heroId.value || '',
  set: (v) => {
    const n = Number(v)
    heroId.value = Number.isFinite(n) ? n : 0
  },
})
</script>

<template>
  <div class="app">
    <header class="top">
      <div class="brand">
        <span class="brand-mark">印</span>
        <span class="brand-name">GMPro 工作台</span>
        <span class="brand-sub">枪火重生</span>
      </div>

      <nav class="modes" aria-label="工作模式">
        <button :class="['mode', { on: mode === 'script' }]" type="button" @click="setMode('script')">
          脚本生成
        </button>
        <button :class="['mode', { on: mode === 'save' }]" type="button" @click="setMode('save')">
          存档编辑
        </button>
      </nav>

      <label v-show="mode === 'script'" class="hero">
        <span class="hero-label">英雄 ID</span>
        <input v-model="heroInput" class="control is-data hero-input" inputmode="numeric" />
      </label>

      <button
        class="btn btn-ghost btn-sm theme-btn"
        type="button"
        :title="theme === 'dark' ? '切到浅色（宣纸）' : '切到暗色（温木）'"
        @click="toggleTheme"
      >
        {{ theme === 'dark' ? '宣纸' : '温木' }}
      </button>
      <button class="btn btn-ghost btn-sm" type="button" @click="showAbout = true">说明</button>
    </header>

    <main class="body">
      <div v-if="catalogLoading" class="boot">
        <p>正在载入游戏数据</p>
        <p class="mono boot-num">{{ catalogProgress.done }} / {{ catalogProgress.total || '…' }}</p>
      </div>
      <div v-else-if="catalogError" class="boot boot-err">
        游戏数据载入失败：{{ catalogError }}
        <p class="hint">检查 <code>public/db/</code> 下的 JSON 是否齐全。</p>
      </div>
      <GeneratorWorkbench v-else-if="mode === 'script'" />
      <SaveWorkbench v-else />
    </main>

    <div class="toasts">
      <div v-for="t in toastList" :key="t.id" class="toast" :class="`tt-${t.tone}`">
        {{ t.message }}
      </div>
    </div>

    <AboutDialog v-if="showAbout" @close="showAbout = false" />
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100vh;
  min-height: 0;
}

.top {
  height: var(--top-h);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 16px;
  background: var(--lacquer-800);
  border-bottom: 1px solid var(--lacquer-550);
  box-shadow: 0 1px 0 var(--gold-wash);
}

.brand {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.brand-mark {
  font-family: var(--font-display);
  font-size: 16px;
  font-weight: 700;
  color: var(--cinnabar-bright);
  border: 1.5px solid var(--cinnabar-dim);
  border-radius: 2px;
  width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  background: var(--cinnabar-wash);
}
.brand-name {
  font-family: var(--font-display);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--rice-100);
}
.brand-sub {
  font-size: 11px;
  color: var(--ink-500);
  letter-spacing: 0.18em;
}

.modes {
  display: flex;
  gap: 2px;
  padding: 2px;
  background: var(--lacquer-900);
  border: 1px solid var(--lacquer-550);
  border-radius: var(--r-sm);
}
.mode {
  padding: 5px 15px;
  border: none;
  background: transparent;
  color: var(--rice-300);
  cursor: pointer;
  border-radius: 2px;
  font-size: 12.5px;
  transition: background 0.12s, color 0.12s;
}
.mode:hover {
  color: var(--rice-100);
}
.mode.on {
  background: var(--solid-bg);
  color: var(--solid-fg);
  font-weight: 600;
}

.hero {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
.hero-label {
  font-size: 11px;
  letter-spacing: 0.12em;
  color: var(--ink-400);
  font-family: var(--font-mono);
}
.hero-input {
  width: 132px;
}
.top > .btn {
  margin-left: auto;
}
.hero + .btn,
.theme-btn + .btn {
  margin-left: 0;
}
.theme-btn {
  font-family: var(--font-display);
  letter-spacing: 0.14em;
  color: var(--ink-400);
}
.theme-btn:hover {
  color: var(--gold-bright);
}

.body {
  flex: 1;
  min-height: 0;
  display: flex;
}

.boot {
  margin: auto;
  color: var(--ink-400);
  text-align: center;
}
.boot p {
  margin: 0 0 4px;
}
.boot-num {
  font-size: 11px;
  color: var(--ink-500);
}
.boot-err {
  color: var(--cinnabar-bright);
}

.toasts {
  position: fixed;
  bottom: 18px;
  right: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 60;
  pointer-events: none;
}
.toast {
  background: var(--lacquer-700);
  border: 1px solid var(--lacquer-500);
  border-left-width: 2px;
  border-radius: var(--r-sm);
  padding: 9px 14px;
  font-size: 12.5px;
  color: var(--rice-100);
  box-shadow: var(--shadow-pop);
  animation: rise 0.18s ease-out;
  max-width: 380px;
}
.tt-ok {
  border-left-color: var(--celadon);
}
.tt-warn {
  border-left-color: var(--amber);
}
.tt-err {
  border-left-color: var(--cinnabar);
}
.tt-info {
  border-left-color: var(--gold);
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}

@media (max-width: 900px) {
  .top {
    gap: 10px;
    padding: 0 10px;
  }
  .brand-sub {
    display: none;
  }
  .hero-input {
    width: 104px;
  }
}
</style>
