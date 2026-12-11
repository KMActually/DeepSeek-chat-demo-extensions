import clsx from 'clsx'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslate } from '../../i18n/index.js'
import {
  IconMultiSelectOutline16,
  IconPanelLeftOutline16,
  IconSearchOutline16,
  IconSettingsOutline16,
  NewChatIcon,
} from '../base/icons.js'
import { setSiderCollapsed } from '../../services/settings.js'
import { groupSessions } from '../../services/chat/sessionGroups.js'
import { searchSessions, type SessionSearchResult } from '../../services/chat/search.js'
import {
  newChat,
  removeSession,
  requestScrollToMessage,
  selectSession,
  setPinned,
  useChatStore,
} from '../../services/chat/store.js'
import type { SessionSummary } from '../../services/chat/types.js'
import { Button } from '../base/Button.js'
import { IconButton } from '../base/IconButton.js'
import { Modal } from '../base/Modal.js'
import { showToast } from '../base/toastState.js'
import { openSettings } from '../settings/settingsDialogState.js'
import { closeMobileSider, useMobileSider } from './mobileSiderState.js'
import { SessionItem } from './SessionItem.js'
import styles from './Sider.module.css'

/** 把命中片段里的关键词标出，大小写不敏感。 */
const highlight = (text: string, query: string): ReactNode => {
  const needle = query.trim().toLowerCase()
  if (!needle) {
    return text
  }
  const parts: ReactNode[] = []
  let rest = text
  let index = rest.toLowerCase().indexOf(needle)
  let key = 0
  while (index >= 0) {
    if (index > 0) {
      parts.push(rest.slice(0, index))
    }
    parts.push(<mark key={key++}>{rest.slice(index, index + needle.length)}</mark>)
    rest = rest.slice(index + needle.length)
    index = rest.toLowerCase().indexOf(needle)
  }
  if (rest) {
    parts.push(rest)
  }
  return parts
}

/** 展开的侧边栏：名称与收起按钮、开启新对话、会话搜索、按时间分组的会话列表、底部设置；移动端放在抽屉里，收起按钮关闭抽屉 */
export const Sider = ({ mobile = false }: { mobile?: boolean }) => {
  const t = useTranslate()
  const sessions = useChatStore((state) => state.sessions)
  const activeId = useChatStore((state) => state.activeId)
  const [now, setNow] = useState(Date.now)
  const listedSessions = useMemo(() => {
    const seen = new Set<string>()
    return sessions.filter((session) => {
      if (seen.has(session.id)) {
        return false
      }
      seen.add(session.id)
      return true
    })
  }, [sessions])
  const groups = useMemo(() => groupSessions(listedSessions, now, t), [listedSessions, now, t])
  const [deleting, setDeleting] = useState<SessionSummary | null>(null)
  const [deletePending, setDeletePending] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SessionSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [batchDeleting, setBatchDeleting] = useState(false)
  const [batchPending, setBatchPending] = useState(false)
  const searchingChats = query.trim() !== ''
  const selectedIds = listedSessions
    .filter((session) => selected.has(session.id))
    .map((session) => session.id)
  const allSelected = listedSessions.length > 0 && selectedIds.length === listedSessions.length
  const allPinned =
    selectedIds.length > 0 &&
    selectedIds.every((id) => listedSessions.find((session) => session.id === id)?.pinned)

  const exitSelection = () => {
    setSelecting(false)
    setSelected(new Set())
  }

  const toggleSelect = (id: string) =>
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })

  const removeSelected = async () => {
    setBatchPending(true)
    try {
      let failed = false
      for (const id of selectedIds) {
        if (!(await removeSession(id))) {
          failed = true
        }
      }
      if (failed) {
        showToast({ key: 'sessionDeleteFailed', type: 'error' })
      }
    } finally {
      setBatchPending(false)
      setBatchDeleting(false)
      exitSelection()
    }
  }

  useEffect(() => {
    if (!searchingChats) {
      setResults([])
      setSearching(false)
      return
    }
    let cancelled = false
    setSearching(true)
    const timer = setTimeout(() => {
      const state = useChatStore.getState()
      void searchSessions(query, state.sessions, state.sessionCache).then((next) => {
        if (!cancelled) {
          setResults(next)
          setSearching(false)
        }
      })
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, searchingChats, sessions])

  const openSearchResult = (result: SessionSearchResult) => {
    selectSession(result.sessionId)
    if (result.messageId) {
      requestScrollToMessage(result.sessionId, result.messageId)
    }
    closeMobileSider()
  }

  // 搜索时退出多选，避免列表与操作对象不一致。
  useEffect(() => {
    if (searchingChats) {
      setSelecting(false)
      setSelected(new Set())
    }
  }, [searchingChats])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const refresh = () => {
      clearTimeout(timer)
      const time = Date.now()
      setNow(time)
      const midnight = new Date(time).setHours(24, 0, 0, 0)
      timer = setTimeout(refresh, midnight - time)
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refresh()
      }
    }
    refresh()
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return (
    <div className={clsx(styles.sider, mobile && styles.mobile)}>
      <div className={styles.top}>
        <div className={styles.appName}>{t('appName')}</div>
        <div className={styles.topActions}>
          {sessions.length > 0 && !searchingChats && !selecting ? (
            <IconButton
              size="m"
              icon={<IconMultiSelectOutline16 />}
              tooltip={t('sessionSelectMode')}
              tooltipPlacement="bottom"
              onClick={() => setSelecting(true)}
            />
          ) : null}
          <IconButton
            size="m"
            icon={<IconPanelLeftOutline16 />}
            tooltip={t('collapseSiderbarButton')}
            tooltipPlacement="bottom"
            onClick={() => (mobile ? closeMobileSider() : setSiderCollapsed(true))}
          />
        </div>
      </div>
      <button
        type="button"
        className={styles.newChat}
        onClick={() => {
          newChat()
          closeMobileSider()
        }}
      >
        <span className={styles.newChatIcon}>
          <NewChatIcon />
        </span>
        {t('newChat')}
      </button>
      <div className={styles.search}>
        <span className={styles.searchIcon}>
          <IconSearchOutline16 />
        </span>
        <input
          className={styles.searchInput}
          value={query}
          placeholder={t('sessionSearchPlaceholder')}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {selecting && !searchingChats && sessions.length > 0 ? (
        <div className={styles.toolbar}>
          <button type="button" className={styles.toolbarButton} onClick={exitSelection}>
            {t('cancel')}
          </button>
          <span className={styles.toolbarCount}>
            {t('sessionSelectedCount', { count: selectedIds.length })}
          </span>
          <button
            type="button"
            className={styles.toolbarButton}
            onClick={() =>
              setSelected(
                allSelected ? new Set() : new Set(listedSessions.map((session) => session.id))
              )
            }
          >
            {t(allSelected ? 'sessionUnselectAll' : 'sessionSelectAll')}
          </button>
        </div>
      ) : null}
      <div className={styles.listWrap}>
        <div className={styles.list}>
          {searchingChats ? (
            results.length > 0 ? (
              results.map((result, index) => (
                <button
                  key={`${result.sessionId}-${result.messageId ?? 'title'}-${index}`}
                  type="button"
                  className={styles.result}
                  onClick={() => openSearchResult(result)}
                >
                  {result.messageId ? (
                    <>
                      <span className={styles.resultSnippet}>{highlight(result.snippet, query)}</span>
                      <span className={styles.resultTitle}>
                        {result.title || t('untitledChat')}
                      </span>
                    </>
                  ) : (
                    <span className={styles.resultSingle}>
                      {highlight(result.title || t('untitledChat'), query)}
                    </span>
                  )}
                </button>
              ))
            ) : searching ? null : (
              <div className={styles.empty}>{t('sessionSearchNoResult')}</div>
            )
          ) : (
            groups.map((group) => (
              <div key={group.key} className={styles.section}>
                <div className={styles.sectionHeader}>{group.label}</div>
                {group.sessions.map((session) => (
                  <SessionItem
                    key={session.id}
                    session={session}
                    active={session.id === activeId}
                    selecting={selecting}
                    selected={selected.has(session.id)}
                    onToggleSelect={() => toggleSelect(session.id)}
                    onDelete={() => setDeleting(session)}
                  />
                ))}
              </div>
            ))
          )}
        </div>
      </div>
      <div className={styles.bottom}>
        {selecting ? (
          <div className={styles.selectActions}>
            <Button
              variant="outlined"
              size="m"
              className={styles.selectAction}
              disabled={selectedIds.length === 0}
              onClick={() => {
                setPinned(selectedIds, !allPinned)
                exitSelection()
              }}
            >
              {t(allPinned ? 'sessionUnpin' : 'sessionPin')}
            </Button>
            <Button
              variant="danger"
              size="m"
              className={styles.selectAction}
              disabled={selectedIds.length === 0}
              onClick={() => setBatchDeleting(true)}
            >
              {t('delete')}
            </Button>
          </div>
        ) : (
          <button type="button" className={styles.settings} onClick={() => openSettings('general')}>
            <span className={styles.settingsIcon}>
              <IconSettingsOutline16 />
            </span>
            <span className={styles.settingsLabel}>{t('settings')}</span>
          </button>
        )}
      </div>
      {deleting ? (
        <Modal
          title={t('deleteSessionModalContentTitle')}
          onClose={() => {
            if (!deletePending) {
              setDeleting(null)
            }
          }}
          footer={
            <>
              <Button variant="outlined" disabled={deletePending} onClick={() => setDeleting(null)}>
                {t('cancel')}
              </Button>
              <Button
                variant="danger"
                disabled={deletePending}
                onClick={async () => {
                  setDeletePending(true)
                  try {
                    if (await removeSession(deleting.id)) {
                      setDeleting(null)
                    } else {
                      showToast({ key: 'sessionDeleteFailed', type: 'error' })
                    }
                  } finally {
                    setDeletePending(false)
                  }
                }}
              >
                {t('delete')}
              </Button>
            </>
          }
        >
          {t('deleteSessionWithFilesDescription')}
        </Modal>
      ) : null}
      {batchDeleting ? (
        <Modal
          title={t('deleteSessionModalContentTitle')}
          onClose={() => {
            if (!batchPending) {
              setBatchDeleting(false)
            }
          }}
          footer={
            <>
              <Button
                variant="outlined"
                disabled={batchPending}
                onClick={() => setBatchDeleting(false)}
              >
                {t('cancel')}
              </Button>
              <Button variant="danger" disabled={batchPending} onClick={removeSelected}>
                {t('delete')}
              </Button>
            </>
          }
        >
          {t('deleteSelectedSessionsDescription', { count: selectedIds.length })}
        </Modal>
      ) : null}
    </div>
  )
}

/** 移动端抽屉：浮在页面上方，点空白区域关闭。 */
export const MobileSider = () => {
  const open = useMobileSider((state) => state.open)
  if (!open) {
    return null
  }
  return (
    <>
      <div className={styles.drawerMask} onClick={closeMobileSider} />
      <div className={styles.drawer}>
        <Sider mobile />
      </div>
    </>
  )
}
