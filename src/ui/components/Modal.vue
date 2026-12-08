<script setup>
import { onMounted, onUnmounted } from 'vue'

defineProps({
  title: { type: String, default: '' },
  width: { type: String, default: '520px' },
})
const emit = defineEmits(['close'])

function onKey(e) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => document.addEventListener('keydown', onKey))
onUnmounted(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="mask" @click.self="$emit('close')">
    <div class="dlg" :style="{ width }" role="dialog" aria-modal="true">
      <header class="dlg-head">
        <h3>{{ title }}</h3>
        <button class="btn btn-ghost btn-sm" type="button" @click="$emit('close')">关闭</button>
      </header>
      <div class="dlg-body scroll-y"><slot /></div>
      <footer v-if="$slots.footer" class="dlg-foot"><slot name="footer" /></footer>
    </div>
  </div>
</template>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  background: var(--mask-bg);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
  padding: 24px;
  animation: fade 0.14s ease-out;
}
.dlg {
  max-width: 100%;
  max-height: 86vh;
  display: flex;
  flex-direction: column;
  background: var(--lacquer-800);
  border: 1px solid var(--lacquer-500);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-pop);
  animation: pop 0.16s cubic-bezier(0.2, 1.2, 0.4, 1);
}
.dlg-head {
  display: flex;
  align-items: center;
  padding: 13px 18px;
  border-bottom: 1px solid var(--lacquer-550);
}
.dlg-head h3 {
  font-size: 14px;
  font-family: var(--font-display);
  letter-spacing: 0.08em;
}
.dlg-head .btn {
  margin-left: auto;
}
.dlg-body {
  padding: 18px;
  min-height: 0;
}
.dlg-foot {
  padding: 12px 18px;
  border-top: 1px solid var(--lacquer-550);
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
@keyframes fade {
  from {
    opacity: 0;
  }
}
@keyframes pop {
  from {
    opacity: 0;
    transform: scale(0.98) translateY(6px);
  }
}
</style>
