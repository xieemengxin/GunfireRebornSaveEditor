<script setup>
/*
 * 印 —— 本工具的签名元素。
 *
 * 它永远只表达一件事：这东西验过了。
 *   脚本面板上，印里是这段代码依赖的 Utils.* 接口；
 *   存档面板上，印里是内层 DES 特征码的校验结果。
 * 两处都是真实机制的可视化，不是装饰。
 */
defineProps({
  label: { type: String, required: true },
  lines: { type: Array, default: () => [] },
  tone: { type: String, default: 'cinnabar' }, // cinnabar | celadon | muted
})
</script>

<template>
  <div class="seal" :class="`seal-${tone}`" role="note" :aria-label="label">
    <div class="seal-label">{{ label }}</div>
    <ul v-if="lines.length" class="seal-lines mono">
      <li v-for="l in lines" :key="l">{{ l }}</li>
    </ul>
  </div>
</template>

<style scoped>
.seal {
  --seal-c: var(--cinnabar);
  --seal-b: var(--cinnabar-dim);
  --seal-w: var(--cinnabar-wash);
  position: relative;
  border: 1.5px solid var(--seal-b);
  border-radius: 2px;
  background: var(--seal-w);
  padding: 7px 10px 8px;
  min-width: 120px;
  animation: stamp 0.34s cubic-bezier(0.2, 1.6, 0.4, 1) both;
}
.seal-celadon {
  --seal-c: var(--celadon-bright);
  --seal-b: var(--celadon-dim);
  --seal-w: var(--celadon-wash);
}
.seal-muted {
  --seal-c: var(--ink-400);
  --seal-b: var(--lacquer-500);
  --seal-w: transparent;
}
.seal::after {
  content: '';
  position: absolute;
  inset: 2px;
  border: 1px solid var(--seal-b);
  border-radius: 1px;
  opacity: 0.45;
  pointer-events: none;
}
.seal-label {
  font-family: var(--font-display);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.3em;
  color: var(--seal-c);
  text-align: center;
  padding-bottom: 4px;
  border-bottom: 1px solid var(--seal-b);
  margin-bottom: 5px;
}
.seal-lines {
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: 10.5px;
  line-height: 1.65;
  color: var(--seal-c);
  opacity: 0.92;
}
@keyframes stamp {
  0% {
    transform: scale(1.35) rotate(-4deg);
    opacity: 0;
  }
  60% {
    transform: scale(0.97) rotate(0.5deg);
    opacity: 1;
  }
  100% {
    transform: scale(1) rotate(0deg);
    opacity: 1;
  }
}
</style>
