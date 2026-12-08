<script setup>
import { computed, ref } from 'vue'
import TheSeal from './TheSeal.vue'

const props = defineProps({
  script: { type: Object, default: null }, // GeneratedScript
})

const copied = ref('')
const errors = computed(() => (props.script?.issues ?? []).filter((i) => i.level === 'error'))
const warns = computed(() => (props.script?.issues ?? []).filter((i) => i.level === 'warn'))
const blocks = computed(() => props.script?.blocks ?? [])
const usable = computed(() => blocks.value.length > 0 && errors.value.length === 0)

const fullText = computed(() =>
  blocks.value
    .map((b) => (blocks.value.length > 1 ? `# ── ${b.title} ──\n${b.code}` : b.code))
    .join('\n\n'),
)

async function copy(text, tag) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
  copied.value = tag
  setTimeout(() => (copied.value = ''), 1400)
}

function download() {
  const name = `${props.script?.fileName || 'gm_script'}.py`
  const header = [
    '# 枪火重生 GM 脚本（Python）',
    '#',
    '# 用法：放进 <游戏目录>\\Scripts\\，在 GM 编辑器里打开执行。',
    '# 依赖：同目录放置 Utils.py；每个代码块都已自行导入，不需要预先执行。',
    '',
  ].join('\n')
  const blob = new Blob([header + fullText.value + '\n'], { type: 'text/x-python;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}
</script>

<template>
  <aside class="out">
    <div class="out-head">
      <span class="eyebrow">产出</span>
      <h3>Python 脚本</h3>
    </div>

    <div v-if="errors.length" class="out-issues">
      <p v-for="(e, i) in errors" :key="i" class="issue err">{{ e.message }}</p>
    </div>
    <div v-if="warns.length" class="out-issues">
      <p v-for="(w, i) in warns" :key="i" class="issue warn">{{ w.message }}</p>
    </div>

    <template v-if="usable">
      <div v-for="(b, i) in blocks" :key="i" class="block">
        <div class="block-head">
          <span class="block-title">{{ b.title }}</span>
          <button class="btn btn-ghost btn-sm" type="button" @click="copy(b.code, `b${i}`)">
            {{ copied === `b${i}` ? '已复制' : '复制' }}
          </button>
        </div>
        <p v-if="b.note" class="block-note">{{ b.note }}</p>
        <pre class="code"><code>{{ b.code }}</code></pre>
      </div>

      <div class="out-actions">
        <button class="btn btn-primary" type="button" @click="copy(fullText, 'all')">
          {{ copied === 'all' ? '已复制全部' : '复制全部' }}
        </button>
        <button class="btn" type="button" @click="download">下载 .py</button>
      </div>

      <TheSeal
        label="依赖"
        tone="cinnabar"
        :lines="[...(script.usedApis ?? []), '每段已导入 Utils.py']"
      />
    </template>

    <p v-else-if="!errors.length" class="out-idle">
      左边配置好之后，脚本会实时出现在这里。
    </p>
  </aside>
</template>

<style scoped>
.out {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  min-height: 0;
}
.out-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--lacquer-550);
}
.out-head h3 {
  font-size: 14px;
}
.out-issues {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.issue {
  margin: 0;
  font-size: 12px;
  padding: 7px 10px;
  border-radius: var(--r-sm);
  line-height: 1.55;
}
.issue.err {
  background: var(--cinnabar-wash);
  border-left: 2px solid var(--cinnabar);
  color: var(--cinnabar-bright);
}
.issue.warn {
  background: var(--amber-wash);
  border-left: 2px solid var(--amber);
  color: var(--amber);
}
.block-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.block-title {
  font-size: 12px;
  color: var(--gold);
  font-weight: 600;
  letter-spacing: 0.03em;
}
.block-head .btn {
  margin-left: auto;
}
.block-note {
  margin: 0 0 5px;
  font-size: 11.5px;
  color: var(--ink-400);
}
.code {
  margin: 0 0 4px;
  padding: 11px 12px;
  background: var(--lacquer-900);
  border: 1px solid var(--lacquer-600);
  border-radius: var(--r-sm);
  font-size: 11.5px;
  line-height: 1.62;
  color: var(--rice-200);
  /* 用 pre-wrap 而不是 pre：窄侧栏里横向滚动等于把代码藏起来，
     缩进照样保留，复制拿到的仍是原文 */
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  tab-size: 4;
}
.out-actions {
  display: flex;
  gap: 8px;
}
.out-actions .btn {
  flex: 1;
}
.out-idle {
  color: var(--ink-500);
  font-size: 12px;
  margin: 0;
  padding: 24px 0;
  text-align: center;
}
</style>
