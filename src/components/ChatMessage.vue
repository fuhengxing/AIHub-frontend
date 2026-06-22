<template>
  <div class="message" :class="{ 'message-user': isUser }">
    <div class="avatar">
      <UserCircleIcon v-if="isUser" class="icon" />
      <ComputerDesktopIcon v-else class="icon" :class="{ 'assistant': !isUser }" />
    </div>
    <div class="content">
      <div class="text-container">
        <div class="text" ref="contentRef" v-if="isUser">
          {{ message.content }}
        </div>
        <div class="text markdown-content" ref="contentRef" v-else v-html="processedContent"></div>
        <div class="message-actions">
          <button class="action-btn" @click="copyContent" :title="copyButtonTitle">
            <DocumentDuplicateIcon v-if="!copied" class="action-icon" />
            <CheckIcon v-else class="action-icon copied" />
          </button>
          <button
            v-if="message?.id"
            class="action-btn danger"
            title="删除该组对话"
            @click.stop="$emit('delete-message-pair', index)"
          >
            <TrashIcon class="action-icon" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, nextTick, ref, watch } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { UserCircleIcon, ComputerDesktopIcon, DocumentDuplicateIcon, CheckIcon, TrashIcon } from '@heroicons/vue/24/outline'
import hljs from 'highlight.js'
import 'highlight.js/styles/github-dark.css'

const contentRef = ref(null)
const copied = ref(false)
const copyButtonTitle = computed(() => copied.value ? '已复制' : '复制内容')

// 配置 marked
marked.setOptions({
  breaks: true,
  gfm: true,
  sanitize: false
})

// 处理内容
const processContent = (content) => {
  if (!content) return ''

  // 分析内容中的 think 标签
  let result = ''
  let isInThinkBlock = false
  let currentBlock = ''

  // 逐字符分析，处理 think 标签
  for (let i = 0; i < content.length; i++) {
    if (content.slice(i, i + 7) === '<think>') {
      isInThinkBlock = true
      if (currentBlock) {
        // 将之前的普通内容转换为 HTML
        result += marked.parse(currentBlock)
      }
      currentBlock = ''
      i += 6 // 跳过 <think>
      continue
    }

    if (content.slice(i, i + 8) === '</think>') {
      isInThinkBlock = false
      // 将 think 块包装在特殊 div 中
      result += `<div class="think-block">${marked.parse(currentBlock)}</div>`
      currentBlock = ''
      i += 7 // 跳过 </think>
      continue
    }

    currentBlock += content[i]
  }

  // 处理剩余内容
  if (currentBlock) {
    if (isInThinkBlock) {
      result += `<div class="think-block">${marked.parse(currentBlock)}</div>`
    } else {
      result += marked.parse(currentBlock)
    }
  }

  // 净化处理后的 HTML
  const cleanHtml = DOMPurify.sanitize(result, {
    ADD_TAGS: ['think', 'code', 'pre', 'span'],
    ADD_ATTR: ['class', 'language']
  })
  
  // 在净化后的 HTML 中查找代码块并添加复制按钮
  const tempDiv = document.createElement('div')
  tempDiv.innerHTML = cleanHtml
  
  // 查找所有代码块
  const preElements = tempDiv.querySelectorAll('pre')
  preElements.forEach(pre => {
    const code = pre.querySelector('code')
    if (code) {
      // 创建包装器
      const wrapper = document.createElement('div')
      wrapper.className = 'code-block-wrapper'
      
      // 添加复制按钮
      const copyBtn = document.createElement('button')
      copyBtn.className = 'code-copy-button'
      copyBtn.title = '复制代码'
      copyBtn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" class="code-copy-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      `
      
      // 添加成功消息
      const successMsg = document.createElement('div')
      successMsg.className = 'copy-success-message'
      successMsg.textContent = '已复制!'
      
      // 组装结构
      wrapper.appendChild(copyBtn)
      wrapper.appendChild(pre.cloneNode(true))
      wrapper.appendChild(successMsg)
      
      // 替换原始的 pre 元素
      pre.parentNode.replaceChild(wrapper, pre)
    }
  })
  
  return tempDiv.innerHTML
}

// 修改计算属性
const processedContent = computed(() => {
  if (!props.message.content) return ''
  return processContent(props.message.content)
})

// 为代码块添加复制功能
const setupCodeBlockCopyButtons = () => {
  if (!contentRef.value) return;
  
  const codeBlocks = contentRef.value.querySelectorAll('.code-block-wrapper');
  codeBlocks.forEach(block => {
    const copyButton = block.querySelector('.code-copy-button');
    const codeElement = block.querySelector('code');
    const successMessage = block.querySelector('.copy-success-message');
    
    if (copyButton && codeElement) {
      // 移除旧的事件监听器
      const newCopyButton = copyButton.cloneNode(true);
      copyButton.parentNode.replaceChild(newCopyButton, copyButton);
      
      // 添加新的事件监听器
      newCopyButton.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          const code = codeElement.textContent || '';
          await navigator.clipboard.writeText(code);
          
          // 显示成功消息
          if (successMessage) {
            successMessage.classList.add('visible');
            setTimeout(() => {
              successMessage.classList.remove('visible');
            }, 2000);
          }
        } catch (err) {
          console.error('复制代码失败:', err);
        }
      });
    }
  });
}

// 在内容更新后手动应用高亮和设置复制按钮
const highlightCode = async () => {
  await nextTick()
  if (contentRef.value) {
    contentRef.value.querySelectorAll('pre code').forEach((block) => {
      hljs.highlightElement(block)
    })
    
    // 设置代码块复制按钮
    setupCodeBlockCopyButtons()
  }
}

const props = defineProps({
  message: {
    type: Object,
    required: true
  },
  index: {
    type: Number,
    required: true
  }
})
defineEmits(['delete-message-pair'])

const isUser = computed(() => props.message.role === 'user')

// 复制内容到剪贴板
const copyContent = async () => {
  try {
    // 获取纯文本内容
    let textToCopy = props.message.content;
    
    // 如果是AI回复，需要去除HTML标签
    if (!isUser.value && contentRef.value) {
      // 创建临时元素来获取纯文本
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = processedContent.value;
      textToCopy = tempDiv.textContent || tempDiv.innerText || '';
    }
    
    await navigator.clipboard.writeText(textToCopy);
    copied.value = true;
    
    // 3秒后重置复制状态
    setTimeout(() => {
      copied.value = false;
    }, 3000);
  } catch (err) {
    console.error('复制失败:', err);
  }
}

// 监听内容变化
watch(() => props.message.content, () => {
  if (!isUser.value) {
    highlightCode()
  }
})

// 初始化时也执行一次
onMounted(() => {
  if (!isUser.value) {
    highlightCode()
  }
})

const formatTime = (timestamp) => {
  if (!timestamp) return ''
  return new Date(timestamp).toLocaleTimeString()
}
</script>

<style scoped lang="scss">
.message {
  display: flex;
  margin-bottom: 1.5rem;
  gap: 0.9rem;

  &.message-user {
    flex-direction: row-reverse;

    .content {
      align-items: flex-end;

      .text-container .message-actions {
        left: auto;
        right: 0;
      }

      .text {
        color: #fff;
        border-radius: 1.2rem 1.2rem 0.25rem 1.2rem;
        background: linear-gradient(135deg, var(--primary), #00aef0 52%, var(--primary-2));
        border: 1px solid rgba(255, 255, 255, 0.22);
        box-shadow: 0 16px 36px rgba(0, 124, 240, 0.22);
      }
    }

    .avatar {
      background: linear-gradient(135deg, var(--primary), var(--primary-2));
      box-shadow: 0 14px 32px rgba(0, 124, 240, 0.24);

      .icon {
        color: #fff;
      }
    }
  }

  .avatar {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 1rem;
    background: linear-gradient(135deg, rgba(255, 255, 255, 0.82), rgba(255, 255, 255, 0.46));
    border: 1px solid var(--border-color);
    box-shadow: 0 12px 30px rgba(15, 23, 42, 0.1);
    backdrop-filter: blur(14px);

    .icon {
      width: 1.55rem;
      height: 1.55rem;
      color: var(--primary);
      padding: 0;
      border-radius: 0;
      transition: transform 0.3s ease;

      &.assistant {
        color: var(--accent-purple);
        background: transparent;
      }
    }

    &:hover .icon {
      transform: scale(1.08) rotate(-4deg);
    }
  }

  .content {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    max-width: min(80%, 960px);

    .text-container {
      position: relative;
      padding-bottom: 2rem;

      .message-actions {
        position: absolute;
        top: calc(100% - 1.6rem);
        left: 0;
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.2s ease, transform 0.2s ease;
        transform: translateY(-2px);
      }

      &:hover .message-actions,
      &:focus-within .message-actions {
        opacity: 1;
        pointer-events: auto;
        transform: translateY(0);
      }

      .action-btn {
        width: 1.75rem;
        height: 1.75rem;
        border: 1px solid var(--border-color);
        border-radius: 999px;
        background: var(--surface-strong);
        color: var(--text-muted);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        backdrop-filter: blur(10px);
        transition: all 0.2s ease;

        .action-icon {
          width: 0.95rem;
          height: 0.95rem;

          &.copied {
            color: #22c55e;
          }
        }

        &:hover {
          color: var(--primary);
          border-color: rgba(0, 223, 216, 0.38);
          box-shadow: 0 8px 20px rgba(0, 124, 240, 0.12);
          transform: translateY(-1px);
        }

        &.danger:hover {
          background: #ff4d4f;
          color: #fff;
          border-color: #ff4d4f;
        }
      }
    }

    .text {
      padding: 1rem 1.05rem;
      border-radius: 1.2rem 1.2rem 1.2rem 0.25rem;
      line-height: 1.62;
      white-space: pre-wrap;
      color: var(--text-color);
      background: rgba(255, 255, 255, 0.68);
      border: 1px solid var(--border-color);
      box-shadow: 0 14px 34px rgba(15, 23, 42, 0.08);
      backdrop-filter: blur(16px);

      .cursor {
        animation: blink 1s infinite;
      }

      :deep(.think-block) {
        position: relative;
        padding: 0.85rem 1rem 0.85rem 1.5rem;
        margin: 0.6rem 0;
        color: var(--text-muted);
        font-style: italic;
        border-left: 4px solid var(--primary-2);
        background: rgba(0, 124, 240, 0.05);
        border-radius: 0 0.85rem 0.85rem 0;
        opacity: 1;
        transform: translateX(0);
        transition: opacity 0.3s ease, transform 0.3s ease;

        &::before {
          content: '思考';
          position: absolute;
          top: -0.75rem;
          left: 1rem;
          padding: 0 0.5rem;
          font-size: 0.75rem;
          background: var(--surface-strong);
          border: 1px solid var(--border-color);
          border-radius: 999px;
          color: var(--primary);
          font-style: normal;
        }

        &:not(:first-child) {
          animation: slideIn 0.3s ease forwards;
        }
      }

      :deep(pre) {
        background: #0f172a;
        padding: 1rem;
        border-radius: 0.85rem;
        overflow-x: auto;
        margin: 0.65rem 0;
        border: 1px solid rgba(148, 163, 184, 0.22);

        code {
          background: transparent;
          padding: 0;
          color: #e2e8f0;
          font-family: ui-monospace, SFMono-Regular, SF Mono, Menlo, Consolas, Liberation Mono, monospace;
          font-size: 0.9rem;
          line-height: 1.5;
          tab-size: 2;
        }
      }

      :deep(.hljs) {
        color: #e2e8f0;
        background: transparent;
      }

      :deep(.hljs-keyword) { color: #7dd3fc; }
      :deep(.hljs-built_in) { color: #5eead4; }
      :deep(.hljs-type) { color: #c4b5fd; }
      :deep(.hljs-literal) { color: #67e8f9; }
      :deep(.hljs-number) { color: #fbbf24; }
      :deep(.hljs-regexp) { color: #f0abfc; }
      :deep(.hljs-string) { color: #86efac; }
      :deep(.hljs-subst) { color: #e2e8f0; }
      :deep(.hljs-symbol) { color: #fb923c; }
      :deep(.hljs-class) { color: #c4b5fd; }
      :deep(.hljs-function) { color: #93c5fd; }
      :deep(.hljs-title) { color: #93c5fd; }
      :deep(.hljs-params) { color: #e2e8f0; }
      :deep(.hljs-comment) { color: #94a3b8; }
      :deep(.hljs-doctag) { color: #f472b6; }
      :deep(.hljs-meta) { color: #94a3b8; }
      :deep(.hljs-section) { color: #38bdf8; }
      :deep(.hljs-name) { color: #34d399; }
      :deep(.hljs-attribute) { color: #38bdf8; }
      :deep(.hljs-variable) { color: #fb923c; }
    }
  }
}

@keyframes blink {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0;
  }
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateX(-10px);
  }

  to {
    opacity: 1;
    transform: translateX(0);
  }
}

.dark {
  .message {
    .avatar {
      background: rgba(15, 23, 42, 0.72);
    }

    &.message-user {
      .content .text-container .text {
        background: linear-gradient(135deg, #0066cc, #008fdf 48%, #00b8d9);
        color: #fff;
      }
    }

    .content {
      .text-container .action-btn {
        background: rgba(15, 23, 42, 0.78);
        color: #cbd5e1;
      }

      .text {
        background: rgba(15, 23, 42, 0.68);
        border-color: rgba(148, 163, 184, 0.16);

        :deep(.think-block) {
          background-color: rgba(0, 223, 216, 0.06);
          border-left-color: var(--primary-2);
          color: var(--text-muted);

          &::before {
            background: rgba(15, 23, 42, 0.94);
            color: var(--primary-2);
          }
        }

        :deep(pre) {
          background: #020617;
          border-color: rgba(148, 163, 184, 0.18);
        }
      }
    }
  }
}

.markdown-content {
  :deep(p) {
    margin: 0.5rem 0;

    &:first-child {
      margin-top: 0;
    }

    &:last-child {
      margin-bottom: 0;
    }
  }

  :deep(ul),
  :deep(ol) {
    margin: 0.5rem 0;
    padding-left: 1.5rem;
  }

  :deep(li) {
    margin: 0.25rem 0;
  }

  :deep(code) {
    background: rgba(0, 124, 240, 0.08);
    padding: 0.2em 0.4em;
    border-radius: 0.35rem;
    font-size: 0.9em;
    font-family: ui-monospace, monospace;
  }

  :deep(pre code) {
    background: transparent;
    padding: 0;
  }

  :deep(table) {
    border-collapse: collapse;
    margin: 0.5rem 0;
    width: 100%;
  }

  :deep(th),
  :deep(td) {
    border: 1px solid var(--border-color);
    padding: 0.5rem;
    text-align: left;
  }

  :deep(th) {
    background: rgba(0, 124, 240, 0.08);
  }

  :deep(blockquote) {
    margin: 0.5rem 0;
    padding-left: 1rem;
    border-left: 4px solid var(--primary-2);
    color: var(--text-muted);
  }

  :deep(.code-block-wrapper) {
    position: relative;
    margin: 1rem 0;
    border-radius: 0.85rem;
    overflow: hidden;
    border: 1px solid rgba(148, 163, 184, 0.18);

    .code-copy-button {
      position: absolute;
      top: 0.5rem;
      right: 0.5rem;
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #e6e6e6;
      cursor: pointer;
      padding: 0.3rem;
      border-radius: 999px;
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transition: opacity 0.2s, background-color 0.2s, transform 0.2s;
      z-index: 10;

      &:hover {
        background-color: rgba(0, 124, 240, 0.8);
        transform: translateY(-1px);
      }

      .code-copy-icon {
        width: 16px;
        height: 16px;
      }
    }

    &:hover .code-copy-button {
      opacity: 0.9;
    }

    pre {
      margin: 0;
      padding: 1rem;
      background: #0f172a;
      overflow-x: auto;

      code {
        background: transparent;
        padding: 0;
        font-family: ui-monospace, monospace;
      }
    }

    .copy-success-message {
      position: absolute;
      top: 0.5rem;
      right: 0.5rem;
      background: rgba(34, 197, 94, 0.92);
      color: white;
      padding: 0.28rem 0.55rem;
      border-radius: 999px;
      font-size: 0.75rem;
      opacity: 0;
      transform: translateY(-10px);
      transition: opacity 0.3s, transform 0.3s;
      pointer-events: none;
      z-index: 20;

      &.visible {
        opacity: 1;
        transform: translateY(0);
      }
    }
  }
}

.dark {
  .markdown-content {
    :deep(code) {
      background: rgba(0, 223, 216, 0.09);
    }

    :deep(th) {
      background: rgba(0, 223, 216, 0.08);
    }
  }
}
</style>