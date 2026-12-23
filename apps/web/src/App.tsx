import {useEffect, useState, type ReactNode} from 'react';
import {NavLink, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import {Study} from './Study';
import {Live} from './Live';
import {Chats} from './Chats';
import {Building2, ListTodo, Users, Bell, Files, History, Play, Pause, RotateCcw, Settings, Network, Sun, Moon, ArrowUpRight, Search, BookOpen, Hammer, ShieldCheck, MessagesSquare, ChevronRight, FileText, CircleAlert, WifiOff, Check, X} from 'lucide-react';
import type {Activity, Agent, Artifact, OfficeEvent, Task} from '../../../packages/domain/types';
import {isStale} from '../../../packages/domain/reducer';
import {demo, getDemoState} from './data/source';

const statuses = {running: 'В работе', waiting_human: 'Нужен ответ', completed: 'Завершено', failed: 'Ошибка', blocked: 'Заблокировано'};
const validations = {not_checked: 'Не проверено', running: 'Проверяется', passed: 'Проверка пройдена', failed: 'Проверка не пройдена'};
const rooms: {id: Activity; title: string; subtitle: string; icon: typeof BookOpen}[] = [
  {id: 'research', title: 'Библиотека', subtitle: 'Поиск и чтение источников', icon: BookOpen},
  {id: 'build', title: 'Мастерская', subtitle: 'Код, файлы и материалы', icon: Hammer},
  {id: 'validate', title: 'Проверка', subtitle: 'Тесты и ревью', icon: ShieldCheck},
  {id: 'human', title: 'Переговорная', subtitle: 'Взаимодействие с человеком', icon: MessagesSquare},
];
const navigation = [
  {path: '/', label: 'Офис', icon: Building2}, {path: '/tasks', label: 'Задачи', icon: ListTodo},
  {path: '/agents', label: 'Агенты', icon: Users}, {path: '/attention', label: 'Внимание', icon: Bell},
  {path: '/results', label: 'Результаты', icon: Files}, {path: '/events', label: 'События', icon: History},
  {path: '/scenarios', label: 'Сценарии', icon: Play}, {path: '/settings', label: 'Настройки', icon: Settings},
  {path: '/blueprint', label: 'Карта экранов', icon: Network},
];
const eventTitles: Record<OfficeEvent['type'], string> = {
  'agent.log': 'Сообщение агента',
  'task.created': 'Создана задача', 'task.status': 'Состояние задачи', 'agent.activity': 'Действие агента',
  heartbeat: 'Сигнал присутствия', 'attention.requested': 'Запрошено уточнение', 'attention.resolved': 'Получен ответ в среде агентов',
  'artifact.created': 'Создана версия результата', 'validation.finished': 'Завершена проверка', handoff: 'Передача работы', 'tool.failed': 'Ошибка инструмента',
};
const formatTime = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
const requestLabel = (n: number) => n === 1 ? 'запрос' : n > 1 && n < 5 ? 'запроса' : 'запросов';
function Badge({kind, children}: {kind?: string; children: ReactNode}) {return <span className={`badge ${kind ?? ''}`}>{children}</span>}
function Empty({children}: {children: ReactNode}) {return <div className="empty">{children}</div>}

export function App() {
  const {pathname}=useLocation();
  return pathname==='/live'?<Chats/>:pathname==='/runs'?<Live/>:pathname==='/study'?<Study/>:<Workspace/>;
}
function Workspace() {
  const [theme, setTheme] = useState(() => localStorage.getItem('office-theme') ?? 'dark');
  const [time, setTime] = useState(46);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selectedTask, setSelectedTask] = useState<string | null>('t1');
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [artifact, setArtifact] = useState<Artifact | null>(null);
  const [query, setQuery] = useState('');
  const [eventFilter, setEventFilter] = useState('all');
  const [reducedMotion, setReducedMotion] = useState(false);
  const navigate = useNavigate();
  const state = getDemoState(time);
  const tasks = Object.values(state.tasks);
  const agents = Object.values(state.agents);
  const artifacts = Object.values(state.artifacts);
  const attention = Object.values(state.attention).filter(a => !a.resolved);
  const events = demo.events.filter(e => e.at <= time);
  const task = selectedTask ? state.tasks[selectedTask] : null;
  const agent = selectedAgent ? state.agents[selectedAgent] : null;
  useEffect(() => {document.documentElement.dataset.theme = theme; localStorage.setItem('office-theme', theme)}, [theme]);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setTime(t => Math.min(demo.duration, t + speed)), 1000);
    return () => clearInterval(timer);
  }, [playing, speed]);
  useEffect(() => {if (time >= demo.duration) setPlaying(false)}, [time]);
  useEffect(() => {
    if (artifact) setArtifact(state.artifacts[artifact.id] ?? null);
    // Modal always follows the current replay revision.
  }, [time]);
  const chooseTask = (id: string) => {setSelectedTask(id); setSelectedAgent(null)};
  const chooseAgent = (a: Agent) => {setSelectedAgent(a.id); setSelectedTask(a.taskId)};
  const hasTask = (e: OfficeEvent, id: string) => ('taskId' in e && e.taskId === id) || ('artifactId' in e && state.artifacts[e.artifactId]?.taskId === id);
  const recent = (task ? events.filter(e => hasTask(e, task.id)) : events).filter(e => e.type !== 'heartbeat').slice(-4).reverse();
  const taskRows = (items: Task[]) => <div className="table-scroll"><table><thead><tr><th>Задача</th><th>Работа</th><th>Участники</th><th>Результаты</th></tr></thead><tbody>{items.map(t => <tr key={t.id} className={selectedTask === t.id ? 'selected-row' : ''}><td><button className="text-button" onClick={() => chooseTask(t.id)}>{t.title} <ChevronRight size={14}/></button><small>{t.id.toUpperCase()}</small></td><td><Badge kind={t.status}>{statuses[t.status]}</Badge></td><td>{agents.filter(a => a.taskId === t.id).map(a => a.name).join(', ') || '—'}</td><td>{artifacts.filter(a => a.taskId === t.id).map(a => <button className="artifact-line" key={a.id} onClick={() => setArtifact(a)}><FileText size={15}/>{a.name}<Badge kind={a.validation}>{validations[a.validation]}</Badge></button>)}</td></tr>)}</tbody></table></div>;
  const agentButton = (a: Agent) => {
    const stale = a.status !== 'completed' && isStale(a.lastSeen, time);
    return <button key={a.id} className={`agent ${selectedAgent === a.id ? 'chosen' : ''} ${stale ? 'stale' : ''}`} onClick={() => chooseAgent(a)} aria-pressed={selectedAgent === a.id}>
      <span className={`avatar ${a.status}`}>{a.name[0]}</span><strong>{a.name}</strong>
      <span className="agent-status">{stale ? <><WifiOff size={13}/>Нет свежих данных</> : <><span className={`dot ${a.status}`}/>{statuses[a.status]}</>}</span>
      <small>{state.tasks[a.taskId]?.title}</small>
    </button>;
  };
  const eventList = (list: OfficeEvent[]) => <div className="event-list">{list.length ? list.map(e => <button className="event-row" key={e.id} onClick={() => {if ('taskId' in e) chooseTask(e.taskId); else if ('artifactId' in e && state.artifacts[e.artifactId]) setArtifact(state.artifacts[e.artifactId]); else if ('agentId' in e && state.agents[e.agentId]) chooseAgent(state.agents[e.agentId]); else if ('requestId' in e && state.attention[e.requestId]) chooseTask(state.attention[e.requestId].taskId)}}><span className="event-time">{formatTime(e.at)}</span><span><strong>{eventTitles[e.type]}</strong><small>{'message' in e ? e.message : 'question' in e ? e.question : e.type === 'handoff' ? `${state.agents[e.from]?.name ?? e.from} → ${state.agents[e.to]?.name ?? e.to}` : 'taskId' in e ? state.tasks[e.taskId]?.title : 'artifactId' in e ? state.artifacts[e.artifactId]?.name : e.id}</small></span><ChevronRight size={14}/></button>) : <Empty>В этом срезе событий пока нет.</Empty>}</div>;
  return <div className={`app ${reducedMotion ? 'reduced-motion' : ''}`}>
    <aside className="sidebar">
      <a href="#/" className="brand"><Building2 size={25}/><span>ИИ-офис<small>Рабочее пространство</small></span></a>
      <div className="project"><span className="project-icon">01</span><div><strong>Исследование</strong><small>Демонстрационный проект</small></div></div>
      <nav aria-label="Основная навигация">{navigation.map(n => <NavLink end={n.path === '/'} to={n.path} key={n.path}><n.icon size={18}/>{n.label}{n.path === '/attention' && attention.length > 0 && <span className="count">{attention.length}</span>}</NavLink>)}<NavLink to="/study"><BookOpen size={18}/>Исследование</NavLink></nav>
      <div className="sidebar-bottom"><Badge>Синтетические данные</Badge><p>Режим наблюдения</p><small>Поручения и разрешения — в среде агентов.</small></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><span className="breadcrumb">Проекты <ChevronRight size={13}/> Исследование <Badge>Прототип 0.1</Badge></span><div className="top-actions"><button className="attention-button" onClick={() => navigate('/attention')}><Bell size={16}/>{attention.length} {requestLabel(attention.length)}</button><button className="icon-button" aria-label="Переключить тему" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={18}/> : <Moon size={18}/>}</button><span className="user-avatar">А</span></div></header>
      <div className="replay-bar"><span className="demo-label"><span className="demo-dot"/>ДЕМО · {demo.name}</span><button className="icon-button" aria-label={playing ? 'Пауза' : 'Проиграть'} onClick={() => setPlaying(!playing)}>{playing ? <Pause size={16}/> : <Play size={16}/>}</button><button className="icon-button" aria-label="В начало" onClick={() => {setTime(0); setPlaying(false)}}><RotateCcw size={15}/></button><input aria-label="Время сценария" type="range" min="0" max={demo.duration} value={time} onChange={e => {setTime(Number(e.target.value)); setPlaying(false)}}/><span className="clock">{time} / {demo.duration} с</span><select aria-label="Скорость" value={speed} onChange={e => setSpeed(Number(e.target.value))}><option value={1}>1×</option><option value={2}>2×</option><option value={5}>5×</option></select></div>
      <div className="content-layout"><main>
        <Routes>
          <Route path="/" element={<><div className="page-heading"><div><p className="eyebrow">ЭТАЖ 01 / ОБЗОР</p><h1>Команда в работе</h1><p>{agents.length} агентов · {tasks.length} задачи · момент {time} с</p></div><button onClick={() => navigate('/tasks')}><ListTodo size={16}/>Перейти к списку</button></div><div className="floorplan">{rooms.map(r => <section key={r.id} className={`room room-${r.id}`}><div className="room-heading"><r.icon size={19}/><div><h2>{r.title}</h2><small>{r.subtitle}</small></div><span className="room-count">{agents.filter(a => a.activity === r.id).length}</span></div><div className="room-agents">{agents.filter(a => a.activity === r.id).map(agentButton)}{!agents.some(a => a.activity === r.id) && <span className="room-empty">Пока никого</span>}</div></section>)}</div><div className="legend"><span><i className="dot running"/>В работе</span><span><i className="dot waiting_human"/>Нужен ответ</span><span><WifiOff size={13}/>Нет свежих данных</span><span>Комната = действие</span></div><section className="section"><div className="section-heading"><h2>Последние события</h2><button className="text-button" onClick={() => navigate('/events')}>Все события <ChevronRight size={14}/></button></div>{eventList(events.filter(e => e.type !== 'heartbeat').slice(-3).reverse())}</section></>}/>
          <Route path="/tasks" element={<><PageTitle eyebrow="РАБОТА КОМАНДЫ" title="Задачи" text="Те же данные, что и в офисе. Выберите задачу, чтобы увидеть подробности."/><label className="search"><Search size={16}/><input placeholder="Поиск по названию задачи" value={query} onChange={e => setQuery(e.target.value)}/></label>{taskRows(tasks.filter(t => t.title.toLowerCase().includes(query.toLowerCase())))}</>}/>
          <Route path="/agents" element={<><PageTitle eyebrow="УЧАСТНИКИ" title="Агенты" text="Действие, задача и последнее наблюдаемое состояние каждого участника."/><div className="agent-directory">{agents.map(agentButton)}</div>{!agents.length && <Empty>Агенты появятся после начала сценария.</Empty>}</>}/>
          <Route path="/attention" element={<><PageTitle eyebrow="ТРЕБУЕТ РЕШЕНИЯ" title="Ваше внимание" text="Ответы и разрешения выдаются в исходной среде выполнения."/>{attention.map(a => <section className="attention-card" key={a.id}><Badge kind="waiting_human"><CircleAlert size={13}/>Нужен ответ</Badge><h2>{a.question}</h2><p>{state.tasks[a.taskId]?.title} · {state.agents[a.agentId]?.name}</p><button className="primary" onClick={() => {chooseTask(a.taskId); navigate('/')}}>Показать в офисе <ArrowUpRight size={15}/></button></section>)}{!attention.length && <Empty><Check size={24}/>В этом срезе нет открытых запросов.</Empty>}</>}/>
          <Route path="/results" element={<><PageTitle eyebrow="МАТЕРИАЛЫ" title="Результаты" text="Завершение задачи и успешная проверка показаны независимо."/><div className="result-grid">{artifacts.map(a => <button className="result-card" key={a.id} onClick={() => setArtifact(a)}><FileText size={25}/><strong>{a.name}</strong><small>{state.tasks[a.taskId]?.title} · версия {a.revision}</small><Badge kind={a.validation}>{validations[a.validation]}</Badge><span className="text-link">Открыть результат <ArrowUpRight size={14}/></span></button>)}</div>{!artifacts.length && <Empty>Результаты ещё не созданы. Переместитесь к 30-й секунде.</Empty>}</>}/>
          <Route path="/events" element={<><PageTitle eyebrow="ИСТОРИЯ ПРОЕКТА" title="События" text="Нормализованный журнал. Выбор события открывает связанную задачу или результат."/><div className="filter-bar"><label>Тип события <select value={eventFilter} onChange={e => setEventFilter(e.target.value)}><option value="all">Все события</option>{Object.entries(eventTitles).map(([v, label]) => <option value={v} key={v}>{label}</option>)}</select></label></div>{eventList(events.filter(e => eventFilter === 'all' || e.type === eventFilter).slice().reverse())}</>}/>
          <Route path="/scenarios" element={<><PageTitle eyebrow="ЛАБОРАТОРИЯ" title="Сценарии и проигрывание" text="Один воспроизводимый журнал, одинаковый для офиса и списка."/><section className="scenario-card"><Badge>Сценарий 01 · 100 секунд</Badge><h2>{demo.name}</h2><p>{demo.description}</p><button className="primary" onClick={() => {setTime(0); setPlaying(true); navigate('/')}}><Play size={16}/>Запустить сценарий</button></section><h2 className="spaced">Контрольные точки</h2><div className="checkpoint-grid">{[[10,'Параллельная работа'],[20,'Запрос уточнения'],[46,'Результат без проверки'],[60,'Ошибка и устаревшие данные'],[76,'Проверка пройдена'],[86,'Новая версия: нужна проверка'],[100,'Завершение']].map(([at, label]) => <button key={at} onClick={() => {setTime(Number(at)); setPlaying(false); navigate('/')}}><span>{at} с</span>{label}<ChevronRight size={15}/></button>)}</div></>}/>
          <Route path="/settings" element={<><PageTitle eyebrow="РАБОЧЕЕ ПРОСТРАНСТВО" title="Настройки" text="Параметры отображения и статус подключения."/><section className="settings-section"><h2>Внешний вид</h2><div className="setting-row"><span>Тема интерфейса</span><select aria-label="Тема интерфейса" value={theme} onChange={e => setTheme(e.target.value)}><option value="dark">Тёмная</option><option value="light">Светлая</option></select></div><label className="setting-row">Уменьшить движение<input type="checkbox" checked={reducedMotion} onChange={e => setReducedMotion(e.target.checked)}/></label></section><section className="settings-section"><h2>Источник событий</h2><div className="setting-row"><span>Текущий источник</span><Badge>Локальный JSON</Badge></div><p>Подключение к реальным агентам запланировано через HTTP + SSE. Сейчас все экраны используют синтетический сценарий.</p><code>GET /api/v1/projects/p1/snapshot</code><code>GET /api/v1/projects/p1/stream?after=19</code></section><section className="settings-section"><h2>Свежесть данных</h2><p>В прототипе: более 30 секунд без сигнала — «Нет свежих данных». Это не означает ошибку или остановку работы.</p></section></>}/>
          <Route path="/blueprint" element={<><PageTitle eyebrow="ПРОЕКТИРОВАНИЕ" title="Карта экранов" text="Кликабельная спецификация вкладок. Панель задачи доступна из любого раздела."/><div className="blueprint-grid">{navigation.filter(n => n.path !== '/blueprint').map((n, i) => <button key={n.path} onClick={() => navigate(n.path)}><span className="eyebrow">0{i + 1} · {n.path}</span><n.icon size={23}/><h2>{n.label}</h2><p>{['Пространственная сцена, комнаты, участники и передачи.','Список с состояниями и теми же данными, что в офисе.','Участники, их задачи, активность и свежесть.','Запросы уточнения и переход в исходную среду.','Файлы, версии, предпросмотр и проверки.','Журнал, фильтрация и переход к связанному объекту.','Синтетические журналы, контрольные точки и перемотка.','Тема, доступность и подключение источника.'][i]}</p><span className="text-link">Открыть экран <ArrowUpRight size={14}/></span></button>)}</div><section className="section"><h2>Основной путь</h2><div className="flow"><span>Офис / список</span><ChevronRight/><span>Задача</span><ChevronRight/><span>Событие / результат</span><ChevronRight/><span>Среда агентов</span></div><p>Loading · Empty · Error · Stale · Waiting · Completed — состояния для макетов описаны в docs/UX-SPEC.md.</p></section></>}/>
          <Route path="*" element={<Empty>Такого экрана нет. <NavLink to="/">Вернуться в офис</NavLink></Empty>}/>
        </Routes>
      </main><aside className="inspector" aria-label="Подробности задачи"><div className="inspector-label">ПОДРОБНОСТИ {selectedTask && <button className="icon-button" aria-label="Закрыть подробности" onClick={() => {setSelectedTask(null); setSelectedAgent(null)}}><X size={15}/></button>}</div>{task ? <><small>{task.id.toUpperCase()} / ИССЛЕДОВАНИЕ</small><h2>{task.title}</h2><Badge kind={task.status}>{statuses[task.status]}</Badge>{agent && <section><h3>Выбранный агент</h3><strong>{agent.name}</strong><p>{statuses[agent.status]} · {rooms.find(r => r.id === agent.activity)?.title}</p><small>Последний сигнал: {agent.lastSeen} с{isStale(agent.lastSeen, time) && agent.status !== 'completed' ? ' · Нет свежих данных' : ''}</small></section>}{attention.filter(a => a.taskId === task.id).map(a => <section className="request" key={a.id}><h3>Запрос от {state.agents[a.agentId]?.name ?? 'агента'}</h3><p>{a.question}</p><button disabled title="Демо: ссылка на среду выполнения ещё не настроена">Открыть в среде агентов <ArrowUpRight size={14}/></button><small>В демо внешняя среда не подключена.</small></section>)}<section><h3>Участники</h3>{agents.filter(a => a.taskId === task.id).map(a => <button className="participant" key={a.id} onClick={() => chooseAgent(a)}><span className={`mini-avatar ${a.status}`}>{a.name[0]}</span><span>{a.name}<small>{a.status !== 'completed' && isStale(a.lastSeen, time) ? 'Нет свежих данных' : statuses[a.status]}</small></span><ChevronRight size={13}/></button>)}</section><section><h3>Результаты</h3>{artifacts.filter(a => a.taskId === task.id).map(a => <button className="inspector-file" key={a.id} onClick={() => setArtifact(a)}><FileText size={17}/><span>{a.name}<small>Версия {a.revision} · {validations[a.validation]}</small></span></button>)}{!artifacts.some(a => a.taskId === task.id) && <p>Результатов пока нет.</p>}</section><section><h3>История задачи</h3>{eventList(recent)}</section></> : <Empty>Выберите задачу или агента, чтобы увидеть подробности.</Empty>}</aside></div>
      <footer><span>Синтетический журнал · без внутренних данных</span><span>Офис и список используют один расчёт состояния</span></footer>
    </div>
    {artifact && <div className="modal-backdrop" onClick={() => setArtifact(null)}><section className="artifact-modal" role="dialog" aria-modal="true" aria-labelledby="artifact-title" onClick={e => e.stopPropagation()} onKeyDown={e => {if(e.key === 'Escape') setArtifact(null)}}><div className="section-heading"><div><small>ПРЕДПРОСМОТР РЕЗУЛЬТАТА</small><h2 id="artifact-title">{artifact.name}</h2></div><button autoFocus className="icon-button" aria-label="Закрыть результат" onClick={() => setArtifact(null)}><X size={20}/></button></div><p>Версия {artifact.revision} <Badge kind={artifact.validation}>{validations[artifact.validation]}</Badge></p><pre>{artifact.content}</pre><p className="muted">Синтетический материал. Проверка привязана к версии файла.</p></section></div>}
  </div>;
}
function PageTitle({eyebrow, title, text}: {eyebrow: string; title: string; text: string}) {return <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{text}</p></div></div>}
