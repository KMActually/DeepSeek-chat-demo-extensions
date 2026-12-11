import { getVisibleMessages } from './branches.js'
import * as db from './db.js'
import type { Message, Session, SessionSummary } from './types.js'

/** 一条搜索结果；messageId 为 null 表示只命中了会话标题。 */
export type SessionSearchResult = {
  sessionId: string
  title: string
  messageId: string | null
  snippet: string
}

const MAX_RESULTS = 50
const MAX_HITS_PER_SESSION = 3
const SNIPPET_BEFORE = 24
const SNIPPET_AFTER = 60

const messageText = (message: Message): string => {
  if (message.role === 'user') {
    return message.content
  }
  return message.blocks
    .flatMap((block) => (block.type === 'text' && !block.isTemplate ? [block.text] : []))
    .join('\n')
}

const snippetOf = (text: string, index: number, length: number): string => {
  const start = Math.max(0, index - SNIPPET_BEFORE)
  const end = Math.min(text.length, index + length + SNIPPET_AFTER)
  const body = text.slice(start, end).replace(/\s+/g, ' ').trim()
  return `${start > 0 ? '…' : ''}${body}${end < text.length ? '…' : ''}`
}

/** 按标题和当前可见分支的消息内容搜索；已加载的会话直接用内存中的最新内容。 */
export const searchSessions = async (
  query: string,
  summaries: SessionSummary[],
  cache: Record<string, Session>
): Promise<SessionSearchResult[]> => {
  const needle = query.trim().toLowerCase()
  if (!needle) {
    return []
  }
  const results: SessionSearchResult[] = []
  const ordered = [...summaries].sort((a, b) => b.updatedAt - a.updatedAt)
  for (const summary of ordered) {
    if (results.length >= MAX_RESULTS) {
      break
    }
    if (summary.title.toLowerCase().includes(needle)) {
      results.push({
        sessionId: summary.id,
        title: summary.title,
        messageId: null,
        snippet: '',
      })
    }
    let session: Session | undefined = Object.hasOwn(cache, summary.id)
      ? cache[summary.id]
      : undefined
    if (!session) {
      try {
        session = await db.loadSession(summary.id)
      } catch (error) {
        db.reportStorageError('search session')(error)
      }
    }
    if (!session) {
      continue
    }
    let hits = 0
    for (const message of getVisibleMessages(session)) {
      if (results.length >= MAX_RESULTS || hits >= MAX_HITS_PER_SESSION) {
        break
      }
      const text = messageText(message).trim()
      const index = text ? text.toLowerCase().indexOf(needle) : -1
      if (index < 0) {
        continue
      }
      hits += 1
      results.push({
        sessionId: summary.id,
        title: summary.title,
        messageId: message.id,
        snippet: snippetOf(text, index, needle.length),
      })
    }
  }
  return results
}
