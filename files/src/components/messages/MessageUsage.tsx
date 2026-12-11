import { memo } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { useSettings } from '../../services/settings.js'
import type { AssistantMessage as AssistantMessageType } from '../../services/chat/types.js'
import type { MessageUsage as MessageUsageType } from '../../services/api/types.js'
import styles from './AssistantMessage.module.css'

const CONTEXT_WINDOW = 128000

export const getUsageInput = (usage: MessageUsageType) =>
  (usage.input_tokens || 0) +
  (usage.cache_read_input_tokens || 0) +
  (usage.cache_creation_input_tokens || 0)

export const formatTokens = (value: number) => {
  if (value < 1000) {
    return String(value)
  }
  const scaled = value / 1000
  return `${scaled >= 100 ? Math.round(scaled) : Number(scaled.toFixed(1))}k`
}

const formatPercent = (value: number) =>
  value > 0 && value < 0.1 ? '<0.1%' : `${Math.min(value, 100).toFixed(1)}%`

export const MessageUsage = memo(function MessageUsage({
  message,
}: {
  message: AssistantMessageType
}) {
  const t = useTranslate()
  const showInput = useSettings((state) => state.showInputTokens)
  const showOutput = useSettings((state) => state.showOutputTokens)
  const showElapsed = useSettings((state) => state.showElapsed)
  const showContext = useSettings((state) => state.showContext)
  const usage = message.usage
  if (!usage) {
    return null
  }
  const cached = usage.cache_read_input_tokens || 0
  const written = usage.cache_creation_input_tokens || 0
  const input = getUsageInput(usage)
  const output = usage.output_tokens || 0
  if (input === 0 && output === 0) {
    return null
  }
  const seconds = message.completedAt
    ? Math.max(1, Math.round((message.completedAt - message.createdAt) / 1000))
    : null
  const parts = [
    showInput ? t('messageUsageInput', { count: formatTokens(input) }) : null,
    showOutput ? t('messageUsageOutput', { count: formatTokens(output) }) : null,
    showElapsed && seconds !== null ? t('messageUsageTime', { count: seconds }) : null,
    showContext
      ? t('messageUsageContext', { count: formatPercent((input / CONTEXT_WINDOW) * 100) })
      : null,
  ].filter((part): part is string => part !== null)
  if (parts.length === 0) {
    return null
  }
  const detail = t('messageUsageDetail', {
    total: (input + output).toLocaleString(),
    input: input.toLocaleString(),
    cacheRead: cached.toLocaleString(),
    cacheWrite: written.toLocaleString(),
    output: output.toLocaleString(),
    limit: formatTokens(CONTEXT_WINDOW),
  })
  return (
    <span className={styles.usage} title={detail}>
      {parts.join('  ')}
    </span>
  )
})
