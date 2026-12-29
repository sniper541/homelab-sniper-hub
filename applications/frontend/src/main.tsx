import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { motion } from 'framer-motion'
import {
  LayoutDashboard, Bookmark, Terminal, Code2,
  StickyNote, Server, ShieldCheck, Star, Search,
  Plus, Moon, Sun, Copy, Trash2, Pencil,
  LogOut, Menu, X, ExternalLink, Crosshair
} from 'lucide-react'
import { auth, api, Item, Kind } from './api'
import './style.css'

const sections = [
  { id: 'all', label: 'Обзор', icon: LayoutDashboard },
  { id: 'bookmark', label: 'Закладки', icon: Bookmark },
  { id: 'command', label: 'Команды', icon: Terminal },
  { id: 'script', label: 'Скрипты', icon: Code2 },
  { id: 'note', label: 'Заметки', icon: StickyNote },
  { id: 'server', label: 'Серверы', icon: Server },
  { id: 'favorite', label: 'Избранное', icon: Star }
]

const emptyItem = {
  kind: 'note' as Kind,
  title: '',
  content: '',
  category: '',
  tags: [] as string[],
  details: {},
  favorite: false
}

function App() {
  const [items, setItems] = useState<Item[]>([])
  const [section, setSection] = useState('all')
  const [query, setQuery] = useState('')
  const [editor, setEditor] = useState<Partial<Item> | null>(null)
  const [notice, setNotice] = useState('')
  const [menu, setMenu] = useState(false)
  const [theme, setTheme] = useState(
    localStorage.getItem('hub-theme') || 'dark'
  )

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('hub-theme', theme)
  }, [theme])

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ q: query })

    if (section === 'favorite') params.set('favorite', 'true')
    else if (section !== 'all') params.set('kind', section)

    const timer = setTimeout(() => {
      api<Item[]>('/items?' + params)
        .then(data => { if (active) setItems(data) })
        .catch(e => { if (active) setNotice(e.message) })
    }, 200)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [section, query])

  function notify(message: string) {
    setNotice(message)
    setTimeout(() => setNotice(''), 3000)
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!editor) return

    try {
      const { id, ...payload } = editor
      const result = await api<Item>(
        id ? `/items/${id}` : '/items',
        id ? 'PUT' : 'POST',
        payload
      )

      setItems(old => {
        const rest = old.filter(x => x.id !== result.id)
        const matches = section === 'all'
          || section === result.kind
          || (section === 'favorite' && result.favorite)
        return matches ? [result, ...rest] : rest
      })

      setEditor(null)
      notify('Сохранено')
    } catch (e) {
      notify(String(e))
    }
  }

  async function remove(id: number) {
    if (!confirm('Удалить запись?')) return
    try {
      await api(`/items/${id}`, 'DELETE')
      setItems(old => old.filter(x => x.id !== id))
      notify('Запись удалена')
    } catch (e) {
      notify(String(e))
    }
  }

  async function favorite(item: Item) {
    try {
      const { id, ...payload } = item
      const result = await api<Item>(`/items/${id}`, 'PUT', {
        ...payload, favorite: !item.favorite
      })
      setItems(old => old.map(x => x.id === id ? result : x)
        .filter(x => section !== 'favorite' || x.favorite))
    } catch (e) {
      notify(String(e))
    }
  }

  function safeLink(value: string) {
    try {
      const url = new URL(value)
      return ['https:', 'http:'].includes(url.protocol)
        ? url.href : null
    } catch {
      return null
    }
  }

  return (
    <div className="layout">
      <aside className={menu ? 'sidebar open' : 'sidebar'}>
        <div className="brand">
          <Crosshair size={30} />
          <div>SNIPER<span>HUB</span><small>PERSONAL WORKSPACE</small></div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        {sections.map(s => (
          <button key={s.id}
            className={'nav ' + (section === s.id ? 'active' : '')}
            onClick={() => { setSection(s.id); setMenu(false) }}>
            <s.icon size={19} /> {s.label}
          </button>
        ))}

        <div className="nav-label">SECURITY</div>
        {auth.authenticated && <a className="nav" href="/?connect">
          <ShieldCheck size={19} /> Подключить локальный вход
        </a>}

        <button className="nav" onClick={() =>
          window.open('https://passwords.sniper541.com', '_blank', 'noopener,noreferrer')}>
          <ShieldCheck size={19} /> Хранилище
        </button>

        <div className="sidebar-bottom">
          <button className="nav" onClick={() =>
            setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun size={19}/> : <Moon size={19}/>}
            Сменить тему
          </button>
          <button className="nav" onClick={() =>
            signOut()}>
            <LogOut size={19}/> Выйти
          </button>
        </div>
      </aside>

      <main>
        <header>
          <button className="icon mobile" onClick={() => setMenu(!menu)}>
            <Menu/>
          </button>
          <div className="search">
            <Search size={19}/>
            <input placeholder="Поиск по рабочему пространству..."
              value={query} onChange={e => setQuery(e.target.value)}/>
          </div>
          <button className="primary" onClick={() => setEditor({
            ...emptyItem,
            kind: ['all', 'favorite'].includes(section)
              ? 'note' : section as Kind
          })}>
            <Plus size={19}/> Добавить
          </button>
        </header>

        <section className="intro">
          <div className="eyebrow">YOUR DIGITAL WORKSPACE</div>
          <h1>{sections.find(s => s.id === section)?.label}</h1>
          <p>Всё важное. В одном месте.</p>
        </section>

        <div className="stats">
          <div><small>Записей в разделе</small><strong>{items.length}</strong></div>
          <div><small>Избранное в разделе</small><strong>{items.filter(i => i.favorite).length}</strong></div>
          <div><small>Подключение</small><strong className="online">Online</strong></div>
        </div>

        <div className="cards">
          {items.map(item => {
            const Icon = sections.find(s => s.id === item.kind)?.icon || StickyNote
            const link = item.kind === 'bookmark' ? safeLink(item.content) : null

            return (
              <motion.article key={item.id} layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="card">
                <div className="card-top">
                  <div className="item-icon"><Icon size={22}/></div>
                  <button className={'icon ' + (item.favorite ? 'gold' : '')}
                    onClick={() => favorite(item)}><Star size={18}/></button>
                </div>
                <h3>{item.title}</h3>
                <small>{item.category || 'Без категории'}</small>
                <pre>{item.content}</pre>
                <div className="tags">
                  {item.tags.map((t, i) => <span key={i}>{t}</span>)}
                </div>
                <div className="actions">
                  {link && <a className="icon" href={link}
                    target="_blank" rel="noopener noreferrer"><ExternalLink size={17}/></a>}
                  <button className="icon" title="Копировать" onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(item.content)
                      notify('Скопировано')
                    } catch { notify('Не удалось скопировать') }
                  }}><Copy size={17}/></button>
                  <button className="icon" title="Редактировать"
                    onClick={() => setEditor(item)}><Pencil size={17}/></button>
                  <button className="icon danger" title="Удалить"
                    onClick={() => remove(item.id)}><Trash2 size={17}/></button>
                </div>
              </motion.article>
            )
          })}
        </div>

        {!items.length && <div className="empty">
          <Crosshair size={44}/>
          <h3>Здесь пока пусто</h3>
          <p>Добавь свою первую запись.</p>
        </div>}
      </main>

      {editor && <div className="overlay">
        <motion.form className="modal"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          onSubmit={save}>
          <div className="modal-title">
            <h2>{editor.id ? 'Редактировать' : 'Новая запись'}</h2>
            <button type="button" className="icon"
              onClick={() => setEditor(null)}><X/></button>
          </div>

          <label>Тип записи</label>
          <select value={editor.kind} onChange={e =>
            setEditor({ ...editor, kind: e.target.value as Kind })}>
            {sections.filter(s => !['all', 'favorite'].includes(s.id))
              .map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>

          <label>Название</label>
          <input required maxLength={255} value={editor.title}
            onChange={e => setEditor({ ...editor, title: e.target.value })}/>

          <label>Категория</label>
          <input value={editor.category} onChange={e =>
            setEditor({ ...editor, category: e.target.value })}/>

          <label>Содержимое</label>
          <textarea rows={7} value={editor.content} onChange={e =>
            setEditor({ ...editor, content: e.target.value })}/>

          <label>Теги через запятую</label>
          <input value={editor.tags?.join(',')} onChange={e =>
            setEditor({ ...editor, tags: e.target.value.split(',') })}/>

          <button className="primary" type="submit">Сохранить</button>
        </motion.form>
      </div>}

      {notice && <div className="toast">{notice}</div>}
    </div>
  )
}

const root = createRoot(document.getElementById('root')!)

root.render(<div className="loading">SNIPER HUB · Подключение...</div>)

async function signOut() {
  if (auth.authenticated) return auth.logout({ redirectUri: location.origin })
  const result = await fetch('/api/auth/logout', { method: 'POST' })
  if (result.ok) location.replace('/')
  else window.alert('Не удалось завершить сеанс. Повторите выход.')
}

function Login({ enroll = false }: { enroll?: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const response = await fetch(enroll ? '/api/auth/enroll' : '/api/auth/login', {
        method: 'POST',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          ...(enroll ? { Authorization: `Bearer ${auth.idToken}` } : {})
        },
        body: JSON.stringify({ username: data.get('username'), password: data.get('password') })
      })
      if (response.ok) return location.replace('/')
      setError(enroll ? 'Проверьте, что вход свежий и профиль ещё не подключён.' :
        'Вход не выполнен. Проверьте данные и повторите позже.')
    } catch {
      setError('Не удалось подключиться к серверу.')
    } finally {
      setBusy(false)
    }
  }
  return <main className="loading">
    <form className="hub-login" onSubmit={submit}>
      <h1>{enroll ? 'Подключить локальный вход' : 'Вход в Sniper Hub'}</h1>
      <label>Логин<input required name="username" minLength={3} maxLength={80} autoComplete="username"/></label>
      <label>{enroll ? 'Новый пароль от 14 символов' : 'Пароль'}
        <input required name="password" type="password" minLength={14} maxLength={256}
          autoComplete={enroll ? 'new-password' : 'current-password'}/>
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{enroll ? 'Сохранить и войти' : 'Войти'}</button>
      {enroll ? <a href="/">Назад</a> : <>
        <a href="/?connect">Подключить вход для существующего профиля</a>
        <a href="/?legacy">Прежний вход</a>
      </>}
    </form>
  </main>
}

async function start() {
  const query = new URLSearchParams(location.search)
  if (query.has('connect') || query.has('legacy')) {
    const connect = query.has('connect')
    const loggedIn = await auth.init({ pkceMethod: 'S256', checkLoginIframe: false })
    if (!loggedIn) {
      if (location.hash.includes("error=")) throw new Error("Login cancelled")
      await auth.login({ redirectUri: location.origin + (connect ? '/?connect' : '/?legacy'),
        ...(connect ? { prompt: 'login' as const, maxAge: 0 } : {}) })
      return
    }
    root.render(connect ? <Login enroll/> : <App/>)
    return
  }
  const response = await fetch('/api/auth/session', { cache: 'no-store' })
  root.render(response.status === 204 ? <App/> : <Login/>)
}
start().catch(() => root.render(<div className="loading">Не удалось проверить вход. Обновите страницу.</div>))
