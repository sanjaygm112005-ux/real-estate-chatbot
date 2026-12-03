import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, Calculator, Download, Eraser, MapPin, Menu, X } from 'lucide-react'
import { CalculatorsModal } from './components/CalculatorsModal'
import { ChatInput } from './components/ChatInput'
import { ChatMessage } from './components/ChatMessage'
import { ReaLiqAvatar } from './components/ReaLiqAvatar'
import { Sidebar } from './components/Sidebar'
import { WelcomeScreen } from './components/WelcomeScreen'
import {
  ApiError,
  clearAllConversations,
  deleteConversation,
  getChatHistory,
  getConversation,
  sendChatMessage,
} from './services/api'
import type { ChatMessageItem, ConversationSummary } from './types/chat'

const INDIAN_STATES = [
  'All India',
  'Karnataka',
  'Maharashtra',
  'Delhi NCR',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Gujarat',
  'West Bengal',
  'Rajasthan',
  'Kerala',
]

export default function App() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessageItem[]>([])
  const [selectedState, setSelectedState] = useState('All India')
  const [calculatorsOpen, setCalculatorsOpen] = useState(false)
  const [isLoadingHistory, setIsLoadingHistory] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [isClearing, setIsClearing] = useState(false)
  const [isClearingAll, setIsClearingAll] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const bottomRef = useRef<HTMLDivElement>(null)

  const refreshHistory = useCallback(async () => {
    try {
      const items = await getChatHistory()
      setConversations(items)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load chat history.'
      setErrorMessage(msg)
    } finally {
      setIsLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    void refreshHistory()
  }, [refreshHistory])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isSending])

  async function handleSelectConversation(conversationId: string) {
    setErrorMessage(null)
    try {
      const detail = await getConversation(conversationId)
      setActiveConversationId(detail.id)
      setMessages(detail.messages)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to open conversation.'
      setErrorMessage(msg)
    }
  }

  function handleNewChat() {
    setErrorMessage(null)
    setActiveConversationId(null)
    setMessages([])
  }

  async function handleClearChat() {
    if (isClearing || isSending) return
    setErrorMessage(null)

    if (activeConversationId) {
      setIsClearing(true)
      try {
        await deleteConversation(activeConversationId)
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 404)) {
          const msg = err instanceof Error ? err.message : 'Failed to clear conversation.'
          setErrorMessage(msg)
          setIsClearing(false)
          return
        }
      } finally {
        setIsClearing(false)
      }
      setConversations((prev) => prev.filter((item) => item.id !== activeConversationId))
    }

    setActiveConversationId(null)
    setMessages([])
  }

  async function handleDeleteConversation(conversationId: string) {
    setErrorMessage(null)
    try {
      await deleteConversation(conversationId)
      setConversations((prev) => prev.filter((item) => item.id !== conversationId))
      if (activeConversationId === conversationId) {
        setActiveConversationId(null)
        setMessages([])
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete conversation.'
      setErrorMessage(msg)
    }
  }

  async function handleClearAllHistory() {
    if (isClearingAll || isSending) return
    setErrorMessage(null)
    setIsClearingAll(true)
    try {
      await clearAllConversations()
      setConversations([])
      setActiveConversationId(null)
      setMessages([])
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to clear all chat history.'
      setErrorMessage(msg)
    } finally {
      setIsClearingAll(false)
    }
  }

  function handleExportChat() {
    if (messages.length === 0) return
    const lines = [
      '# ReaLiQ AI — Conversation Export',
      `State Focus: ${selectedState}`,
      '',
      ...messages.flatMap((m) => [
        `### ${m.role === 'user' ? 'You' : 'ReaLiQ AI'}`,
        m.content,
        '',
      ]),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `realiq-ai-chat-${new Date().toISOString().slice(0, 10)}.md`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  async function handleSend(text: string) {
    setErrorMessage(null)
    const optimisticId = `temp-${Date.now()}`
    const optimisticUserMsg: ChatMessageItem = {
      id: optimisticId,
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, optimisticUserMsg])
    setIsSending(true)

    try {
      const response = await sendChatMessage(text, activeConversationId, selectedState)
      setActiveConversationId(response.conversation_id)
      setMessages((prev) => [
        ...prev.filter((item) => item.id !== optimisticId),
        response.user_message,
        response.assistant_message,
      ])
      await refreshHistory()
    } catch (err) {
      setMessages((prev) => prev.filter((item) => item.id !== optimisticId))
      const msg = err instanceof Error ? err.message : 'Failed to get a response. Please try again.'
      setErrorMessage(msg)
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="flex h-screen bg-white text-slate-900">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        isOpen={sidebarOpen}
        isLoadingHistory={isLoadingHistory}
        isClearingAll={isClearingAll}
        onClose={() => setSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
        onClearAllHistory={handleClearAllHistory}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
              aria-label="Open chat history"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2.5">
              <ReaLiqAvatar size="sm" className="shadow-xs md:hidden" />
              <div>
                <h2 className="text-sm font-bold tracking-tight text-blue-800 sm:text-base">
                  ReaLiQ AI
                </h2>
                <p className="text-xs text-slate-500">Your AI Real Estate Assistant</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700">
              <MapPin className="h-3.5 w-3.5 text-blue-700" />
              <select
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                aria-label="Select Indian state context"
                className="cursor-pointer bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
              >
                {INDIAN_STATES.map((stateName) => (
                  <option key={stateName} value={stateName}>
                    {stateName}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setCalculatorsOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-medium text-blue-800 transition hover:bg-blue-100"
            >
              <Calculator className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Calculators</span>
            </button>

            {messages.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportChat}
                  title="Export conversation as Markdown"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Export</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearChat}
                  disabled={isSending || isClearing}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  {isClearing ? 'Clearing...' : 'Clear Chat'}
                </button>
              </>
            )}
          </div>
        </header>

        {errorMessage && (
          <div className="mx-auto mt-3 flex w-full max-w-3xl items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="rounded p-0.5 hover:bg-red-100"
              aria-label="Dismiss error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 overflow-y-auto bg-white px-4 py-6">
          {messages.length === 0 && !isSending ? (
            <WelcomeScreen onSelectPrompt={handleSend} />
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col space-y-5">
              {messages.map((msg) => (
                <ChatMessage key={msg.id} message={msg} />
              ))}

              {isSending && (
                <div className="flex items-start gap-3">
                  <ReaLiqAvatar size="sm" className="shadow-xs" />
                  <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3.5 shadow-xs">
                    <div className="flex items-center gap-1.5" aria-label="Generating response">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-blue-700 [animation-delay:-0.3s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-blue-700 [animation-delay:-0.15s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-blue-700" />
                    </div>
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </main>

        <footer className="border-t border-slate-200 bg-slate-50/70 px-4 py-3">
          <ChatInput disabled={isSending} onSend={handleSend} />
          <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-slate-400">
            Informational guidance on Indian real estate only. Verify state-specific rules with a
            qualified property lawyer or RERA portal.
          </p>
        </footer>
      </div>

      <CalculatorsModal isOpen={calculatorsOpen} onClose={() => setCalculatorsOpen(false)} />
    </div>
  )
}
