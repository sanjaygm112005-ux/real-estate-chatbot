export interface ChatMessageItem {
  id: string
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

export interface ChatResponse {
  conversation_id: string
  title: string
  user_message: ChatMessageItem
  assistant_message: ChatMessageItem
}

export interface ConversationSummary {
  id: string
  title: string
  created_at: string
  updated_at: string
  message_count: number
  last_message: string | null
}

export interface ConversationDetail {
  id: string
  title: string
  created_at: string
  updated_at: string
  messages: ChatMessageItem[]
}

export interface HealthStatus {
  status: string
  service: string
  database: string
  gemini_configured: boolean
  model: string
}
