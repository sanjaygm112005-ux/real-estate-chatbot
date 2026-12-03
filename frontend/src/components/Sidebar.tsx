import { useState } from 'react'
import { MessageSquarePlus, Search, Trash2, X } from 'lucide-react'
import type { ConversationSummary } from '../types/chat'
import { ReaLiqAvatar } from './ReaLiqAvatar'

interface SidebarProps {
  conversations: ConversationSummary[]
  activeConversationId: string | null
  isOpen: boolean
  isLoadingHistory: boolean
  isClearingAll: boolean
  onClose: () => void
  onNewChat: () => void
  onSelectConversation: (id: string) => void
  onDeleteConversation: (id: string) => void
  onClearAllHistory: () => void
}

function formatRelativeDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export function Sidebar({
  conversations,
  activeConversationId,
  isOpen,
  isLoadingHistory,
  isClearingAll,
  onClose,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onClearAllHistory,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [confirmClearAll, setConfirmClearAll] = useState(false)

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const filteredConversations = normalizedQuery
    ? conversations.filter(
        (conv) =>
          conv.title.toLowerCase().includes(normalizedQuery) ||
          (conv.last_message ?? '').toLowerCase().includes(normalizedQuery),
      )
    : conversations
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/30 md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-72 flex-col border-r border-slate-200 bg-slate-50 transition-transform duration-200 md:static md:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <ReaLiqAvatar size="md" className="shadow-xs" />
            <div>
              <p className="text-sm font-bold tracking-tight text-blue-800">ReaLiQ AI</p>
              <p className="text-xs text-slate-500">Your AI Real Estate Assistant</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 md:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              onNewChat()
              onClose()
            }}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-700 px-3.5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-1"
          >
            <MessageSquarePlus className="h-4 w-4" />
            New Chat
          </button>
        </div>

        <div className="px-3 pb-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-7 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-2 right-2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="px-4 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Chat History
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-4">
          {isLoadingHistory ? (
            <p className="px-3 py-4 text-xs text-slate-500">Loading conversations...</p>
          ) : filteredConversations.length === 0 ? (
            <p className="px-3 py-4 text-xs text-slate-500">
              {conversations.length === 0
                ? 'No saved conversations yet. Start asking a question!'
                : 'No matching conversations found.'}
            </p>
          ) : (
            <ul className="space-y-1">
              {filteredConversations.map((conv) => {
                const isActive = conv.id === activeConversationId
                return (
                  <li key={conv.id} className="group relative flex items-center">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id)
                        onClose()
                      }}
                      className={`w-full cursor-pointer rounded-lg px-3 py-2.5 pr-9 text-left transition ${
                        isActive
                          ? 'bg-blue-50 text-blue-800 ring-1 ring-blue-200'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <p className="truncate text-sm font-medium">{conv.title}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {formatRelativeDate(conv.updated_at)}
                        {conv.message_count > 0 ? ` · ${conv.message_count} msgs` : ''}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteConversation(conv.id)
                      }}
                      className="absolute right-2 cursor-pointer rounded p-1 text-slate-400 opacity-100 transition hover:bg-red-50 hover:text-red-600 md:opacity-0 md:group-hover:opacity-100"
                      title="Delete conversation"
                      aria-label={`Delete ${conv.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {conversations.length > 0 && (
          <div className="border-t border-slate-200 bg-white p-3">
            {confirmClearAll ? (
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={isClearingAll}
                  onClick={() => {
                    setConfirmClearAll(false)
                    onClearAllHistory()
                  }}
                  className="flex-1 cursor-pointer rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {isClearingAll ? 'Clearing...' : 'Confirm Clear All'}
                </button>
                <button
                  type="button"
                  disabled={isClearingAll}
                  onClick={() => setConfirmClearAll(false)}
                  className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear All History
              </button>
            )}
          </div>
        )}
      </aside>
    </>
  )
}
