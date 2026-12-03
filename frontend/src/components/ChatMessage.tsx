import { useState, type ReactNode } from 'react'
import { Check, Copy, User } from 'lucide-react'
import type { ChatMessageItem } from '../types/chat'
import { ReaLiqAvatar } from './ReaLiqAvatar'

interface ChatMessageProps {
  message: ChatMessageItem
}

function renderInlineFormatting(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\)|https?:\/\/[^\s)]+)/g)
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={index}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    const mdLinkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(part)
    if (mdLinkMatch) {
      return (
        <a
          key={index}
          href={mdLinkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-800"
        >
          {mdLinkMatch[1]}
        </a>
      )
    }
    if (/^https?:\/\/[^\s)]+$/.test(part)) {
      const cleaned = part.replace(/[.,;:!?]+$/, '')
      const trailing = part.slice(cleaned.length)
      return (
        <span key={index}>
          <a
            href={cleaned}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-800"
          >
            {cleaned}
          </a>
          {trailing}
        </span>
      )
    }
    return <span key={index}>{part}</span>
  })
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim()
  return /^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(trimmed)
}

function FormattedContent({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/)

  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-800">
      {blocks.map((block, blockIndex) => {
        const lines = block.split('\n').filter((line) => line.trim().length > 0)
        if (lines.length === 0) return null

        if (lines.length >= 2 && lines[0].includes('|') && isTableSeparator(lines[1])) {
          const headers = parseTableRow(lines[0])
          const rows = lines.slice(2).map(parseTableRow)
          return (
            <div key={blockIndex} className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-blue-50/70 text-slate-900">
                  <tr>
                    {headers.map((header, idx) => (
                      <th key={idx} className="px-3 py-2 font-semibold">
                        {renderInlineFormatting(header)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {rows.map((row, rowIdx) => (
                    <tr key={rowIdx} className="hover:bg-slate-50/70">
                      {headers.map((_, colIdx) => (
                        <td key={colIdx} className="px-3 py-2 text-slate-700">
                          {renderInlineFormatting(row[colIdx] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }

        const isBulletList = lines.every((line) => /^[-*•]\s+/.test(line.trim()))
        if (isBulletList) {
          return (
            <ul key={blockIndex} className="list-disc space-y-1.5 pl-5">
              {lines.map((line, i) => (
                <li key={i}>{renderInlineFormatting(line.trim().replace(/^[-*•]\s+/, ''))}</li>
              ))}
            </ul>
          )
        }

        const isNumberedList = lines.every((line) => /^\d+[.)]\s+/.test(line.trim()))
        if (isNumberedList) {
          return (
            <ol key={blockIndex} className="list-decimal space-y-1.5 pl-5">
              {lines.map((line, i) => (
                <li key={i}>{renderInlineFormatting(line.trim().replace(/^\d+[.)]\s+/, ''))}</li>
              ))}
            </ol>
          )
        }

        return (
          <div key={blockIndex} className="space-y-1">
            {lines.map((line, i) => {
              const trimmed = line.trim()
              if (/^#{1,3}\s+/.test(trimmed)) {
                return (
                  <h3 key={i} className="pt-1 text-sm font-semibold text-slate-900">
                    {renderInlineFormatting(trimmed.replace(/^#{1,3}\s+/, ''))}
                  </h3>
                )
              }
              return <p key={i}>{renderInlineFormatting(trimmed)}</p>
            })}
          </div>
        )
      })}
    </div>
  )
}

export function ChatMessage({ message }: ChatMessageProps) {
  const [copied, setCopied] = useState(false)
  const isUser = message.role === 'user'

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard API may be unavailable in insecure contexts.
    }
  }

  if (isUser) {
    return (
      <div className="flex justify-end gap-3">
        <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-blue-700 px-4 py-3 text-sm leading-relaxed text-white shadow-xs sm:max-w-[72%]">
          <p className="whitespace-pre-wrap">{message.content}</p>
        </div>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700">
          <User className="h-4 w-4" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3">
      <ReaLiqAvatar size="sm" className="shadow-xs" />
      <div className="group max-w-[85%] rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 shadow-xs sm:max-w-[78%]">
        <FormattedContent content={message.content} />
        <div className="mt-2.5 flex items-center justify-end border-t border-slate-100 pt-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Copy response"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-600">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
