<template>
  <div class="ai-chat" :class="{ 'dark': isDark }">
    <div class="chat-container">
      <div class="sidebar">
        <div class="history-header">
          <h2>聊天记录</h2>
          <button class="new-chat" @click="startNewChat">
            <PlusIcon class="icon" />
            新对话
          </button>
        </div>
        <div class="history-list">
          <div 
            v-for="chat in chatHistory" 
            :key="chat.id"
            class="history-item"
            :class="{ 'active': currentChatId === chat.id }"
            @click="loadChat(chat.id)"
          >
            <div class="history-main">
              <ChatBubbleLeftRightIcon class="icon" />
              <span class="title">{{ chat.title || '新对话' }}</span>
            </div>
            <button
              class="delete-chat-btn"
              title="删除对话"
              @click.stop="deleteChat(chat.id)"
            >
              <TrashIcon class="icon" />
              删除
            </button>
          </div>
        </div>
      </div>
      
      <div class="chat-main">
        <div class="messages" ref="messagesRef">
          <ChatMessage
            v-for="(message, index) in currentMessages"
            :key="index"
            :message="message"
            :index="index"
            :is-stream="isStreaming && index === currentMessages.length - 1"
            @delete-message-pair="deleteMessagePair"
          />
        </div>
        
        <div class="input-area">
          <div v-if="selectedFiles.length > 0" class="selected-files">
            <div v-for="(file, index) in selectedFiles" :key="index" class="file-item">
              <div class="file-info">
                <DocumentIcon class="icon" />
                <span class="file-name">{{ file.name }}</span>
                <span class="file-size">({{ formatFileSize(file.size) }})</span>
              </div>
              <button class="remove-btn" @click="removeFile(index)">
                <XMarkIcon class="icon" />
              </button>
            </div>
          </div>

          <div class="input-row">
            <div class="model-select">
              <select v-model="selectedModel" :disabled="isStreaming">
                <option value="gpt-3.5-turbo">gpt-3.5-turbo</option>
                <option value="gpt-4o">gpt-4o</option>
                <option value="gemini">gemini</option>
                <option value="claude">claude</option>
              </select>
            </div>

            <div class="file-upload">
              <input 
                type="file" 
                ref="fileInput"
                @change="handleFileUpload"
                accept="image/*,audio/*,video/*"
                multiple
                class="hidden"
              >
              <button 
                class="upload-btn"
                @click="triggerFileInput"
                :disabled="isStreaming"
              >
                <PaperClipIcon class="icon" />
              </button>
            </div>

            <textarea
              v-model="userInput"
              @keydown.enter.prevent="sendMessage"
              :placeholder="getPlaceholder()"
              rows="1"
              ref="inputRef"
            ></textarea>
            <button 
              class="send-button" 
              @click="sendMessage"
              :disabled="isStreaming || (!userInput.trim() && !selectedFiles.length)"
            >
              <PaperAirplaneIcon class="icon" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue'
import { useDark } from '@vueuse/core'
import { 
  ChatBubbleLeftRightIcon, 
  PaperAirplaneIcon,
  PlusIcon,
  PaperClipIcon,
  DocumentIcon,
  XMarkIcon,
  TrashIcon
} from '@heroicons/vue/24/outline'
import ChatMessage from '../components/ChatMessage.vue'
import { chatAPI } from '../services/api'

const isDark = useDark()
const messagesRef = ref(null)
const inputRef = ref(null)
const userInput = ref('')
const isStreaming = ref(false)
const currentChatId = ref(null)
const currentMessages = ref([])
const chatHistory = ref([])
const fileInput = ref(null)
const selectedFiles = ref([])
const selectedModel = ref('gpt-3.5-turbo')

// 自动调整输入框高度
const adjustTextareaHeight = () => {
  const textarea = inputRef.value
  if (textarea) {
    textarea.style.height = 'auto'
    textarea.style.height = textarea.scrollHeight + 'px'
  }else{
    textarea.style.height = '50px'
  }
}

// 滚动到底部
const scrollToBottom = async () => {
  await nextTick()
  if (messagesRef.value) {
    messagesRef.value.scrollTop = messagesRef.value.scrollHeight
  }
}

// 文件类型限制
const FILE_LIMITS = {
  image: { 
    maxSize: 10 * 1024 * 1024,  // 单个文件 10MB
    maxFiles: 3,                 // 最多 3 个文件
    description: '图片文件'
  },
  audio: { 
    maxSize: 10 * 1024 * 1024,  // 单个文件 10MB
    maxDuration: 180,           // 3分钟
    maxFiles: 3,                // 最多 3 个文件
    description: '音频文件'
  },
  video: { 
    maxSize: 150 * 1024 * 1024, // 单个文件 150MB
    maxDuration: 40,            // 40秒
    maxFiles: 3,                // 最多 3 个文件
    description: '视频文件'
  }
}

// 触发文件选择
const triggerFileInput = () => {
  fileInput.value?.click()
}

// 检查文件是否符合要求
const validateFile = async (file) => {
  const type = file.type.split('/')[0]
  const limit = FILE_LIMITS[type]
  
  if (!limit) {
    return { valid: false, error: '不支持的文件类型' }
  }
  
  if (file.size > limit.maxSize) {
    return { valid: false, error: `文件大小不能超过${limit.maxSize / 1024 / 1024}MB` }
  }
  
  if ((type === 'audio' || type === 'video') && limit.maxDuration) {
    try {
      const duration = await getMediaDuration(file)
      if (duration > limit.maxDuration) {
        return { 
          valid: false, 
          error: `${type === 'audio' ? '音频' : '视频'}时长不能超过${limit.maxDuration}秒`
        }
      }
    } catch (error) {
      return { valid: false, error: '无法读取媒体文件时长' }
    }
  }
  
  return { valid: true }
}

// 获取媒体文件时长
const getMediaDuration = (file) => {
  return new Promise((resolve, reject) => {
    const element = file.type.startsWith('audio/') ? new Audio() : document.createElement('video')
    element.preload = 'metadata'
    
    element.onloadedmetadata = () => {
      resolve(element.duration)
      URL.revokeObjectURL(element.src)
    }
    
    element.onerror = () => {
      reject(new Error('无法读取媒体文件'))
      URL.revokeObjectURL(element.src)
    }
    
    element.src = URL.createObjectURL(file)
  })
}

// 修改文件上传处理函数
const handleFileUpload = async (event) => {
  const files = Array.from(event.target.files || [])
  if (!files.length) return
  
  // 检查所有文件类型是否一致
  const firstFileType = files[0].type.split('/')[0]
  const hasInconsistentType = files.some(file => file.type.split('/')[0] !== firstFileType)
  
  if (hasInconsistentType) {
    alert('请选择相同类型的文件（图片、音频或视频）')
    event.target.value = ''
    return
  }

  // 验证所有文件
  for (const file of files) {
    const { valid, error } = await validateFile(file)
    if (!valid) {
      alert(error)
      event.target.value = ''
      selectedFiles.value = []
      return
    }
  }

  // 检查文件总大小
  const totalSize = files.reduce((sum, file) => sum + file.size, 0)
  const limit = FILE_LIMITS[firstFileType]
  if (totalSize > limit.maxSize * 3) { // 允许最多3个文件的总大小
    alert(`${firstFileType === 'image' ? '图片' : firstFileType === 'audio' ? '音频' : '视频'}文件总大小不能超过${(limit.maxSize * 3) / 1024 / 1024}MB`)
    event.target.value = ''
    selectedFiles.value = []
    return
  }

  selectedFiles.value = files
}

// 修改文件输入提示
const getPlaceholder = () => {
  if (selectedFiles.value.length > 0) {
    const type = selectedFiles.value[0].type.split('/')[0]
    const desc = FILE_LIMITS[type].description
    return `已选择 ${selectedFiles.value.length} 个${desc}，可继续输入消息...`
  }
  return '输入消息，可上传图片、音频或视频...'
}

// 修改发送消息函数
const sendMessage = async () => {
  if (isStreaming.value) return
  if (!userInput.value.trim() && !selectedFiles.value.length) return
  
  const messageContent = userInput.value.trim()
  
  // 添加用户消息
  const userMessage = {
    role: 'user',
    content: messageContent,
    timestamp: new Date()
  }
  currentMessages.value.push(userMessage)
  
  // 清空输入
  userInput.value = ''
  adjustTextareaHeight()
  await scrollToBottom()
  
  // 准备发送数据
  const formData = new FormData()
  if (messageContent) {
    formData.append('prompt', messageContent)
  }
  selectedFiles.value.forEach(file => {
    formData.append('files', file)
  })
  
  // 添加助手消息占位
  const assistantMessage = {
    role: 'assistant',
    content: '',
    timestamp: new Date()
  }
  currentMessages.value.push(assistantMessage)
  isStreaming.value = true
  
  try {
    const reader = await chatAPI.sendMessage(formData, currentChatId.value, selectedModel.value)
    const decoder = new TextDecoder('utf-8')
    let accumulatedContent = ''  // 添加累积内容变量
    
    while (true) {
      try {
        const { value, done } = await reader.read()
        if (done) break
        
        // 累积新内容
        accumulatedContent += decoder.decode(value)  // 追加新内容
        
        await nextTick(() => {
          // 更新消息，使用累积的内容
          const updatedMessage = {
            ...assistantMessage,
            content: accumulatedContent  // 使用累积的内容
          }
          const lastIndex = currentMessages.value.length - 1
          currentMessages.value.splice(lastIndex, 1, updatedMessage)
        })
        await scrollToBottom()
      } catch (readError) {
        console.error('读取流错误:', readError)
        break
      }
    }
  } catch (error) {
    console.error('发送消息失败:', error)
    assistantMessage.content = '抱歉，发生了错误，请稍后重试。'
  } finally {
    isStreaming.value = false
    selectedFiles.value = [] // 清空已选文件
    fileInput.value.value = '' // 清空文件输入
    await scrollToBottom()
  }
}

// 加载特定对话
const loadChat = async (chatId) => {
  currentChatId.value = chatId
  try {
    const messages = await chatAPI.getChatMessages(chatId, 'chat')
    currentMessages.value = messages
  } catch (error) {
    console.error('加载对话消息失败:', error)
    currentMessages.value = []
  }
}

// 加载聊天历史
const loadChatHistory = async () => {
  try {
    const history = await chatAPI.getChatHistory('chat')
    chatHistory.value = history || []
    if (history && history.length > 0) {
      await loadChat(history[0].id)
    } else {
      startNewChat()
    }
  } catch (error) {
    console.error('加载聊天历史失败:', error)
    chatHistory.value = []
    startNewChat()
  }
}

// 删除对话
const deleteChat = async (chatId) => {
  const confirmed = window.confirm('确认删除该条聊天记录吗？')
  if (!confirmed) return

  try {
    await chatAPI.deleteConversation(chatId)
  } catch (error) {
    console.error('删除对话失败:', error)
    alert('删除失败，请稍后重试。')
    return
  }

  chatHistory.value = chatHistory.value.filter(chat => chat.id !== chatId)

  if (currentChatId.value !== chatId) return

  if (chatHistory.value.length > 0) {
    await loadChat(chatHistory.value[0].id)
    return
  }

  currentChatId.value = null
  currentMessages.value = []
}

// 删除一组问答（用户消息 + 对应助手消息）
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
    alert('当前消息尚未持久化，无法删除。请刷新后重试。')
    return
  }

  const confirmed = window.confirm('确认删除该条用户消息及对应回复吗？')
  if (!confirmed) return

  try {
    await Promise.all(idsToDelete.map(id => chatAPI.deleteHistoryRecord(id)))
  } catch (error) {
    console.error('删除消息失败:', error)
    alert('删除失败，请稍后重试。')
    return
  }

  uniqueIndexes.forEach(index => {
    currentMessages.value.splice(index, 1)
  })
}

// 开始新对话
const startNewChat = () => {
  const newChatId = Date.now().toString()
  currentChatId.value = newChatId
  currentMessages.value = []
  
  // 添加新对话到聊天历史列表
  const newChat = {
    id: newChatId,
    title: `对话 ${newChatId.slice(-6)}`
  }
  chatHistory.value = [newChat, ...chatHistory.value] // 将新对话添加到列表开头
}

// 格式化文件大小
const formatFileSize = (bytes) => {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

// 移除文件
const removeFile = (index) => {
  selectedFiles.value = selectedFiles.value.filter((_, i) => i !== index)
  if (selectedFiles.value.length === 0) {
    fileInput.value.value = ''  // 清空文件输入
  }
}

onMounted(() => {
  loadChatHistory()
  adjustTextareaHeight()
})
</script>

<style scoped lang="scss">
.ai-chat {
  position: fixed;
  top: var(--navbar-height);
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  background: transparent;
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

  .sidebar,
  .chat-main {
    background: var(--surface);
    border: 1px solid var(--border-color);
    backdrop-filter: blur(22px) saturate(145%);
    -webkit-backdrop-filter: blur(22px) saturate(145%);
    box-shadow: var(--shadow-soft);
  }

  .sidebar {
    width: 310px;
    display: flex;
    flex-direction: column;
    border-radius: var(--radius-lg);
    overflow: hidden;

    .history-header {
      flex-shrink: 0;
      padding: 1.15rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid var(--border-color);

      h2 {
        font-size: 1.18rem;
        letter-spacing: -0.03em;
      }

      .new-chat {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        padding: 0.55rem 0.9rem;
        border-radius: 999px;
        background: linear-gradient(135deg, var(--primary), var(--primary-2));
        color: white;
        border: none;
        cursor: pointer;
        font-weight: 750;
        box-shadow: 0 12px 28px rgba(0, 124, 240, 0.24);
        transition: transform 0.25s ease, box-shadow 0.25s ease;

        &:hover {
          transform: translateY(-2px);
          box-shadow: var(--shadow-glow);
        }

        .icon {
          width: 1.2rem;
          height: 1.2rem;
        }
      }
    }

    .history-list {
      flex: 1;
      overflow-y: auto;
      padding: 0.9rem;

      .history-item {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 0.375rem;
        padding: 0.8rem 0.85rem;
        border-radius: 1rem;
        cursor: pointer;
        color: var(--text-muted);
        transition: color 0.25s ease, background 0.25s ease, transform 0.25s ease;

        &::before {
          content: '';
          position: absolute;
          left: 0.45rem;
          top: 0.8rem;
          bottom: 0.8rem;
          width: 3px;
          border-radius: 999px;
          background: linear-gradient(180deg, var(--primary), var(--primary-2));
          opacity: 0;
          transition: opacity 0.25s ease;
        }

        &:hover {
          color: var(--text-color);
          background: rgba(0, 124, 240, 0.08);
          transform: translateX(2px);
        }

        &.active {
          color: var(--text-color);
          background: linear-gradient(135deg, rgba(0, 124, 240, 0.16), rgba(0, 223, 216, 0.09));

          &::before {
            opacity: 1;
          }
        }

        .history-main {
          display: flex;
          align-items: center;
          gap: 0.55rem;
          padding-left: 0.25rem;

          .icon {
            width: 1.2rem;
            height: 1.2rem;
            color: var(--primary);
          }

          .title {
            flex: 1;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            font-weight: 650;
          }
        }

        .delete-chat-btn {
          align-self: flex-end;
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          border: 1px solid transparent;
          border-radius: 999px;
          padding: 0.28rem 0.55rem;
          font-size: 0.75rem;
          background: rgba(15, 23, 42, 0.06);
          color: var(--text-muted);
          cursor: pointer;
          opacity: 0;
          max-height: 0;
          overflow: hidden;
          pointer-events: none;
          transition: all 0.2s ease;

          .icon {
            width: 0.875rem;
            height: 0.875rem;
          }

          &:hover {
            background: #ff4d4f;
            color: #fff;
          }
        }

        &:hover .delete-chat-btn {
          opacity: 1;
          max-height: 2rem;
          pointer-events: auto;
        }
      }
    }
  }

  .chat-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    border-radius: var(--radius-lg);
    overflow: hidden;

    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 2rem;
    }

    .input-area {
      flex-shrink: 0;
      padding: 1.25rem 1.5rem 1.5rem;
      background: linear-gradient(180deg, transparent, rgba(255, 255, 255, 0.42));
      border-top: 1px solid var(--border-color);
      display: flex;
      flex-direction: column;
      gap: 1rem;

      .selected-files {
        background: rgba(255, 255, 255, 0.46);
        border-radius: 1rem;
        padding: 0.75rem;
        border: 1px solid var(--border-color);
        backdrop-filter: blur(12px);

        .file-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.75rem;
          background: var(--surface-strong);
          border-radius: 0.8rem;
          margin-bottom: 0.75rem;
          border: 1px solid var(--border-color);
          transition: all 0.2s ease;

          &:last-child {
            margin-bottom: 0;
          }

          &:hover {
            background: rgba(0, 124, 240, 0.06);
            border-color: rgba(0, 223, 216, 0.35);
          }

          .file-info {
            display: flex;
            align-items: center;
            gap: 0.75rem;

            .icon {
              width: 1.5rem;
              height: 1.5rem;
              color: var(--primary);
            }

            .file-name {
              font-size: 0.875rem;
              color: var(--text-color);
              font-weight: 650;
            }

            .file-size {
              font-size: 0.75rem;
              color: var(--text-muted);
              background: rgba(15, 23, 42, 0.06);
              padding: 0.25rem 0.5rem;
              border-radius: 1rem;
            }
          }

          .remove-btn {
            padding: 0.375rem;
            border: none;
            background: rgba(15, 23, 42, 0.06);
            color: var(--text-muted);
            cursor: pointer;
            border-radius: 0.55rem;
            transition: all 0.2s ease;

            &:hover {
              background: #ff4d4f;
              color: #fff;
            }

            .icon {
              width: 1.25rem;
              height: 1.25rem;
            }
          }
        }
      }

      .input-row {
        display: flex;
        gap: 0.85rem;
        align-items: flex-end;
        background: linear-gradient(var(--surface-strong), var(--surface-strong)) padding-box,
          linear-gradient(135deg, rgba(0, 124, 240, 0.36), rgba(0, 223, 216, 0.32), rgba(139, 92, 246, 0.28)) border-box;
        padding: 0.75rem;
        border-radius: 1.25rem;
        border: 1px solid transparent;
        box-shadow: 0 18px 40px rgba(15, 23, 42, 0.1);
        transition: box-shadow 0.25s ease, transform 0.25s ease;

        &:focus-within {
          box-shadow: var(--shadow-glow);
          transform: translateY(-1px);
        }

        .model-select select {
          height: 2.55rem;
          border: 1px solid var(--border-color);
          border-radius: 0.85rem;
          padding: 0 0.75rem;
          background: rgba(255, 255, 255, 0.55);
          color: var(--text-color);
          font-size: 0.875rem;
          cursor: pointer;
          outline: none;

          &:disabled {
            opacity: 0.6;
            cursor: not-allowed;
          }
        }

        .file-upload {
          .hidden {
            display: none;
          }

          .upload-btn {
            width: 2.55rem;
            height: 2.55rem;
            display: flex;
            align-items: center;
            justify-content: center;
            border: 1px solid rgba(0, 124, 240, 0.14);
            border-radius: 0.85rem;
            background: rgba(0, 124, 240, 0.1);
            color: var(--primary);
            cursor: pointer;
            transition: all 0.2s ease;

            &:hover:not(:disabled) {
              background: rgba(0, 223, 216, 0.16);
              border-color: rgba(0, 223, 216, 0.38);
              transform: translateY(-1px);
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
        }

        textarea {
          flex: 1;
          resize: none;
          border: none;
          background: transparent;
          padding: 0.75rem 0.25rem;
          color: var(--text-color);
          font-family: inherit;
          font-size: 1rem;
          line-height: 1.5;
          max-height: 150px;

          &:focus {
            outline: none;
          }

          &::placeholder {
            color: var(--text-muted);
          }
        }

        .send-button {
          width: 2.55rem;
          height: 2.55rem;
          display: flex;
          align-items: center;
          justify-content: center;
          border: none;
          border-radius: 0.85rem;
          background: linear-gradient(135deg, var(--primary), var(--primary-2));
          color: white;
          cursor: pointer;
          box-shadow: 0 12px 28px rgba(0, 124, 240, 0.24);
          transition: all 0.2s ease;

          &:hover:not(:disabled) {
            transform: translateY(-2px);
            box-shadow: var(--shadow-glow);
          }

          &:disabled {
            background: linear-gradient(135deg, #94a3b8, #cbd5e1);
            cursor: not-allowed;
            box-shadow: none;
          }

          .icon {
            width: 1.25rem;
            height: 1.25rem;
          }
        }
      }
    }
  }
}

.dark {
  .ai-chat {
    .chat-main .input-area {
      background: linear-gradient(180deg, transparent, rgba(2, 6, 23, 0.42));

      .selected-files {
        background: rgba(15, 23, 42, 0.48);

        .file-item {
          background: rgba(15, 23, 42, 0.68);

          .file-info .file-size {
            background: rgba(148, 163, 184, 0.12);
          }
        }
      }

      .input-row .model-select select {
        background: rgba(15, 23, 42, 0.68);
      }
    }

    .sidebar .history-list .history-item .delete-chat-btn,
    .chat-main .input-area .selected-files .file-item .remove-btn {
      background: rgba(148, 163, 184, 0.12);
    }
  }
}

@media (max-width: 768px) {
  .ai-chat {
    .chat-container {
      padding: 0;
    }

    .sidebar {
      display: none;
    }

    .chat-main {
      border-radius: 0;
      border-left: none;
      border-right: none;
    }

    .chat-main .messages {
      padding: 1rem;
    }

    .chat-main .input-area {
      padding: 1rem;

      .input-row {
        gap: 0.55rem;
        border-radius: 1rem;

        .model-select {
          display: none;
        }
      }
    }
  }
}
</style>