<script setup>
import Modal from './Modal.vue'
defineEmits(['close'])
</script>

<template>
  <Modal title="使用说明" width="640px" @close="$emit('close')">
    <section class="blk">
      <h4>脚本怎么用</h4>
      <p>
        脚本是 Python，不再是 Lua。放进 <code>&lt;游戏目录&gt;\Scripts\</code>，在 GM 编辑器里打开执行；
        或者直接复制粘贴进去跑。
      </p>
      <p class="ok">
        把 <code>Utils.py</code> 放在同一个 <code>Scripts</code> 目录即可。生成的每个代码块都带有
        <code>from Utils import Utils</code>，能单独复制执行，不需要先手工运行工具库，也不依赖
        上一次执行留下的 globals。
      </p>
      <p>
        右侧代码框底下那枚印章列的就是这段脚本依赖的接口，照着核对就行。
      </p>
    </section>

    <section class="blk">
      <h4>存档编辑怎么用</h4>
      <p>
        存档在 <code>%USERPROFILE%\AppData\LocalLow\Duoyi\Gunfire Reborn\</code> 下的
        <code>user_1.dat</code> 之类的文件。拖进来就能改。
      </p>
      <p class="ok">
        全程在你自己的浏览器里完成——解密、改、重新加密、算校验码，一个字节都不会上传。
        没有后端，也就没有会话过期和排队。
      </p>
      <p>
        导出前会先给你看改动清单，导出后工具会把刚生成的文件重新解一遍自检。原始存档始终留在内存里，
        随时能对比或还原。
      </p>
    </section>

    <section class="blk">
      <h4>英雄 ID</h4>
      <p>
        顶栏那个 ID 是局内英雄对象的 ID，不是账号 ID。在 URL 后面加
        <code>?heroId=268437481</code> 可以自动填。
      </p>
    </section>

    <section class="blk">
      <h4>免责</h4>
      <p class="dim">
        仅供学习和研究使用。修改存档有风险，改之前自己留一份备份。
      </p>
    </section>
  </Modal>
</template>

<style scoped>
.blk {
  margin-bottom: 18px;
}
.blk:last-child {
  margin-bottom: 0;
}
h4 {
  font-size: 13px;
  color: var(--gold);
  margin-bottom: 6px;
  letter-spacing: 0.05em;
}
p {
  margin: 0 0 7px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--rice-300);
}
code {
  font-family: var(--font-mono);
  font-size: 11.5px;
  background: var(--lacquer-900);
  padding: 1px 5px;
  border-radius: 2px;
  color: var(--gold-bright);
}
.warn {
  color: var(--amber);
}
.ok {
  color: var(--celadon-bright);
}
.dim {
  color: var(--ink-400);
}
</style>
