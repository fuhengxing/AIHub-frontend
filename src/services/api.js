const BASE_URL = 'http://localhost:8080'

export const chatAPI = {
  // 发送聊天消息
  async sendMessage(data, chatId, modelName) {
    try {
      const url = new URL(`${BASE_URL}/ai/chat`)
      if (chatId) {
        url.searchParams.append('chatId', chatId)
      }
      if (modelName) {
        url.searchParams.append('modelName', modelName)
      }
      
      const response = await fetch(url, {
        method: 'POST',
        body: data instanceof FormData ? data : 
          new URLSearchParams({ prompt: data })
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return response.body.getReader()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 获取聊天历史列表
  async getChatHistory(type = 'chat') {  // 添加类型参数
    try {
      const response = await fetch(`${BASE_URL}/ai/history/${type}`)
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      const chatIds = await response.json()
      // 转换为前端需要的格式
      return chatIds.map(id => ({
        id,
        title: type === 'pdf' ? `PDF对话 ${id.slice(-6)}` : 
               type === 'service' ? `咨询 ${id.slice(-6)}` :
               `对话 ${id.slice(-6)}`
      }))
    } catch (error) {
      console.error('API Error:', error)
      return []
    }
  },

  // 获取特定对话的消息历史
  async getChatMessages(chatId, type = 'chat') {  // 添加类型参数
    try {
      const response = await fetch(`${BASE_URL}/ai/history/${type}/${chatId}`)
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      const messages = await response.json()
      // 添加时间戳
      return messages.map(msg => ({
        ...msg,
        timestamp: new Date() // 由于后端没有提供时间戳，这里临时使用当前时间
      }))
    } catch (error) {
      console.error('API Error:', error)
      return []
    }
  },

  // 删除整个会话
  async deleteConversation(chatId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/history/chatId/${chatId}`, {
        method: 'DELETE'
      })
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      return true
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 按消息主键删除单条聊天记录
  async deleteHistoryRecord(id) {
    try {
      const response = await fetch(`${BASE_URL}/ai/history/id/${id}`, {
        method: 'DELETE'
      })
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      return true
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 发送客服消息
  async sendServiceMessage(prompt, chatId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/service?prompt=${encodeURIComponent(prompt)}&chatId=${chatId}`, {
        method: 'GET',
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return response.body.getReader()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 上传 PDF
  async uploadPdf(chatId, file) {
    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch(`${BASE_URL}/ai/pdf/upload/${chatId}`, {
        method: 'POST',
        body: formData
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      const result = await response.json()
      if (result.ok === 0) {
        throw new Error(result.msg || '上传 PDF 失败')
      }
      return result.data || result
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 查询 PDF 处理状态
  async getPdfStatus(chatId, pdfId) {
    try {
      const url = new URL(`${BASE_URL}/ai/pdf/${chatId}/status`)
      if (pdfId) {
        url.searchParams.append('pdfId', pdfId)
      }

      const response = await fetch(url)
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      const result = await response.json()
      if (result.ok === 0) {
        throw new Error(result.msg || '查询 PDF 状态失败')
      }
      return result.data || result
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 查询 PDF 切块列表
  async getPdfChunks(chatId, pdfId) {
    try {
      const url = new URL(`${BASE_URL}/ai/pdf/${chatId}/chunks`)
      if (pdfId) {
        url.searchParams.append('pdfId', pdfId)
      }

      const response = await fetch(url)
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      const result = await response.json()
      if (result.ok === 0) {
        throw new Error(result.msg || '查询 PDF 切块失败')
      }
      return result.data || []
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 修改 PDF 切块
  async updatePdfChunk(chunkId, data) {
    try {
      const response = await fetch(`${BASE_URL}/ai/pdf/chunks/${chunkId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      const result = await response.json()
      if (result.ok === 0) {
        throw new Error(result.msg || '修改 PDF 切块失败')
      }
      return result.data || result
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 新增 PDF 切块
  async insertPdfChunk(chatId, data) {
    try {
      const response = await fetch(`${BASE_URL}/ai/pdf/${chatId}/chunks/insert`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      const result = await response.json()
      if (result.ok === 0) {
        throw new Error(result.msg || '新增 PDF 切块失败')
      }
      return result.data || result
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 删除 PDF 切块
  async deletePdfChunk(chunkId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/pdf/chunks/${chunkId}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      const result = await response.json()
      if (result.ok === 0) {
        throw new Error(result.msg || '删除 PDF 切块失败')
      }
      return result.data || result
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 确认切块并写入向量库
  async confirmPdfIndex(chatId, pdfId) {
    try {
      const url = new URL(`${BASE_URL}/ai/pdf/${chatId}/index`)
      url.searchParams.append('pdfId', pdfId)

      const response = await fetch(url, {
        method: 'POST'
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      const result = await response.json()
      if (result.ok === 0) {
        throw new Error(result.msg || '确认写入向量库失败')
      }
      return result.data || result
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // READY 状态下重新写入向量库
  async reindexPdf(chatId, pdfId) {
    try {
      const url = new URL(`${BASE_URL}/ai/pdf/${chatId}/reindex`)
      url.searchParams.append('pdfId', pdfId)

      const response = await fetch(url, {
        method: 'POST'
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      const result = await response.json()
      if (result.ok === 0) {
        throw new Error(result.msg || '重新写入向量库失败')
      }
      return result.data || result
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  },

  // 发送 PDF 问答消息
  async sendPdfMessage(prompt, chatId) {
    try {
      const response = await fetch(`${BASE_URL}/ai/pdf/chat?prompt=${encodeURIComponent(prompt)}&chatId=${chatId}`, {
        method: 'GET',
        // 确保使用流式响应
        signal: AbortSignal.timeout(30000) // 30秒超时
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      // 返回可读流
      return response.body.getReader()
    } catch (error) {
      console.error('API Error:', error)
      throw error
    }
  }
} 