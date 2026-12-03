import type {
  ChatResponse,
  ConversationDetail,
  ConversationSummary,
  HealthStatus,
} from '../types/chat'

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })

  if (!response.ok) {
    let detail = `Request failed (${response.status})`
    try {
      const body = (await response.json()) as { detail?: string }
      if (body.detail) {
        detail = body.detail
      }
    } catch {
      // Keep default status message when body is not JSON.
    }
    throw new ApiError(detail, response.status)
  }

  return (await response.json()) as T
}

export async function checkHealth(): Promise<HealthStatus> {
  return request<HealthStatus>('/api/health')
}

export async function sendChatMessage(
  message: string,
  conversationId?: string | null,
  state?: string | null,
): Promise<ChatResponse> {
  return request<ChatResponse>('/api/chat', {
    method: 'POST',
    body: JSON.stringify({
      message,
      conversation_id: conversationId ?? null,
      state: state && state !== 'All India' ? state : null,
    }),
  })
}

export async function getChatHistory(): Promise<ConversationSummary[]> {
  return request<ConversationSummary[]>('/api/chat/history')
}

export async function getConversation(conversationId: string): Promise<ConversationDetail> {
  return request<ConversationDetail>(`/api/chat/history/${encodeURIComponent(conversationId)}`)
}

export async function deleteConversation(conversationId: string): Promise<void> {
  await request<{ status: string; id: string }>(
    `/api/chat/history/${encodeURIComponent(conversationId)}`,
    { method: 'DELETE' },
  )
}

export async function clearAllConversations(): Promise<void> {
  await request<{ status: string }>('/api/chat/history', { method: 'DELETE' })
}
