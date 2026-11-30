import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { NO_RATING } from './assistant-feedback'
import { NEW_RUN } from './assistant-proposal'
import { assistantSession, CONVERSATION_STORAGE } from './assistant-session'

/**
 * Cuộc trò chuyện ở app qua một lần tải trang: mã hội thoại của bề mặt `app` nằm ở `sessionStorage` cùng khoá của người (`signedInKey`), và chỉ đúng người đó
 * đọc lại được. Chữ cũ về sau (máy chủ trả chậm) thì đứng **trên đầu** cuộc trò chuyện, trước mọi dòng đã có — không đè, không đảo thứ tự dòng mới. "Bắt đầu lại",
 * đăng xuất, đổi người, rời app thì khoá mất. Trang công khai (mã khách `guestKey`) không đổi.
 */
const PERSON = '["US-0002","an@longbinh.vn"]'
const OTHER = '["US-0003","binh@congty-khac.vn"]'

/** Project `unit` chạy ở môi trường node, không có `sessionStorage`: một bộ nhớ giả đủ ba hàm mà phiên dùng. */
function fakeStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string): string | null => data.get(key) ?? null,
    setItem: (key: string, value: string): void => void data.set(key, value),
    removeItem: (key: string): void => void data.delete(key),
  }
}
let storage = fakeStorage()

const saved = () => storage.getItem(CONVERSATION_STORAGE)
const keep = (person: string, id: string) => storage.setItem(CONVERSATION_STORAGE, JSON.stringify({ person, id }))
const aiEntry = () => ({ kind: 'ai', text: 'Câu mới.', links: [], handoff: { offered: false, ticketCode: null }, uiActions: [], preparedAt: '2026-11-30T03:00:00.000Z', proposal: null, run: NEW_RUN, replyId: null, conversationId: 'c-1', rating: NO_RATING }) as const

beforeEach(() => {
  storage = fakeStorage()
  vi.stubGlobal('sessionStorage', storage)
  assistantSession.reset()
})

afterEach(() => {
  assistantSession.reset()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('saving the conversation id', () => {
  test('the id of the app conversation is kept with the person it belongs to', () => {
    assistantSession.bind(`app:${PERSON}`)

    assistantSession.setConversationId('app', 'c_abc12345')

    expect(JSON.parse(saved() ?? 'null')).toStrictEqual({ person: PERSON, id: 'c_abc12345' })
    expect(assistantSession.conversationId('app')).toBe('c_abc12345')
  })

  test('the guest conversation is not kept in this key, and neither is an app id while the viewer is not a signed-in person', () => {
    assistantSession.bind('public:')
    assistantSession.setConversationId('public', 'c_guest123')
    assistantSession.setConversationId('app', 'c_other123')
    assistantSession.bind('app:')
    assistantSession.setConversationId('app', 'c_nobody12')

    expect(saved()).toBeNull()
  })

  test('where nothing is bound (a unit test tree), nothing is kept either', () => {
    assistantSession.setConversationId('app', 'c_abc12345')

    expect(saved()).toBeNull()
    expect(assistantSession.conversationId('app')).toBe('c_abc12345')
  })

  test('a browser that blocks the storage costs the saving, not the conversation', () => {
    vi.spyOn(storage, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(storage, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    assistantSession.bind(`app:${PERSON}`)

    expect(() => assistantSession.setConversationId('app', 'c_abc12345')).not.toThrow()
    expect(assistantSession.conversationId('app')).toBe('c_abc12345')
  })
})

describe('coming back after a reload', () => {
  test('the same person gets the saved conversation id back, and the history is asked for once', () => {
    keep(PERSON, 'c_abc12345')

    assistantSession.bind(`app:${PERSON}`)

    expect(assistantSession.conversationId('app')).toBe('c_abc12345')
    const restore = assistantSession.takeRestore()
    expect(restore).toStrictEqual({ id: 'c_abc12345', generation: assistantSession.generation() })
    expect(assistantSession.takeRestore()).toBeNull()
  })

  test('binding again (another launcher mounts) does not ask for the history again', () => {
    keep(PERSON, 'c_abc12345')
    assistantSession.bind(`app:${PERSON}`)
    assistantSession.takeRestore()

    assistantSession.bind(`app:${PERSON}`)

    expect(assistantSession.takeRestore()).toBeNull()
  })

  test('another person finds nothing, and the old key is gone', () => {
    keep(PERSON, 'c_abc12345')

    assistantSession.bind(`app:${OTHER}`)

    expect(assistantSession.conversationId('app')).toBeNull()
    expect(assistantSession.takeRestore()).toBeNull()
    expect(saved()).toBeNull()
  })

  test.each([
    ['text that is not JSON', 'c_abc12345'],
    ['JSON that is not an object', '"c_abc12345"'],
    ['an object without the person', JSON.stringify({ id: 'c_abc12345' })],
    ['an object without the id', JSON.stringify({ person: PERSON })],
    ['an id that is not text', JSON.stringify({ person: PERSON, id: 7 })],
    ['an id with characters no server id has', JSON.stringify({ person: PERSON, id: '../../x' })],
    ['an id that is too long', JSON.stringify({ person: PERSON, id: 'c'.repeat(65) })],
    ['an empty id', JSON.stringify({ person: PERSON, id: '' })],
  ])('%s is not a conversation: no id, no history to ask for', (_name, value) => {
    storage.setItem(CONVERSATION_STORAGE, value)

    assistantSession.bind(`app:${PERSON}`)

    expect(assistantSession.conversationId('app')).toBeNull()
    expect(assistantSession.takeRestore()).toBeNull()
  })

  test('the public surface never reads it, and leaves it alone', () => {
    keep(PERSON, 'c_abc12345')

    assistantSession.bind('public:')

    expect(assistantSession.conversationId('public')).toBeNull()
    expect(assistantSession.conversationId('app')).toBeNull()
    expect(assistantSession.takeRestore()).toBeNull()
    expect(saved()).not.toBeNull()
  })

  test('a person who walks in from a public page after the reload still gets the conversation', () => {
    keep(PERSON, 'c_abc12345')
    assistantSession.bind('public:')

    assistantSession.bind(`app:${PERSON}`)

    expect(assistantSession.conversationId('app')).toBe('c_abc12345')
    expect(assistantSession.takeRestore()).not.toBeNull()
  })

  test('before the person is known (the viewer is "app:" with nobody) nothing is read and nothing is lost', () => {
    keep(PERSON, 'c_abc12345')

    assistantSession.bind('app:')
    assistantSession.bind(`app:${PERSON}`)

    expect(assistantSession.conversationId('app')).toBe('c_abc12345')
  })

  test('a browser that blocks the storage just starts a new conversation', () => {
    vi.spyOn(storage, 'getItem').mockImplementation(() => { throw new Error('blocked') })

    expect(() => assistantSession.bind(`app:${PERSON}`)).not.toThrow()
    expect(assistantSession.conversationId('app')).toBeNull()
  })
})

describe('when the key goes away', () => {
  beforeEach(() => {
    assistantSession.bind(`app:${PERSON}`)
    assistantSession.setSignedIn(PERSON)
    assistantSession.setConversationId('app', 'c_abc12345')
  })

  test('"Bắt đầu lại"', () => {
    assistantSession.restart()

    expect(saved()).toBeNull()
    expect(assistantSession.conversationId('app')).toBeNull()
    // một launcher khác dựng lên ngay sau đó cũng không đọc lại được gì
    assistantSession.bind(`app:${PERSON}`)
    expect(assistantSession.conversationId('app')).toBeNull()
  })

  test('signing out', () => {
    assistantSession.setSignedIn(null)

    expect(saved()).toBeNull()
  })

  test('another person signing in', () => {
    assistantSession.setSignedIn(OTHER)

    expect(saved()).toBeNull()
  })

  test('another person binding the conversation', () => {
    assistantSession.bind(`app:${OTHER}`)

    expect(saved()).toBeNull()
    expect(assistantSession.conversationId('app')).toBeNull()
  })

  test('leaving the app for a public page, which closes the conversation', () => {
    assistantSession.bind('public:')

    expect(saved()).toBeNull()
  })

  test('the same person reported again (profile refreshed, token renewed) keeps it', () => {
    assistantSession.setSignedIn(PERSON)

    expect(saved()).not.toBeNull()
  })

  test('"Bắt đầu lại" on a public page leaves the app key alone', () => {
    assistantSession.bind('public:')
    keep(PERSON, 'c_abc12345')

    assistantSession.restart()

    expect(saved()).not.toBeNull()
  })
})

test('the first report of who is signed in after a reload (from nobody to the person) does not wipe the key before the conversation is read', () => {
  keep(PERSON, 'c_abc12345')

  assistantSession.setSignedIn(null)
  assistantSession.setSignedIn(PERSON)
  assistantSession.bind(`app:${PERSON}`)

  expect(assistantSession.conversationId('app')).toBe('c_abc12345')
})

describe('putting the old text back', () => {
  const LINES = [{ role: 'user', text: 'Chuyến nào đang chạy?' }, { role: 'assistant', text: 'Có 2 chuyến.' }] as const

  function reloaded() {
    keep(PERSON, 'c_abc12345')
    assistantSession.bind(`app:${PERSON}`)
    const restore = assistantSession.takeRestore()
    if (restore === null) throw new Error('restore expected')
    return restore
  }

  test('the text stands on top of the conversation under one small line saying it is the previous one', () => {
    const restore = reloaded()

    assistantSession.restoreHistory(restore, LINES)

    expect(assistantSession.get().entries.map(({ id: _id, ...entry }) => entry)).toStrictEqual([
      { kind: 'previous' },
      { kind: 'restored', role: 'user', text: 'Chuyến nào đang chạy?' },
      { kind: 'restored', role: 'assistant', text: 'Có 2 chuyến.' },
    ])
  })

  test('text that comes back after the user already sent a message goes above it: nothing is overwritten and the new lines keep their order', () => {
    const restore = reloaded()
    assistantSession.append({ kind: 'user', text: 'Còn chuyến nào chờ xếp?' }, aiEntry())

    assistantSession.restoreHistory(restore, LINES)

    expect(assistantSession.get().entries.map((entry) => entry.kind)).toStrictEqual(['previous', 'restored', 'restored', 'user', 'ai'])
    expect(assistantSession.get().entries.filter((entry) => entry.kind === 'user').map((entry) => entry.kind === 'user' && entry.text)).toStrictEqual(['Còn chuyến nào chờ xếp?'])
  })

  /**
   * Máy chủ trả chữ cũ **sau khi** lượt của người dùng đã xong (GET kẹt lâu): lượt đó đã nằm ở cả hai nơi — cuộc trò chuyện đang hiện và cuối chữ cũ. Cặp cuối của chữ cũ
   * trùng cặp câu hỏi + câu trả lời đang hiện (so chữ đã cắt khoảng trắng hai đầu) thì bỏ; chỉ ở **đuôi**: câu hỏi gợi ý lặp lại ở giữa chữ cũ thì không đụng.
   */
  describe('a turn that is already on screen is not shown twice', () => {
    const onScreen = () => assistantSession.get().entries.map((entry) => (entry.kind === 'restored' ? `${entry.role}:${entry.text}` : entry.kind))

    test('the last pair of the old text equal to the question and answer on screen is dropped (text trimmed)', () => {
      const restore = reloaded()
      assistantSession.append({ kind: 'user', text: 'Còn chuyến nào chờ xếp?' }, aiEntry())

      assistantSession.restoreHistory(restore, [...LINES, { role: 'user', text: ' Còn chuyến nào chờ xếp?  ' }, { role: 'assistant', text: 'Câu mới.\n' }])

      expect(onScreen()).toStrictEqual(['previous', 'user:Chuyến nào đang chạy?', 'assistant:Có 2 chuyến.', 'user', 'ai'])
    })

    test('several turns on screen: each pair at the tail goes, in order, and only as many as are on screen', () => {
      const restore = reloaded()
      assistantSession.append({ kind: 'user', text: 'Một?' }, { ...aiEntry(), text: 'Một.' }, { kind: 'user', text: 'Hai?' }, { ...aiEntry(), text: 'Hai.' })

      assistantSession.restoreHistory(restore, [
        ...LINES,
        { role: 'user', text: 'Hai?' }, { role: 'assistant', text: 'Hai cũ.' }, // một lượt cũ giống cặp trên màn
        { role: 'user', text: 'Một?' }, { role: 'assistant', text: 'Một.' },
        { role: 'user', text: 'Hai?' }, { role: 'assistant', text: 'Hai.' },
      ])

      expect(onScreen()).toStrictEqual([
        'previous', 'user:Chuyến nào đang chạy?', 'assistant:Có 2 chuyến.', 'user:Hai?', 'assistant:Hai cũ.', 'user', 'ai', 'user', 'ai',
      ])
    })

    test('the same question in the middle of the old text stays: only the tail is looked at', () => {
      const restore = reloaded()
      assistantSession.append({ kind: 'user', text: 'Chuyến nào đang chạy?' }, { ...aiEntry(), text: 'Có 2 chuyến.' })

      assistantSession.restoreHistory(restore, [...LINES, { role: 'user', text: 'Cảm ơn' }, { role: 'assistant', text: 'Không có gì.' }])

      expect(onScreen()).toStrictEqual(['previous', 'user:Chuyến nào đang chạy?', 'assistant:Có 2 chuyến.', 'user:Cảm ơn', 'assistant:Không có gì.', 'user', 'ai'])
    })

    test('a different answer to the same question is not the same turn: nothing is dropped', () => {
      const restore = reloaded()
      assistantSession.append({ kind: 'user', text: 'Chuyến nào đang chạy?' }, { ...aiEntry(), text: 'Bây giờ có 3 chuyến.' })

      assistantSession.restoreHistory(restore, LINES)

      expect(onScreen()).toStrictEqual(['previous', 'user:Chuyến nào đang chạy?', 'assistant:Có 2 chuyến.', 'user', 'ai'])
    })

    test('nothing on screen but a question without an answer yet: nothing is dropped', () => {
      const restore = reloaded()
      assistantSession.append({ kind: 'user', text: 'Chuyến nào đang chạy?' })

      assistantSession.restoreHistory(restore, LINES)

      expect(onScreen()).toStrictEqual(['previous', 'user:Chuyến nào đang chạy?', 'assistant:Có 2 chuyến.', 'user'])
    })

    test('the old text was only that turn: nothing is added, not even the small line', () => {
      const restore = reloaded()
      assistantSession.append({ kind: 'user', text: 'Còn chuyến nào chờ xếp?' }, aiEntry())
      const listener = vi.fn()
      const stop = assistantSession.subscribe(listener)

      assistantSession.restoreHistory(restore, [{ role: 'user', text: 'Còn chuyến nào chờ xếp?' }, { role: 'assistant', text: 'Câu mới.' }])

      stop()
      expect(onScreen()).toStrictEqual(['user', 'ai'])
      expect(listener).not.toHaveBeenCalled()
    })
  })

  test('every line gets its own id, none of them one that was used before', () => {
    const restore = reloaded()
    assistantSession.append({ kind: 'user', text: 'Hỏi' })
    const before = assistantSession.get().entries.map((entry) => entry.id)

    assistantSession.restoreHistory(restore, LINES)

    const ids = assistantSession.get().entries.map((entry) => entry.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.filter((id) => !before.includes(id))).toHaveLength(3)
  })

  test('no line, no small line', () => {
    const restore = reloaded()
    const listener = vi.fn()
    const stop = assistantSession.subscribe(listener)

    assistantSession.restoreHistory(restore, [])

    stop()
    expect(assistantSession.get().entries).toStrictEqual([])
    expect(listener).not.toHaveBeenCalled()
  })

  test.each([
    ['"Bắt đầu lại"', () => assistantSession.restart()],
    ['another person', () => assistantSession.bind(`app:${OTHER}`)],
    ['a public page', () => assistantSession.bind('public:')],
  ])('text that comes back after %s is dropped: it is not the conversation on screen any more', (_name, leave) => {
    const restore = reloaded()
    leave()

    assistantSession.restoreHistory(restore, LINES)

    expect(assistantSession.get().entries).toStrictEqual([])
  })

  test('text of a conversation that was replaced by a new one meanwhile (the old id was refused) is dropped', () => {
    const restore = reloaded()
    assistantSession.setConversationId('app', 'c_newer1234')

    assistantSession.restoreHistory(restore, LINES)

    expect(assistantSession.get().entries).toStrictEqual([])
  })

  test('a conversation the server does not know is forgotten: no id, no key, and the next question starts a new one', () => {
    const restore = reloaded()

    assistantSession.dropConversation(restore)

    expect(assistantSession.conversationId('app')).toBeNull()
    expect(saved()).toBeNull()
  })

  test('the same, late, after the user already got a new conversation: the new one stays', () => {
    const restore = reloaded()
    assistantSession.setConversationId('app', 'c_newer1234')

    assistantSession.dropConversation(restore)

    expect(assistantSession.conversationId('app')).toBe('c_newer1234')
    expect(JSON.parse(saved() ?? 'null')).toStrictEqual({ person: PERSON, id: 'c_newer1234' })
  })

  test('the same, late, after "Bắt đầu lại": nothing happens', () => {
    const restore = reloaded()
    assistantSession.restart()
    keep(OTHER, 'c_someone123')

    assistantSession.dropConversation(restore)

    expect(saved()).not.toBeNull()
  })
})
