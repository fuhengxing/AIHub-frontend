<template>
  <div class="chat-pdf" :class="{ 'dark': isDark }">
    <div class="chat-container">
      <!-- 左侧边栏 -->
      <div class="sidebar">
        <div class="sidebar-header">
          <a href="#" class="logo-link" @click="handleLogoClick">
            <DocumentTextIcon class="logo" />
            <h1 class="title">ChatPDF</h1>
          </a>
        </div>

        <div class="history-list">
          <div class="history-header">
            <span>历史记录</span>
            <button class="new-chat-btn" @click="startNewChat">
              <PlusIcon class="icon" />
              新聊天
            </button>
          </div>
          <div
            v-for="chat in chatHistory"
            :key="chat.id"
            class="history-item"
            :class="{ 'active': currentChatId === chat.id }"
            @click="loadChat(chat.id)"
          >
            <div class="history-main">
              <DocumentTextIcon class="icon" />
              <span class="title">{{ chat.title || 'PDF对话' }}</span>
            </div>
            <button
              class="delete-chat-btn"
              title="删除PDF对话"
              @click.stop="deleteChat(chat.id)"
            >
              <TrashIcon class="icon" />
              删除
            </button>
          </div>
        </div>
      </div>
      
      <!-- 主要内容区域 -->
      <div class="chat-main">
        <!-- 未上传文件时显示上传界面 -->
        <div v-if="!currentPdfName" class="upload-welcome">
          <h1 class="main-title">
            与任何 <span class="highlight">PDF</span> 对话
          </h1>
          <div 
            class="drop-zone"
            @dragover.prevent="handleDragOver"
            @dragleave.prevent="handleDragLeave"
            @drop.prevent="handleDrop"
            :class="{ 
              'dragging': isDragging,
              'uploading': isUploading 
            }"
          >
            <div class="upload-content">
              <!-- 添加上传状态显示 -->
              <div v-if="isUploading" class="upload-status">
                <div class="spinner"></div>
                <div class="upload-progress">
                  <p class="status-text">正在上传文件...</p>
                  <p class="filename">{{ uploadingFileName }}</p>
                </div>
              </div>
              <template v-else>
                <DocumentArrowUpIcon class="upload-icon" />
                <p class="upload-text">点击上传，或将PDF拖拽到此处</p>
                <input 
                  type="file"
                  accept=".pdf"
                  @change="handleFileUpload"
                  :disabled="isUploading"
                  class="file-input"
                >
                <button 
                  class="upload-button"
                  :class="{ 'uploading': isUploading }"
                  @click="triggerFileInput"
                >
                  <ArrowUpTrayIcon class="icon" />
                  上传PDF
                </button>
              </template>
            </div>
          </div>
        </div>

        <!-- 已上传文件时显示分栏界面 -->
        <div v-else class="split-view" :class="{ 'pdf-collapsed': isPdfPreviewCollapsed, 'editing-chunks': isEditingChunks }">
          <!-- PDF 预览组件 -->
          <PDFViewer
            v-if="!isPdfPreviewCollapsed"
            :file="pdfFile"
            :fileName="currentPdfName"
          />

          <!-- 聊天区域 -->
          <div class="chat-view">
            <div class="ready-toolbar">
              <button class="toggle-pdf-button" @click="isPdfPreviewCollapsed = !isPdfPreviewCollapsed">
                {{ isPdfPreviewCollapsed ? '显示PDF文档' : '收起PDF文档' }}
              </button>
              <button
                v-if="pdfStatus?.status === 'READY'"
                class="edit-chunks-button"
                :disabled="isLoadingChunks || isReindexing"
                @click="toggleReadyChunkEditor"
              >
                {{ isEditingChunks ? '收起切块管理' : '编辑切块' }}
              </button>
            </div>

            <div v-if="pdfStatus && pdfStatus.status !== 'READY'" class="pdf-review-panel">
              <div class="status-card" :class="pdfStatus.status?.toLowerCase()">
                <div>
                  <p class="status-label">PDF 状态</p>
                  <h3>{{ pdfStatusText }}</h3>
                  <p class="status-desc">{{ pdfStatusDescription }}</p>
                </div>
                <button
                  v-if="pdfStatus.status === 'REVIEW_REQUIRED'"
                  class="confirm-button"
                  :disabled="isIndexing || chunks.length === 0 || enabledChunkCount === 0"
                  @click="confirmIndex"
                >
                  {{ isIndexing ? '写入中...' : '确认切块并写入向量库' }}
                </button>
              </div>

              <div v-if="pdfStatus.status === 'PROCESSING' || pdfStatus.status === 'INDEXING'" class="processing-box">
                <div class="spinner"></div>
                <span>{{ pdfStatus.status === 'PROCESSING' ? '正在解析 PDF 并生成切块...' : '正在写入向量库...' }}</span>
              </div>

              <div v-if="pdfStatus.status === 'FAILED'" class="error-box">
                {{ pdfStatus.errorMessage || 'PDF 处理失败，请重新上传。' }}
              </div>

              <div v-if="pdfStatus.status === 'REVIEW_REQUIRED'" class="chunk-review">
                <div class="chunk-review-header">
                  <div>
                    <h3>切块审核</h3>
                    <p>共 {{ chunks.length }} 个切块，已启用 {{ enabledChunkCount }} 个。可以修改内容或关闭不需要写入向量库的切块。</p>
                  </div>
                  <button class="refresh-button" :disabled="isLoadingChunks" @click="loadChunks">
                    {{ isLoadingChunks ? '刷新中...' : '刷新切块' }}
                  </button>
                </div>

                <div class="chunks-list">
                  <div v-for="chunk in chunks" :key="chunk.id" class="chunk-item" :class="{ disabled: !chunk.enabled }">
                    <div class="chunk-meta">
                      <span class="chunk-index-label">第 {{ chunk.chunkIndex + 1 }} 段内容</span>
                      <span v-if="chunk.pageNumber">来源：第 {{ chunk.pageNumber }} 页</span>
                      <span class="chunk-status-tag">{{ chunkStatusText(chunk.status) }}</span>
                      <label class="chunk-switch">
                        <input type="checkbox" v-model="chunk.enabled" @change="saveChunk(chunk)">
                        启用
                      </label>
                    </div>
                    <textarea
                      v-model="chunk.content"
                      :disabled="!chunk.enabled || savingChunkIds.includes(chunk.id) || isInsertingChunk"
                      class="chunk-content"
                      rows="5"
                    ></textarea>
                    <div class="chunk-actions">
                      <span v-if="savingChunkIds.includes(chunk.id)">保存中...</span>
                      <span v-if="deletingChunkIds.includes(chunk.id)">删除中...</span>
                      <button :disabled="savingChunkIds.includes(chunk.id) || deletingChunkIds.includes(chunk.id) || isInsertingChunk" @click="saveChunk(chunk)">保存切块</button>
                      <button class="insert-chunk-button" :disabled="savingChunkIds.includes(chunk.id) || deletingChunkIds.includes(chunk.id) || isInsertingChunk" @click="openInsertChunkEditor(chunk)">
                        <PlusIcon class="icon" />
                        在此后新增切块
                      </button>
                      <button class="delete-chunk-button" :disabled="savingChunkIds.includes(chunk.id) || deletingChunkIds.includes(chunk.id) || isInsertingChunk" @click="deleteChunk(chunk)">
                        <TrashIcon class="icon" />
                        删除切块
                      </button>
                    </div>
                    <div v-if="insertAfterChunk?.id === chunk.id" class="chunk-item inline-insert-chunk" :class="{ disabled: !newChunkEnabled }">
                      <div class="chunk-meta">
                        <span class="chunk-index-label">新增：第 {{ chunk.chunkIndex + 2 }} 段内容</span>
                        <span class="chunk-status-tag">待新增</span>
                        <label class="chunk-switch">
                          <input type="checkbox" v-model="newChunkEnabled" :disabled="isInsertingChunk">
                          启用
                        </label>
                      </div>
                      <textarea
                        v-model="newChunkContent"
                        :disabled="!newChunkEnabled || isInsertingChunk"
                        class="chunk-content"
                        rows="5"
                        placeholder="请输入新增切块内容"
                      ></textarea>
                      <div class="chunk-actions">
                        <span v-if="isInsertingChunk">新增中...</span>
                        <button class="cancel-insert-button" :disabled="isInsertingChunk" @click="closeInsertChunkEditor">取消</button>
                        <button :disabled="isInsertingChunk || !newChunkContent.trim()" @click="insertChunk">确认新增</button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <template v-else>
              <div v-if="isEditingChunks" class="chunk-editor-workspace">
                <div class="chunk-editor-header">
                  <div>
                    <p class="editor-label">PDF 切块管理</p>
                    <h2>重新整理知识内容</h2>
                    <p>共 {{ chunks.length }} 个切块，已启用 {{ enabledChunkCount }} 个。修改后点击“重新写入向量库”才会影响后续对话。</p>
                  </div>
                  <div class="ready-editor-actions">
                    <button class="refresh-button" :disabled="isLoadingChunks || isReindexing" @click="loadChunks">
                      {{ isLoadingChunks ? '刷新中...' : '刷新切块' }}
                    </button>
                    <button class="confirm-button" :disabled="isReindexing || enabledChunkCount === 0" @click="reindexPdf">
                      {{ isReindexing ? '重写中...' : '重新写入向量库' }}
                    </button>
                  </div>
                </div>

                <div class="chunks-list ready-chunks-list">
                  <template v-for="chunk in chunks" :key="chunk.id">
                    <div class="chunk-item ready-chunk-item" :class="{ disabled: !chunk.enabled }">
                      <div class="chunk-meta ready-chunk-meta">
                        <div class="chunk-title-group">
                          <span class="chunk-index-label">切块 #{{ chunk.chunkIndex + 1 }}</span>
                          <span v-if="chunk.pageNumber">第 {{ chunk.pageNumber }} 页</span>
                          <span class="chunk-status-tag">{{ chunkStatusText(chunk.status) }}</span>
                        </div>
                        <label class="chunk-switch">
                          <input type="checkbox" v-model="chunk.enabled" @change="saveChunk(chunk)">
                          启用
                        </label>
                      </div>
                      <textarea
                        v-model="chunk.content"
                        :disabled="!chunk.enabled || savingChunkIds.includes(chunk.id) || isReindexing || isInsertingChunk"
                        class="chunk-content ready-chunk-content"
                        rows="10"
                      ></textarea>
                      <div class="chunk-actions">
                        <span v-if="savingChunkIds.includes(chunk.id)">保存中...</span>
                        <span v-if="deletingChunkIds.includes(chunk.id)">删除中...</span>
                        <button :disabled="savingChunkIds.includes(chunk.id) || deletingChunkIds.includes(chunk.id) || isReindexing || isInsertingChunk" @click="saveChunk(chunk)">保存切块</button>
                        <button class="insert-chunk-button" :disabled="savingChunkIds.includes(chunk.id) || deletingChunkIds.includes(chunk.id) || isReindexing || isInsertingChunk" @click="openInsertChunkEditor(chunk)">
                          <PlusIcon class="icon" />
                          在此后新增切块
                        </button>
                        <button class="delete-chunk-button" :disabled="savingChunkIds.includes(chunk.id) || deletingChunkIds.includes(chunk.id) || isReindexing || isInsertingChunk" @click="deleteChunk(chunk)">
                          <TrashIcon class="icon" />
                          删除切块
                        </button>
                      </div>
                    </div>
                    <!-- 新增切块放在同级，而不是嵌套在内部 -->
                    <div v-if="insertAfterChunk?.id === chunk.id" class="chunk-item ready-chunk-item inline-insert-chunk ready-insert-chunk" :class="{ disabled: !newChunkEnabled }">
                      <div class="chunk-meta ready-chunk-meta">
                        <div class="chunk-title-group">
                          <span class="chunk-index-label">新增切块 #{{ chunk.chunkIndex + 2 }}</span>
                          <span class="chunk-status-tag">待新增</span>
                        </div>
                        <label class="chunk-switch">
                          <input type="checkbox" v-model="newChunkEnabled" :disabled="isInsertingChunk">
                          启用
                        </label>
                      </div>
                      <textarea
                        v-model="newChunkContent"
                        :disabled="!newChunkEnabled || isReindexing || isInsertingChunk"
                        class="chunk-content ready-chunk-content"
                        rows="10"
                        placeholder="请输入新增切块内容"
                      ></textarea>
                      <div class="chunk-actions">
                        <span v-if="isInsertingChunk">新增中...</span>
                        <button class="cancel-insert-button" :disabled="isInsertingChunk" @click="closeInsertChunkEditor">取消</button>
                        <button :disabled="isInsertingChunk || !newChunkContent.trim()" @click="insertChunk">确认新增</button>
                      </div>
                    </div>
                  </template>
                </div>
              </div>

              <div v-else class="messages" ref="messagesRef">
                <ChatMessage
                  v-for="(message, index) in currentMessages"
                  :key="index"
                  :message="message"
                  :index="index"
                  :is-stream="isStreaming && index === currentMessages.length - 1"
                  @delete-message-pair="deleteMessagePair"
                />
              </div>

              <div v-if="!isEditingChunks" class="input-area">
                <textarea
                  v-model="userInput"
                  @keydown.enter.prevent="sendMessage()"
                  :placeholder="chatInputPlaceholder"
                  rows="1"
                  ref="inputRef"
                  :disabled="!canChat"
                ></textarea>
                <button
                  class="send-button"
                  @click="sendMessage()"
                  :disabled="isStreaming || !userInput.trim() || !canChat"
                >
                  <PaperAirplaneIcon class="icon" />
                </button>
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, nextTick, watch, onUnmounted } from 'vue'
import { useDark } from '@vueuse/core'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { 
  DocumentArrowUpIcon,
  DocumentTextIcon,
  PaperAirplaneIcon,
  ArrowUpTrayIcon,
  PlusIcon,
  TrashIcon
} from '@heroicons/vue/24/outline'
import ChatMessage from '../components/ChatMessage.vue'
import { chatAPI } from '../services/api'
import { useRouter } from 'vue-router'
import PDFViewer from '../components/PDFViewer.vue'

const isDark = useDark()
const router = useRouter()
const messagesRef = ref(null)
const inputRef = ref(null)
const userInput = ref('')
const isStreaming = ref(false)
const isUploading = ref(false)
const currentChatId = ref(null)
const currentMessages = ref([])
const chatHistory = ref([])
const currentPdfName = ref('')
const isPdfPreviewCollapsed = ref(false)
const isDragging = ref(false)
const BASE_URL = 'http://localhost:8080'
const currentPdfId = ref('')
const pdfStatus = ref(null)
const chunks = ref([])
const isLoadingChunks = ref(false)
const isIndexing = ref(false)
const isEditingChunks = ref(false)
const isReindexing = ref(false)
const savingChunkIds = ref([])
const deletingChunkIds = ref([])
const insertAfterChunk = ref(null)
const newChunkContent = ref('')
const newChunkEnabled = ref(true)
const isInsertingChunk = ref(false)
let statusTimer = null

const enabledChunkCount = computed(() => chunks.value.filter(chunk => chunk.enabled).length)
const canChat = computed(() => pdfStatus.value?.status === 'READY')
const pdfStatusText = computed(() => {
  const statusTextMap = {
    PROCESSING: '正在解析',
    REVIEW_REQUIRED: '等待审核',
    INDEXING: '正在写入向量库',
    READY: '可开始对话',
    FAILED: '处理失败'
  }
  return statusTextMap[pdfStatus.value?.status] || pdfStatus.value?.status || '未知状态'
})
const pdfStatusDescription = computed(() => {
  const status = pdfStatus.value?.status
  if (status === 'PROCESSING') return '上传成功，系统正在读取 PDF 并生成可编辑切块。'
  if (status === 'REVIEW_REQUIRED') return '切块已生成，请审核、编辑或禁用切块后确认写入向量库。'
  if (status === 'INDEXING') return '正在把启用的切块写入向量库，完成后即可对话。'
  if (status === 'FAILED') return pdfStatus.value?.errorMessage || 'PDF 处理失败。'
  if (status === 'READY') return 'PDF 已准备完成，可以开始提问。'
  return '正在获取 PDF 状态。'
})
const chatInputPlaceholder = computed(() => canChat.value ? '请输入您的问题...' : '请先完成 PDF 切块审核')

const chunkStatusText = (status) => {
  const statusMap = {
    PENDING_REVIEW: '待确认',
    EDITED: '已修改',
    DISABLED: '已停用',
    INDEXED: '已写入知识库'
  }
  return statusMap[status] || '未知状态'
}

// 配置 marked
marked.setOptions({
  breaks: true,
  gfm: true,
  sanitize: false
})

// 自动调整输入框高度
const adjustTextareaHeight = () => {
  const textarea = inputRef.value
  if (textarea) {
    textarea.style.height = 'auto'
    textarea.style.height = textarea.scrollHeight + 'px'
  }
}

// 滚动到底部
const scrollToBottom = async () => {
  await nextTick()
  if (messagesRef.value) {
    messagesRef.value.scrollTop = messagesRef.value.scrollHeight
  }
}

// 添加下载状态
const isDownloadingPdf = ref(false)

// 添加 pdfFile ref
const pdfFile = ref(null)

const stopStatusPolling = () => {
  if (statusTimer) {
    clearInterval(statusTimer)
    statusTimer = null
  }
}

// 修改资源清理函数
const cleanupResources = () => {
  stopStatusPolling()
  currentPdfName.value = ''
  currentMessages.value = []
  pdfFile.value = null
  currentChatId.value = null
  currentPdfId.value = ''
  pdfStatus.value = null
  chunks.value = []
  savingChunkIds.value = []
  deletingChunkIds.value = []
  insertAfterChunk.value = null
  newChunkContent.value = ''
  newChunkEnabled.value = true
  isInsertingChunk.value = false
  isIndexing.value = false
  isEditingChunks.value = false
  isReindexing.value = false
  isLoadingChunks.value = false
  isDownloadingPdf.value = false
  isPdfPreviewCollapsed.value = false
  isUploading.value = false
  uploadingFileName.value = ''
  userInput.value = ''
  isStreaming.value = false

  // 重置输入框高度
  if (inputRef.value) {
    inputRef.value.style.height = 'auto'
  }
}

// 修改 logo 点击处理
const handleLogoClick = (event) => {
  event.preventDefault()
  cleanupResources()
  router.push('/')
}

// 修改 startNewChat 方法
const startNewChat = () => {
  try {
    // 清理所有状态
    cleanupResources()
    
    // 重置文件相关状态
    pdfFile.value = null
    currentPdfName.value = ''
    currentChatId.value = null
    
    // 重置消息
    currentMessages.value = []
    
    // 重置上传状态
    isUploading.value = false
    uploadingFileName.value = ''
    
    // 重置输入
    userInput.value = ''
    if (inputRef.value) {
      inputRef.value.style.height = 'auto'
    }
    
    // 重置滚动位置
    if (messagesRef.value) {
      messagesRef.value.scrollTop = 0
    }
  } catch (error) {
    console.error('开始新对话失败:', error)
  }
}

const loadPdfStatus = async () => {
  if (!currentChatId.value) return

  try {
    const status = await chatAPI.getPdfStatus(currentChatId.value, currentPdfId.value)
    pdfStatus.value = status
    currentPdfId.value = status.pdfId || currentPdfId.value

    if (status.status === 'REVIEW_REQUIRED') {
      await loadChunks()
      stopStatusPolling()
    }

    if (status.status === 'READY' || status.status === 'FAILED') {
      stopStatusPolling()
    }
  } catch (error) {
    console.error('查询 PDF 状态失败:', error)
  }
}

const startStatusPolling = () => {
  stopStatusPolling()
  loadPdfStatus()
  statusTimer = setInterval(loadPdfStatus, 2000)
}

const loadChunks = async () => {
  if (!currentChatId.value) return

  try {
    isLoadingChunks.value = true
    chunks.value = await chatAPI.getPdfChunks(currentChatId.value, currentPdfId.value)
  } catch (error) {
    console.error('加载 PDF 切块失败:', error)
    showMessage(error.message || '加载 PDF 切块失败', 'error')
  } finally {
    isLoadingChunks.value = false
  }
}

const saveChunk = async (chunk) => {
  if (!chunk?.id) return

  const confirmed = window.confirm('确认保存这段切块内容吗？保存后会更新数据库中的切块内容。')
  if (!confirmed) {
    await loadChunks()
    return
  }

  try {
    savingChunkIds.value.push(chunk.id)
    await chatAPI.updatePdfChunk(chunk.id, {
      content: chunk.content,
      enabled: chunk.enabled
    })
    chunk.status = chunk.enabled ? 'EDITED' : 'DISABLED'
    showMessage('切块保存成功', 'success')
  } catch (error) {
    console.error('保存切块失败:', error)
    showMessage(error.message || '保存切块失败', 'error')
  } finally {
    savingChunkIds.value = savingChunkIds.value.filter(id => id !== chunk.id)
  }
}

const openInsertChunkEditor = async (chunk) => {
  if (!chunk?.id) return
  if (insertAfterChunk.value?.id === chunk.id) {
    closeInsertChunkEditor()
    return
  }
  insertAfterChunk.value = chunk
  newChunkContent.value = ''
  newChunkEnabled.value = true

  // 等待DOM更新后聚焦到输入框
  await nextTick()
  // 选择正确的textarea - 优先选择ready状态下的
  const textarea = document.querySelector('.ready-insert-chunk .chunk-content') ||
                   document.querySelector('.inline-insert-chunk .chunk-content')
  if (textarea) {
    textarea.focus()
    // 滚动到可见区域
    textarea.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

const closeInsertChunkEditor = () => {
  if (isInsertingChunk.value) return
  insertAfterChunk.value = null
  newChunkContent.value = ''
  newChunkEnabled.value = true
}

// 显示消息提示
const showMessage = (message, type = 'success') => {
  // 根据类型设置颜色
  const colors = {
    success: '#10b981',
    error: '#ef4444',
    warning: '#f59e0b',
    info: '#3b82f6'
  }
  const bgColor = colors[type] || colors.info

  // 创建消息元素
  const messageEl = document.createElement('div')
  messageEl.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 16px 24px;
    background: ${bgColor};
    color: white;
    border-radius: 8px;
    box-shadow: 0 10px 25px rgba(0,0,0,0.2);
    z-index: 9999;
    font-size: 14px;
    max-width: 400px;
    transform: translateX(120%);
    transition: transform 0.3s ease;
    display: flex;
    align-items: center;
    gap: 8px;
  `
  messageEl.textContent = message
  document.body.appendChild(messageEl)

  // 显示动画
  setTimeout(() => {
    messageEl.style.transform = 'translateX(0)'
  }, 10)

  // 3秒后自动隐藏
  setTimeout(() => {
    messageEl.style.transform = 'translateX(120%)'
    setTimeout(() => {
      if (document.body.contains(messageEl)) {
        document.body.removeChild(messageEl)
      }
    }, 300)
  }, 3000)
}

const insertChunk = async () => {
  if (!currentChatId.value || !currentPdfId.value || !insertAfterChunk.value?.id) return
  const content = newChunkContent.value.trim()
  if (!content) {
    showMessage('请输入新增切块内容', 'warning')
    return
  }

  try {
    isInsertingChunk.value = true
    await chatAPI.insertPdfChunk(currentChatId.value, {
      pdfId: currentPdfId.value,
      afterChunkId: insertAfterChunk.value.id,
      content,
      enabled: newChunkEnabled.value
    })

    const insertIndex = insertAfterChunk.value.chunkIndex + 1
    insertAfterChunk.value = null
    newChunkContent.value = ''
    newChunkEnabled.value = true

    await loadChunks()
    await loadPdfStatus()

    // 滚动到新切块位置
    await nextTick()
    const chunksList = document.querySelector('.chunks-list')
    if (chunksList) {
      const chunkItems = chunksList.querySelectorAll('.chunk-item')
      const targetChunk = chunkItems[insertIndex]
      if (targetChunk) {
        targetChunk.scrollIntoView({ behavior: 'smooth', block: 'center' })
        // 添加高亮效果
        targetChunk.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.3)'
        setTimeout(() => {
          targetChunk.style.boxShadow = ''
        }, 2000)
      }
    }

    if (pdfStatus.value?.status === 'READY') {
      showMessage('新增切块成功。请点击”重新写入向量库”后，新切块才会参与对话。', 'success')
    } else {
      showMessage('新增切块成功，请确认切块后写入向量库。', 'success')
    }
  } catch (error) {
    console.error('新增切块失败:', error)
    showMessage(error.message || '新增切块失败', 'error')
  } finally {
    isInsertingChunk.value = false
  }
}

const deleteChunk = async (chunk) => {
  if (!chunk?.id) return

  const confirmed = window.confirm('确认删除该切块吗？删除后 MySQL 记录和已写入的向量都会被删除。')
  if (!confirmed) return

  try {
    deletingChunkIds.value.push(chunk.id)
    await chatAPI.deletePdfChunk(chunk.id)
    chunks.value = chunks.value.filter(item => item.id !== chunk.id)
    await loadPdfStatus()
    showMessage('切块删除成功', 'success')
  } catch (error) {
    console.error('删除切块失败:', error)
    showMessage(error.message || '删除切块失败', 'error')
  } finally {
    deletingChunkIds.value = deletingChunkIds.value.filter(id => id !== chunk.id)
  }
}

const confirmIndex = async () => {
  if (!currentChatId.value || !currentPdfId.value) return
  if (enabledChunkCount.value === 0) {
    showMessage('至少需要启用一个切块', 'warning')
    return
  }

  try {
    isIndexing.value = true
    await chatAPI.confirmPdfIndex(currentChatId.value, currentPdfId.value)
    pdfStatus.value = {
      ...pdfStatus.value,
      status: 'INDEXING'
    }
    startStatusPolling()
    showMessage('开始写入向量库...', 'info')
  } catch (error) {
    console.error('确认写入向量库失败:', error)
    showMessage(error.message || '确认写入向量库失败', 'error')
  } finally {
    isIndexing.value = false
  }
}

const toggleReadyChunkEditor = async () => {
  isEditingChunks.value = !isEditingChunks.value
  if (isEditingChunks.value) {
    isPdfPreviewCollapsed.value = false
    await loadChunks()
  }
}

const reindexPdf = async () => {
  if (!currentChatId.value || !currentPdfId.value) return
  if (enabledChunkCount.value === 0) {
    showMessage('至少需要启用一个切块', 'warning')
    return
  }

  try {
    isReindexing.value = true
    await chatAPI.reindexPdf(currentChatId.value, currentPdfId.value)
    await loadPdfStatus()
    await loadChunks()
    isEditingChunks.value = false
    showMessage('重新写入向量库成功', 'success')
  } catch (error) {
    console.error('重新写入向量库失败:', error)
    showMessage(error.message || '重新写入向量库失败', 'error')
  } finally {
    isReindexing.value = false
  }
}

const deleteChat = async (chatId) => {
  if (!chatId) return

  const confirmed = window.confirm('确认删除这条 PDF 对话吗？删除后聊天记录、PDF文件、切块和向量数据都会被删除。')
  if (!confirmed) return

  try {
    await chatAPI.deleteConversation(chatId)
    showMessage('对话删除成功', 'success')
  } catch (error) {
    console.error('删除PDF对话失败:', error)
    showMessage(error.message || '删除失败，请稍后重试。', 'error')
    return
  }

  chatHistory.value = chatHistory.value.filter(chat => chat.id !== chatId)

  if (currentChatId.value !== chatId) return

  cleanupResources()
  if (chatHistory.value.length > 0) {
    await loadChat(chatHistory.value[0].id)
  }
}

// 修改 loadChat 方法
const loadChat = async (chatId) => {
  if (!chatId) return
  
  cleanupResources()
  currentChatId.value = chatId
  
  try {
    // 加载消息历史
    const messages = await chatAPI.getChatMessages(chatId, 'pdf')
    currentMessages.value = messages.map(msg => ({
      ...msg,
      isMarkdown: msg.role === 'assistant'
    }))

    // 从服务器获取 PDF
    isDownloadingPdf.value = true
    const response = await fetch(`${BASE_URL}/ai/pdf/file/${chatId}`)
    if (!response.ok) throw new Error('获取 PDF 失败')
    
    // 获取文件名
    const contentDisposition = response.headers.get('content-disposition')
    let filename = 'document.pdf'
    if (contentDisposition) {
      const matches = contentDisposition.match(/filename=["']?([^"']+)["']?/)
      if (matches && matches[1]) {
        filename = decodeURIComponent(matches[1])
      }
    }
    
    // 更新当前文件名和历史记录中的标题
    currentPdfName.value = filename
    const chatIndex = chatHistory.value.findIndex(c => c.id === chatId)
    if (chatIndex !== -1) {
      chatHistory.value[chatIndex].title = filename
    }
    
    const blob = await response.blob()
    pdfFile.value = new File([blob], filename, { type: 'application/pdf' })

    await loadPdfStatus()
    if (pdfStatus.value?.status === 'PROCESSING' || pdfStatus.value?.status === 'INDEXING') {
      startStatusPolling()
    }
  } catch (error) {
    console.error('加载失败:', error)
    const errorMessage = {
      role: 'assistant',
      content: '加载失败，请重试。',
      timestamp: new Date(),
      isMarkdown: true
    }
    currentMessages.value.push(errorMessage)
  } finally {
    isDownloadingPdf.value = false
  }
}

// 加载聊天历史
const loadChatHistory = async () => {
  try {
    const history = await chatAPI.getChatHistory('pdf')
    chatHistory.value = history || []
    if (history && history.length > 0) {
      await loadChat(history[0].id)
    }
  } catch (error) {
    console.error('加载聊天历史失败:', error)
    chatHistory.value = []
  }
}

const uploadPdfFile = async (file) => {
  if (file.type !== 'application/pdf') {
    showMessage('请上传 PDF 文件', 'warning')
    return
  }

  isUploading.value = true
  uploadingFileName.value = file.name

  try {
    const uploadChatId = currentChatId.value || `pdf_${Date.now()}`
    const data = await chatAPI.uploadPdf(uploadChatId, file)

    currentChatId.value = data.chatId || uploadChatId
    currentPdfId.value = data.pdfId || ''
    pdfStatus.value = {
      chatId: currentChatId.value,
      pdfId: currentPdfId.value,
      status: data.status || 'PROCESSING',
      originalName: file.name
    }
    currentPdfName.value = file.name
    pdfFile.value = file
    chunks.value = []

    const newChat = {
      id: currentChatId.value,
      title: `PDF对话: ${file.name.slice(0, 20)}${file.name.length > 20 ? '...' : ''}`
    }

    if (!chatHistory.value.some(chat => chat.id === currentChatId.value)) {
      chatHistory.value = [newChat, ...chatHistory.value]
    }

    currentMessages.value = []
    startStatusPolling()
    showMessage('PDF上传成功，正在处理...', 'success')
  } catch (error) {
    console.error('上传失败:', error)
    showMessage(error.message || '文件上传失败，请重试', 'error')
  } finally {
    isUploading.value = false
    uploadingFileName.value = ''
  }
}

// 处理文件拖放
const handleDrop = async (event) => {
  event.preventDefault()
  isDragging.value = false

  const files = event.dataTransfer.files
  if (files.length === 0) return

  await uploadPdfFile(files[0])
}

// 处理拖拽悬停
const handleDragOver = (event) => {
  event.preventDefault()
  isDragging.value = true
}

// 处理拖拽离开
const handleDragLeave = (event) => {
  event.preventDefault()
  isDragging.value = false
}

const triggerFileInput = () => {
  const fileInput = document.querySelector('.file-input')
  fileInput.click()
}

// 添加上传文件名状态（如果还没有的话）
const uploadingFileName = ref('')

const deleteMessagePair = async (messageIndex) => {
  const clickedMessage = currentMessages.value[messageIndex]
  if (!clickedMessage) return

  const indexesToDelete = [messageIndex]
  if (clickedMessage.role === 'user' && currentMessages.value[messageIndex + 1]?.role === 'assistant') {
    indexesToDelete.push(messageIndex + 1)
  }
  if (clickedMessage.role === 'assistant' && currentMessages.value[messageIndex - 1]?.role === 'user') {
    indexesToDelete.push(messageIndex - 1)
  }

  const uniqueIndexes = [...new Set(indexesToDelete)].sort((a, b) => b - a)
  const targetMessages = uniqueIndexes.map(index => currentMessages.value[index]).filter(Boolean)
  const idsToDelete = targetMessages.map(message => message.id).filter(Boolean)

  if (!idsToDelete.length) {
    showMessage('当前消息尚未持久化，无法删除。请刷新后重试。', 'warning')
    return
  }

  const confirmed = window.confirm('确认删除该条用户消息及对应回复吗？')
  if (!confirmed) return

  try {
    await Promise.all(idsToDelete.map(id => chatAPI.deleteHistoryRecord(id)))
    showMessage('消息删除成功', 'success')
  } catch (error) {
    console.error('删除PDF消息失败:', error)
    showMessage(error.message || '删除失败，请稍后重试。', 'error')
    return
  }

  uniqueIndexes.forEach(index => {
    currentMessages.value.splice(index, 1)
  })
}

// 修改 sendMessage 方法
const sendMessage = async () => {
  if (!userInput.value.trim() || isStreaming.value || !canChat.value) return
  
  // 添加用户消息到聊天记录
  const userMessage = {
    role: 'user',
    content: userInput.value,
    timestamp: new Date()
  }
  currentMessages.value.push(userMessage)
  
  // 清空输入框并调整高度
  const input = userInput.value
  userInput.value = ''
  if (inputRef.value) {
    inputRef.value.style.height = 'auto'
  }
  
  // 滚动到底部
  await scrollToBottom()
  
  // 添加一个空的助手消息作为流式响应的容器
  const assistantMessageIndex = currentMessages.value.length
  currentMessages.value.push({
    role: 'assistant',
    content: '',
    timestamp: new Date(),
    isMarkdown: true
  })
  
  try {
    isStreaming.value = true
    
    // 发送请求到服务器
    const reader = await chatAPI.sendPdfMessage(input, currentChatId.value)
    const decoder = new TextDecoder()
    let result = ''
    
    // 处理流式响应
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      
      const chunk = decoder.decode(value, { stream: true })
      console.log('收到流式响应块:', chunk)
      result += chunk
      
      // 使用索引直接替换整个消息对象，强制触发响应式更新
      currentMessages.value[assistantMessageIndex] = {
        role: 'assistant',
        content: result,
        timestamp: new Date(),
        isMarkdown: true
      }
      
      // 确保 DOM 更新并滚动到底部
      await nextTick()
      await scrollToBottom()
    }
    
  } catch (error) {
    console.error('发送消息失败:', error)
    currentMessages.value[assistantMessageIndex] = {
      role: 'assistant',
      content: '发送消息失败，请重试。',
      timestamp: new Date(),
      isMarkdown: true
    }
  } finally {
    isStreaming.value = false
    await scrollToBottom()
  }
}

// 同样需要修改文件上传处理函数
const handleFileUpload = async (event) => {
  const files = event.target.files
  if (files.length === 0) return

  await uploadPdfFile(files[0])
  event.target.value = ''
}

// 处理ESC键取消新增
const handleEscKey = (event) => {
  if (event.key === 'Escape' && insertAfterChunk.value) {
    closeInsertChunkEditor()
  }
}

// 监听清理事件
onMounted(() => {
  loadChatHistory()
  adjustTextareaHeight()
  window.addEventListener('keydown', handleEscKey)
})

onUnmounted(() => {
  stopStatusPolling()
  window.removeEventListener('keydown', handleEscKey)
  // 移除事件监听器
  window.removeEventListener('cleanupChatPDF', cleanupResources)
})
</script>

<style scoped lang="scss">
.chat-pdf {
  position: fixed;
  top: 64px;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  background: var(--bg-color);
  overflow: hidden;

  .chat-container {
    flex: 1;
    display: flex;
    max-width: 1800px;
    width: 100%;
    margin: 0 auto;
    padding: 1.5rem 2rem;
    gap: 1.5rem;
    height: 100%;
    overflow: hidden;
  }

  .sidebar {
    width: 300px;
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(10px);
    border-radius: 1rem;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    
    .sidebar-header {
      padding: 1.5rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      border-bottom: 1px solid rgba(0, 0, 0, 0.05);

      .logo-link {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        text-decoration: none;
        color: inherit;
        transition: opacity 0.2s;
        
        &:hover {
          opacity: 0.8;
        }
      }

      .logo {
        width: 2rem;
        height: 2rem;
        color: #9333ea;
      }

      .title {
        font-size: 1.5rem;
        font-weight: bold;
        background: linear-gradient(120deg, #9333ea 0%, #c026d3 100%);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
      }
    }
    
    .history-list {
      flex: 1;
      overflow-y: auto;
      padding: 1rem 0;
      
      .history-header {
        padding: 0.5rem 1.5rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        
        span {
          font-size: 0.875rem;
          font-weight: 500;
          color: #666;
          text-transform: uppercase;
        }

        .new-chat-btn {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.5rem 0.75rem;
          border: none;
          border-radius: 0.5rem;
          background: #9333ea;
          color: white;
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.2s;

          &:hover {
            background: #7e22ce;
          }

          .icon {
            width: 1rem;
            height: 1rem;
          }
        }
      }
      
      .history-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.75rem 1.5rem;
        cursor: pointer;
        transition: background-color 0.2s;

        &:hover {
          background: rgba(0, 0, 0, 0.05);
        }

        &.active {
          background: rgba(147, 51, 234, 0.1);

          .history-main .icon {
            color: #9333ea;
          }

          .title {
            color: #9333ea;
          }
        }

        .history-main {
          min-width: 0;
          flex: 1;
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .icon {
          width: 1.25rem;
          height: 1.25rem;
          color: #666;
          flex-shrink: 0;
        }

        .title {
          flex: 1;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          color: #333;
        }

        .delete-chat-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          border: none;
          border-radius: 999px;
          padding: 0.28rem 0.55rem;
          font-size: 0.75rem;
          background: rgba(15, 23, 42, 0.06);
          color: #666;
          cursor: pointer;
          opacity: 0;
          pointer-events: none;
          transition: all 0.2s ease;

          .icon {
            width: 0.875rem;
            height: 0.875rem;
            color: currentColor;
          }

          &:hover {
            background: #ef4444;
            color: #fff;
          }
        }

        &:hover .delete-chat-btn {
          opacity: 1;
          pointer-events: auto;
        }
      }
    }
  }

  .chat-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(10px);
    border-radius: 1rem;
    overflow: hidden;

    .pdf-header {
      flex-shrink: 0;
      padding: 1rem 2rem;
      border-bottom: 1px solid rgba(0, 0, 0, 0.05);
      background: rgba(255, 255, 255, 0.98);
      display: flex;
      align-items: center;
      gap: 0.75rem;

      .icon {
        width: 1.5rem;
        height: 1.5rem;
        color: #666;
      }

      .filename {
        font-size: 1rem;
        color: #333;
      }
    }
    
    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 2rem;

      .empty-state {
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        color: #999;
        gap: 1rem;

        .big-icon {
          width: 4rem;
          height: 4rem;
          color: #ccc;
        }
      }
    }
    
    .input-area {
      flex-shrink: 0;
      padding: 1.5rem 2rem;
      background: rgba(255, 255, 255, 0.98);
      border-top: 1px solid rgba(0, 0, 0, 0.05);
      display: flex;
      gap: 1rem;
      align-items: flex-end;
      
      textarea {
        flex: 1;
        resize: none;
        border: 1px solid rgba(0, 0, 0, 0.1);
        background: white;
        border-radius: 0.75rem;
        padding: 1rem;
        color: inherit;
        font-family: inherit;
        font-size: 1rem;
        line-height: 1.5;
        max-height: 150px;
        
        &:focus {
          outline: none;
          border-color: #333;
          box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.1);
        }

        &:disabled {
          background: #f5f5f5;
          cursor: not-allowed;
        }
      }
      
      .send-button {
        background: #333;
        color: white;
        border: none;
        border-radius: 0.5rem;
        width: 2.5rem;
        height: 2.5rem;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background-color 0.3s;
        
        &:hover:not(:disabled) {
          background: #000;
        }
        
        &:disabled {
          background: #ccc;
          cursor: not-allowed;
        }
        
        .icon {
          width: 1.25rem;
          height: 1.25rem;
        }
      }
    }
  }
}

.dark {
  .sidebar {
    background: rgba(40, 40, 40, 0.95);

    .sidebar-header {
      border-bottom-color: rgba(255, 255, 255, 0.05);
    }

    .history-list {
      .history-header {
        span {
          color: #999;
        }

        .new-chat-btn {
          background: rgba(147, 51, 234, 0.8);

          &:hover {
            background: #9333ea;
          }
        }
      }

      .history-item {
        &:hover {
          background: rgba(255, 255, 255, 0.05);
        }

        &.active {
          background: rgba(147, 51, 234, 0.15);
        }

        .icon {
          color: #999;
        }

        .title {
          color: #fff;
        }

        .delete-chat-btn {
          background: rgba(255, 255, 255, 0.08);
          color: #cbd5e1;

          &:hover {
            background: #ef4444;
            color: #fff;
          }
        }
      }
    }
  }
  
  .chat-main {
    background: rgba(40, 40, 40, 0.95);
    
    .pdf-header {
      background: rgba(30, 30, 30, 0.98);
      border-bottom-color: rgba(255, 255, 255, 0.05);

      .icon {
        color: #999;
      }

      .filename {
        color: #fff;
      }
    }

    .messages {
      .empty-state {
        color: #666;

        .big-icon {
          color: #444;
        }
      }
    }

    .input-area {
      background: rgba(30, 30, 30, 0.98);
      border-top-color: rgba(255, 255, 255, 0.05);
      
      textarea {
        background: rgba(50, 50, 50, 0.95);
        border-color: rgba(255, 255, 255, 0.1);
        color: white;
        
        &:focus {
          border-color: #666;
          box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.1);
        }

        &:disabled {
          background: rgba(30, 30, 30, 0.95);
        }
      }
    }
  }
}

.upload-welcome {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  gap: 3rem;

  .main-title {
    font-size: 3rem;
    font-weight: bold;
    text-align: center;

    .highlight {
      color: #9333ea;
      background: linear-gradient(120deg, #9333ea 0%, #c026d3 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
  }

  .drop-zone {
    width: 100%;
    max-width: 600px;
    min-height: 300px;
    border: 2px dashed #e5e7eb;
    border-radius: 1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.3s ease;
    background: rgba(255, 255, 255, 0.5);
    backdrop-filter: blur(10px);

    &.dragging {
      border-color: #9333ea;
      background: rgba(147, 51, 234, 0.05);
    }

    &.uploading {
      border-style: dashed;
      border-color: #007CF0;
      background: rgba(0, 124, 240, 0.05);
    }

    .upload-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;
      padding: 2rem;

      .upload-status {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1.5rem;

        .spinner {
          width: 48px;
          height: 48px;
          border: 4px solid rgba(0, 124, 240, 0.1);
          border-left-color: #007CF0;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .upload-progress {
          text-align: center;

          .status-text {
            font-size: 1.25rem;
            color: #007CF0;
            margin-bottom: 0.5rem;
          }

          .filename {
            font-size: 0.875rem;
            color: #666;
            max-width: 300px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
        }
      }

      .upload-icon {
        width: 4rem;
        height: 4rem;
        color: #9333ea;
      }

      .upload-text {
        font-size: 1.25rem;
        color: #666;
      }

      .file-input {
        display: none;
      }

      .upload-button {
        background: #9333ea;
        color: white;
        border: none;
        padding: 0.75rem 2rem;
        border-radius: 0.5rem;
        font-size: 1rem;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        cursor: pointer;
        transition: all 0.3s ease;

        &:hover {
          background: #7e22ce;
        }

        &.uploading {
          background: #9333ea80;
          cursor: not-allowed;
        }

        .icon {
          width: 1.25rem;
          height: 1.25rem;
        }
      }
    }
  }
}

.dark {
  .upload-welcome {
    .drop-zone {
      border-color: #444;
      background: rgba(40, 40, 40, 0.5);

      &.dragging {
        border-color: #9333ea;
        background: rgba(147, 51, 234, 0.1);
      }

      &.uploading {
        border-color: #007CF0;
        background: rgba(0, 124, 240, 0.1);
      }

      .upload-content {
        .upload-status {
          .spinner {
            border-color: rgba(0, 124, 240, 0.2);
            border-left-color: #007CF0;
          }

          .upload-progress {
            .status-text {
              color: #007CF0;
            }

            .filename {
              color: #999;
            }
          }
        }
      }
    }
  }
}

.split-view {
  flex: 1;
  display: flex;
  overflow: hidden;

  &.pdf-collapsed {
    .chat-view {
      max-width: none;
    }
  }

  &.editing-chunks:not(.pdf-collapsed) {
    .pdf-view {
      flex: 0 0 42%;
      max-width: 42%;
    }

    .chat-view {
      flex: 0 0 58%;
      max-width: 58%;
    }
  }

  .pdf-view {
    flex: 1;
    max-width: 50%;
    display: flex;
    flex-direction: column;
    border-right: 1px solid rgba(0, 0, 0, 0.1);
    background: #fff;

    .pdf-header {
      padding: 1rem 1.5rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      background: #f8f9fa;
      border-bottom: 1px solid rgba(0, 0, 0, 0.1);

      .icon {
        width: 1.5rem;
        height: 1.5rem;
        color: #666;
      }

      .filename {
        flex: 1;
        font-weight: 500;
        color: #333;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .page-control {
        display: flex;
        align-items: center;
        gap: 0.5rem;

        .page-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 2rem;
          height: 2rem;
          border: none;
          border-radius: 0.375rem;
          background: #fff;
          color: #666;
          cursor: pointer;
          transition: all 0.2s;

          &:hover:not(:disabled) {
            background: #f0f0f0;
            color: #333;
          }

          &:disabled {
            opacity: 0.5;
            cursor: not-allowed;
          }

          .icon {
            width: 1.25rem;
            height: 1.25rem;
          }
        }

        .page-info {
          font-size: 0.875rem;
          color: #666;
          min-width: 4rem;
          text-align: center;
        }
      }
    }

    .pdf-content {
      position: relative;  // 添加相对定位
      flex: 1;
      overflow-y: auto;
      background: #f1f1f1;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;

      .pdf-loading {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1rem;
        z-index: 10;  // 确保加载提示在最上层
        background: rgba(255, 255, 255, 0.9);  // 添加半透明背景
        padding: 2rem;
        border-radius: 1rem;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);

        .loading-spinner {
          width: 48px;
          height: 48px;
          border: 4px solid rgba(0, 124, 240, 0.1);
          border-left-color: #007CF0;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .loading-text {
          color: #666;
          font-size: 1rem;
          font-weight: 500;
        }
      }

      canvas {
        background: #fff;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
        max-width: 100%;
        height: auto !important;
        flex-shrink: 0;
      }
    }
  }

  .chat-view {
    flex: 1;
    min-width: 400px;
    max-width: 50%;
    display: flex;
    flex-direction: column;
    background: #fff;

    .ready-toolbar {
      flex-shrink: 0;
      padding: 1rem 1.5rem;
      border-bottom: 1px solid rgba(0, 0, 0, 0.05);
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      background: rgba(255, 255, 255, 0.98);

      .toggle-pdf-button,
      .edit-chunks-button {
        border: none;
        border-radius: 0.5rem;
        background: #9333ea;
        color: white;
        padding: 0.625rem 1rem;
        cursor: pointer;

        &:hover:not(:disabled) {
          background: #7e22ce;
        }

        &:disabled {
          background: #cbd5e1;
          cursor: not-allowed;
        }
      }

      .toggle-pdf-button {
        background: #0f172a;

        &:hover:not(:disabled) {
          background: #1e293b;
        }
      }
    }

    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
    }

    .chunk-editor-workspace {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-height: 0;
      background: #f8fafc;
    }

    .chunk-editor-header {
      position: sticky;
      top: 0;
      z-index: 2;
      display: flex;
      justify-content: space-between;
      gap: 1.5rem;
      padding: 1.5rem 2rem;
      background: rgba(255, 255, 255, 0.96);
      border-bottom: 1px solid rgba(15, 23, 42, 0.08);
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.05);

      .editor-label {
        margin: 0 0 0.35rem;
        color: #9333ea;
        font-size: 0.875rem;
        font-weight: 700;
      }

      h2 {
        margin: 0 0 0.5rem;
        color: #111827;
        font-size: 1.5rem;
      }

      p {
        margin: 0;
        color: #64748b;
        line-height: 1.6;
      }
    }

    .ready-editor-actions {
      display: flex;
      flex-shrink: 0;
      gap: 0.75rem;
      align-items: flex-start;

      .confirm-button,
      .refresh-button {
        border: none;
        border-radius: 0.5rem;
        background: #9333ea;
        color: white;
        padding: 0.625rem 1rem;
        cursor: pointer;
        transition: background-color 0.2s;
        white-space: nowrap;

        &:hover:not(:disabled) {
          background: #7e22ce;
        }

        &:disabled {
          background: #cbd5e1;
          cursor: not-allowed;
        }
      }
    }

    .ready-chunks-list {
      flex: 1;
      overflow-y: auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(520px, 1fr));
      align-content: start;
      gap: 1.25rem;
      padding: 1.5rem 2rem 2rem;
      /* 确保grid容器有正确的布局 */
      grid-auto-flow: row;
    }

    /* READY状态下的新增切块样式 - 跨所有列居中显示 */
    .ready-insert-chunk {
      grid-column: 1 / -1 !important; /* 跨所有列 */
      max-width: 700px;
      margin: 0 auto !important;
      width: 100%;
      border: 2px dashed #0ea5e9 !important;
      background: linear-gradient(135deg, rgba(14, 165, 233, 0.05), rgba(14, 165, 233, 0.1)) !important;
    }

    /* 确保READY状态下的普通切块正常显示 */
    .ready-chunk-item:not(.ready-insert-chunk) {
      display: flex;
      flex-direction: column;
      min-height: 420px;
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.06);
    }

    .ready-chunk-item {
      display: flex;
      flex-direction: column;
      min-height: 420px;
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.06);
    }

    .ready-chunk-meta {
      align-items: flex-start;

      .chunk-title-group {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        align-items: center;
      }
    }

    .ready-chunk-content {
      flex: 1;
      min-height: 280px;
    }

    .ready-chunk-item {
      padding: 1.25rem;
      border-radius: 1rem;
      background: white;
      border: 1px solid #e5e7eb;

      &.disabled {
        opacity: 0.65;
      }

      .chunk-meta {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 1rem;
        color: #64748b;
        font-size: 0.875rem;
      }

      .chunk-index-label {
        font-weight: 700;
        color: #334155;
      }

      .chunk-status-tag {
        display: inline-flex;
        align-items: center;
        padding: 0.2rem 0.55rem;
        border-radius: 999px;
        background: rgba(147, 51, 234, 0.1);
        color: #7e22ce;
        font-weight: 600;
      }

      .chunk-switch {
        display: flex;
        align-items: center;
        gap: 0.375rem;
        cursor: pointer;
        white-space: nowrap;
      }

      .chunk-content {
        width: 100%;
        resize: vertical;
        border: 1px solid #e5e7eb;
        border-radius: 0.75rem;
        padding: 1rem;
        font-family: inherit;
        font-size: 0.95rem;
        line-height: 1.7;
        color: #111827;
        background: white;

        &:focus {
          outline: none;
          border-color: #9333ea;
          box-shadow: 0 0 0 3px rgba(147, 51, 234, 0.1);
        }

        &:disabled {
          background: #f1f5f9;
          cursor: not-allowed;
        }
      }

      .chunk-actions {
        margin-top: 1rem;
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 0.75rem;
        color: #64748b;
        font-size: 0.875rem;

        button {
          border: none;
          border-radius: 0.5rem;
          background: #9333ea;
          color: white;
          padding: 0.625rem 1rem;
          cursor: pointer;
          transition: background-color 0.2s;

          &:hover:not(:disabled) {
            background: #7e22ce;
          }

          &:disabled {
            background: #cbd5e1;
            cursor: not-allowed;
          }
        }

        .insert-chunk-button {
          display: inline-flex;
          align-items: center;
          gap: 0.375rem;
          background: #0ea5e9;
          transition: all 0.2s ease;

          &:hover:not(:disabled) {
            background: #0284c7;
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(14, 165, 233, 0.3);
          }

          &:active:not(:disabled) {
            transform: translateY(0);
          }

          .icon {
            width: 1rem;
            height: 1rem;
            transition: transform 0.2s ease;
          }

          &:hover:not(:disabled) .icon {
            transform: scale(1.1);
          }
        }

        .delete-chunk-button {
          display: inline-flex;
          align-items: center;
          gap: 0.375rem;
          background: #ef4444;
          transition: all 0.2s ease;

          &:hover:not(:disabled) {
            background: #dc2626;
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(239, 68, 68, 0.3);
          }

          &:active:not(:disabled) {
            transform: translateY(0);
          }

          .icon {
            width: 1rem;
            height: 1rem;
            transition: transform 0.2s ease;
          }

          &:hover:not(:disabled) .icon {
            transform: scale(1.1);
          }
        }
      }
    }

    .pdf-review-panel {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
      background: #f8fafc;

      .status-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.25rem;
        border-radius: 1rem;
        background: white;
        border: 1px solid rgba(147, 51, 234, 0.15);
        box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);
        margin-bottom: 1rem;

        .status-label {
          margin: 0 0 0.25rem;
          font-size: 0.875rem;
          color: #64748b;
        }

        h3 {
          margin: 0 0 0.5rem;
          color: #111827;
        }

        .status-desc {
          margin: 0;
          color: #64748b;
          line-height: 1.5;
        }
      }

      .confirm-button,
      .refresh-button,
      .chunk-actions button {
        border: none;
        border-radius: 0.5rem;
        background: #9333ea;
        color: white;
        padding: 0.625rem 1rem;
        cursor: pointer;
        transition: background-color 0.2s;

        &:hover:not(:disabled) {
          background: #7e22ce;
        }

        &:disabled {
          background: #cbd5e1;
          cursor: not-allowed;
        }
      }

      .processing-box,
      .error-box {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding: 1rem;
        border-radius: 0.75rem;
        background: white;
        color: #475569;
      }

      .error-box {
        color: #b91c1c;
        background: #fef2f2;
      }

      .spinner {
        width: 24px;
        height: 24px;
        border: 3px solid rgba(147, 51, 234, 0.15);
        border-left-color: #9333ea;
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }

      &.ready-editor {
        flex: 0 0 45%;
        border-bottom: 1px solid rgba(0, 0, 0, 0.05);
      }

      .ready-editor-actions {
        display: flex;
        gap: 0.75rem;
        align-items: center;
      }

      .chunk-review {
        .chunk-review-header {
          display: flex;
          justify-content: space-between;
          gap: 1rem;
          margin: 1.25rem 0;

          h3 {
            margin: 0 0 0.375rem;
            color: #111827;
          }

          p {
            margin: 0;
            color: #64748b;
            line-height: 1.5;
          }
        }

        .chunks-list {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .chunk-item {
          padding: 1rem;
          border-radius: 0.875rem;
          background: white;
          border: 1px solid #e5e7eb;

          &.disabled {
            opacity: 0.65;
          }

          .chunk-meta {
            display: flex;
            align-items: center;
            gap: 0.75rem;
            margin-bottom: 0.75rem;
            color: #64748b;
            font-size: 0.875rem;
            flex-wrap: wrap;
          }

          .chunk-index-label {
            font-weight: 700;
            color: #334155;
          }

          .chunk-status-tag {
            display: inline-flex;
            align-items: center;
            padding: 0.2rem 0.55rem;
            border-radius: 999px;
            background: rgba(147, 51, 234, 0.1);
            color: #7e22ce;
            font-weight: 600;
          }

          .chunk-switch {
            margin-left: auto;
            display: flex;
            align-items: center;
            gap: 0.375rem;
            cursor: pointer;
          }

          .chunk-content {
            width: 100%;
            resize: vertical;
            border: 1px solid #e5e7eb;
            border-radius: 0.5rem;
            padding: 0.75rem;
            font-family: inherit;
            line-height: 1.6;
            color: #111827;
            background: white;

            &:focus {
              outline: none;
              border-color: #9333ea;
              box-shadow: 0 0 0 2px rgba(147, 51, 234, 0.1);
            }

            &:disabled {
              background: #f1f5f9;
              cursor: not-allowed;
            }
          }

          .chunk-actions {
            margin-top: 0.75rem;
            display: flex;
            justify-content: flex-end;
            align-items: center;
            gap: 0.75rem;
            color: #64748b;
            font-size: 0.875rem;

            .insert-chunk-button {
              display: inline-flex;
              align-items: center;
              gap: 0.375rem;
              background: #0ea5e9;
              transition: all 0.2s ease;

              &:hover:not(:disabled) {
                background: #0284c7;
                transform: translateY(-1px);
                box-shadow: 0 4px 12px rgba(14, 165, 233, 0.3);
              }

              &:active:not(:disabled) {
                transform: translateY(0);
              }

              .icon {
                width: 1rem;
                height: 1rem;
                transition: transform 0.2s ease;
              }

              &:hover:not(:disabled) .icon {
                transform: scale(1.1);
              }
            }

            .delete-chunk-button {
              display: inline-flex;
              align-items: center;
              gap: 0.375rem;
              background: #ef4444;
              transition: all 0.2s ease;

              &:hover:not(:disabled) {
                background: #dc2626;
                transform: translateY(-1px);
                box-shadow: 0 4px 12px rgba(239, 68, 68, 0.3);
              }

              &:active:not(:disabled) {
                transform: translateY(0);
              }

              .icon {
                width: 1rem;
                height: 1rem;
                transition: transform 0.2s ease;
              }

              &:hover:not(:disabled) .icon {
                transform: scale(1.1);
              }
            }
          }
        }
      }
    }

    .input-area {
      flex-shrink: 0;
      padding: 1.5rem 2rem;
      background: rgba(255, 255, 255, 0.98);
      border-top: 1px solid rgba(0, 0, 0, 0.05);
      display: flex;
      gap: 1rem;
      align-items: flex-end;
      
      textarea {
        flex: 1;
        resize: none;
        border: 1px solid rgba(0, 0, 0, 0.1);
        background: white;
        border-radius: 0.75rem;
        padding: 1rem;
        color: inherit;
        font-family: inherit;
        font-size: 1rem;
        line-height: 1.5;
        max-height: 150px;
        
        &:focus {
          outline: none;
          border-color: #333;
          box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.1);
        }

        &:disabled {
          background: #f5f5f5;
          cursor: not-allowed;
        }
      }
      
      .send-button {
        background: #333;
        color: white;
        border: none;
        border-radius: 0.5rem;
        width: 2.5rem;
        height: 2.5rem;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background-color 0.3s;
        
        &:hover:not(:disabled) {
          background: #000;
        }
        
        &:disabled {
          background: #ccc;
          cursor: not-allowed;
        }
        
        .icon {
          width: 1.25rem;
          height: 1.25rem;
        }
      }
    }
  }
}

.dark {
  .split-view {
    .pdf-view {
      border-right-color: rgba(255, 255, 255, 0.1);
      background: #1a1a1a;

      .pdf-header {
        background: rgba(30, 30, 30, 0.98);
        border-bottom-color: rgba(255, 255, 255, 0.1);

        .icon {
          color: #999;
        }

        .filename {
          color: #fff;
        }

        .page-control {
          .page-btn {
            background: rgba(255, 255, 255, 0.1);
            color: #999;

            &:hover:not(:disabled) {
              background: rgba(255, 255, 255, 0.2);
              color: #fff;
            }
          }

          .page-info {
            color: #999;
          }
        }
      }

      .pdf-content {
        background: #0d0d0d;

        .pdf-loading {
          .loading-spinner {
            border-color: rgba(0, 124, 240, 0.2);
            border-left-color: #007CF0;
          }

          .loading-text {
            color: #999;
          }
        }

        canvas {
          background: #1a1a1a;
        }
      }
    }


    .chat-view {
      background: #1a1a1a;

      .ready-toolbar {
        background: rgba(30, 30, 30, 0.98);
        border-bottom-color: rgba(255, 255, 255, 0.05);
      }

      .chunk-editor-workspace {
        background: #0f172a;
      }

      .chunk-editor-header {
        background: rgba(15, 23, 42, 0.96);
        border-bottom-color: rgba(255, 255, 255, 0.08);

        h2 {
          color: #f8fafc;
        }

        p {
          color: #cbd5e1;
        }
      }

      .ready-chunk-item {
        background: #1e293b;
        border-color: rgba(255, 255, 255, 0.08);

        .chunk-meta,
        .chunk-actions {
          color: #cbd5e1;
        }

        .chunk-index-label {
          color: #f8fafc;
        }

        .chunk-status-tag {
          background: rgba(147, 51, 234, 0.24);
          color: #e9d5ff;
        }

        .chunk-content {
          background: #0f172a;
          border-color: rgba(255, 255, 255, 0.08);
          color: #f8fafc;

          &:disabled {
            background: #111827;
          }
        }
      }

      .pdf-review-panel {
        background: #0f172a;

        .status-card,
        .processing-box,
        .chunk-item {
          background: #1e293b;
          border-color: rgba(255, 255, 255, 0.08);
        }

        .status-card h3,
        .chunk-review-header h3 {
          color: #f8fafc;
        }

        .status-card .status-desc,
        .status-card .status-label,
        .chunk-review-header p,
        .chunk-meta,
        .chunk-actions {
          color: #cbd5e1;
        }

        .chunk-index-label {
          color: #f8fafc;
        }

        .chunk-status-tag {
          background: rgba(147, 51, 234, 0.24);
          color: #e9d5ff;
        }

        .chunk-content {
          background: #0f172a;
          border-color: rgba(255, 255, 255, 0.08);
          color: #f8fafc;

          &:disabled {
            background: #111827;
          }
        }
      }
    }
  }

  .inline-insert-chunk {
    margin-top: 1rem;
    border-style: dashed;
    border-color: rgba(14, 165, 233, 0.5);
    box-shadow: 0 10px 24px rgba(14, 165, 233, 0.08);

    .chunk-status-tag {
      background: rgba(14, 165, 233, 0.12);
      color: #0284c7;
    }

    .chunk-content::placeholder {
      color: #94a3b8;
    }

    .chunk-actions .cancel-insert-button {
      background: #e2e8f0;
      color: #334155;

      &:hover:not(:disabled) {
        background: #cbd5e1;
      }
    }
  }

  /* 深色模式下READY状态新增切块的样式 */
  .ready-insert-chunk {
    &.dark,
    .dark & {
      border-color: rgba(14, 165, 233, 0.6) !important;
      background: linear-gradient(135deg, rgba(14, 165, 233, 0.1), rgba(14, 165, 233, 0.15)) !important;
    }
  }
}

@media (max-width: 1024px) {
  .split-view {
    flex-direction: column;

    &.pdf-collapsed {
      .chat-view {
        height: 100%;
      }
    }

    .pdf-view {
      flex: none;
      max-width: none;
      height: 50vh;
      border-right: none;
      border-bottom: 1px solid rgba(0, 0, 0, 0.1);
    }

    .chat-view {
      flex: 1;
      width: 100%;
      max-width: none;
      min-width: 0;
      height: 50vh;

      .chunk-editor-header {
        flex-direction: column;
        padding: 1rem;
      }

      .ready-editor-actions {
        width: 100%;
        flex-wrap: wrap;
      }

      .ready-chunks-list {
        grid-template-columns: 1fr;
        padding: 1rem;
      }
    }
  }

  .dark .split-view .pdf-view {
    border-bottom-color: rgba(255, 255, 255, 0.1);
  }
}

@media (max-width: 768px) {
  .chat-pdf {
    .chat-container {
      padding: 0;
    }
    
    .sidebar {
      display: none;
    }
    
    .chat-main {
      border-radius: 0;
    }
  }
}

// 添加动画
@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

// 新增切块的滑入动画
@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

// 新增切块的高亮脉冲动画
@keyframes pulseHighlight {
  0%, 100% {
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.4);
  }
  50% {
    box-shadow: 0 0 0 8px rgba(16, 185, 129, 0);
  }
}

// 内联新增切块的动画
.inline-insert-chunk {
  animation: slideIn 0.3s ease-out;
}

</style> 