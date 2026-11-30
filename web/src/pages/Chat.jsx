import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { SendHorizontal, ImagePlus, X, Plus, Trash2, Wrench, History, Square, Maximize2 } from 'lucide-react';
import { Fern } from '../components/PlantArt.jsx';
import { Backdrop } from '../components/Scene.jsx';
import { api, streamChat, uploadPhotos, photoUrl } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Markdown } from '../components/ui.jsx';
import { ago } from '../lib/util.js';

const SUGGESTIONS = [
  'How is my garden doing this month?',
  'What needs care this week, and does the weather change anything?',
  'What could I plant right now where I live?',
  'Why are the lower leaves on my plant turning yellow?',
];

/** The full chat page, or (embedded) the same chat inside Fern's floating panel. */
export default function Chat({ embedded, onClose, plantId }) {
  const { garden, toast, bump, config } = useApp();
  const route = useParams();
  const [localThread, setLocalThread] = useState();
  const threadId = embedded ? localThread : route.threadId;
  const [params] = useSearchParams();
  const routerNavigate = useNavigate();
  const navigate = embedded ? (path) => setLocalThread(path.split('/')[2]) : routerNavigate;
  const [plantName, setPlantName] = useState(null);
  const [threads, setThreads] = useState([]);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [showThreads, setShowThreads] = useState(false);
  const logRef = useRef();
  const fileRef = useRef();
  const abortRef = useRef();
  const activeThread = useRef(threadId);

  const loadThreads = () => api(`/chat/threads?gardenId=${garden.id}`).then((d) => setThreads(d.threads)).catch(() => {});
  useEffect(() => { loadThreads(); }, [garden.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (threadId && threadId === activeThread.current && messages.length) return; // we just created it while streaming
    activeThread.current = threadId;
    if (!threadId) { setMessages([]); return; }
    api(`/chat/threads/${threadId}`).then((d) => setMessages(d.thread.messages)).catch(() => navigate('/chat'));
  }, [threadId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setPlantName(null);
    if (!embedded || !plantId) return;
    let live = true;
    api(`/plants/${plantId}`).then((d) => live && setPlantName(d.plant.nickname)).catch(() => {});
    return () => { live = false; };
  }, [embedded, plantId]);
  useEffect(() => {
    const pid = !embedded && params.get('plant');
    if (pid && !threadId) api(`/plants/${pid}`).then((d) => setText(`How is ${d.plant.nickname} doing, and what does it need from me this week?`)).catch(() => {});
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps
  // Follow the conversation, but stop at the latest question so a long answer is read from its start.
  useEffect(() => {
    const log = logRef.current;
    const asked = log && [...log.querySelectorAll('.msg.user')].at(-1);
    if (asked) log.scrollTo({ top: asked.offsetTop - log.offsetTop - 4 });
  }, [messages]);

  const send = async (msg = text) => {
    if (busy || (!msg.trim() && !files.length)) return;
    setBusy(true);
    let photos = [];
    try { if (files.length) photos = await uploadPhotos(files); } catch (e) { toast(e.message, 'error'); setBusy(false); return; }
    const localPhotos = files.map((f) => URL.createObjectURL(f));
    setText(''); setFiles([]);
    setMessages((m) => [...m, { role: 'user', text: msg, localPhotos }, { role: 'assistant', text: '', tools: [], pending: true }]);
    const patchLast = (fn) => setMessages((m) => { const c = [...m]; c[c.length - 1] = fn({ ...c[c.length - 1] }); return c; });
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      await streamChat({ threadId: activeThread.current, gardenId: garden.id, text: msg, photos }, (ev) => {
        if (ev.type === 'thread' && !activeThread.current) { activeThread.current = ev.threadId; navigate(`/chat/${ev.threadId}`, { replace: true }); }
        else if (ev.type === 'text') patchLast((l) => ({ ...l, text: l.text + ev.text }));
        else if (ev.type === 'tool') patchLast((l) => ({ ...l, tools: [...(l.tools || []), ev.label] }));
        else if (ev.type === 'changed') bump();
        else if (ev.type === 'error') patchLast((l) => ({ ...l, error: ev.error }));
      }, ctrl.signal);
    } catch (e) {
      if (e.name !== 'AbortError') patchLast((l) => ({ ...l, error: e.message }));
    }
    patchLast((l) => ({ ...l, pending: false }));
    setBusy(false);
    loadThreads();
  };
  const stop = () => abortRef.current?.abort();
  const removeThread = async (tid) => {
    await api(`/chat/threads/${tid}`, { method: 'DELETE' });
    if (tid === threadId) navigate('/chat');
    loadThreads();
  };

  const suggestions = !embedded ? SUGGESTIONS
    : plantName ? [`How is ${plantName} doing?`, `When should I water ${plantName}?`, SUGGESTIONS[1]] : SUGGESTIONS.slice(0, 3);

  const threadList = (
    <div className="card" style={{ padding: 8 }}>
      <button className="btn soft block sm" onClick={() => { setShowThreads(false); navigate('/chat'); }}><Plus /> New chat</button>
      <div className="stack" style={{ gap: 2, marginTop: 8, maxHeight: 360, overflowY: 'auto' }}>
        {threads.map((t) => (
          <div key={t.id} className="row" style={{ padding: '8px 10px', borderRadius: 12, background: t.id === threadId ? 'var(--g100)' : 'transparent' }}>
            <button style={{ border: 0, background: 'none', textAlign: 'left', cursor: 'pointer', flex: 1, minWidth: 0 }} onClick={() => { setShowThreads(false); navigate(`/chat/${t.id}`); }}>
              <div className="small bold" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</div>
              <div className="tiny muted">{ago(t.updated_at)}</div>
            </button>
            <button className="icon-btn" style={{ width: 30, height: 30, border: 0 }} onClick={() => removeThread(t.id)} aria-label="Delete chat"><Trash2 size={14} /></button>
          </div>
        ))}
        {!threads.length && <p className="tiny muted center" style={{ padding: 10 }}>Your chats will appear here.</p>}
      </div>
    </div>
  );

  const chat = (
    <div className="chat">
      <div className="row between">
        <div className="row">
          <Fern size={44} />
          <div><h2 style={{ fontSize: '1.15rem' }}>Fern</h2><span className="tiny muted">{embedded ? 'Garden helper' : `Garden helper · knows ${garden.name}`}</span></div>
        </div>
        <div className="row" style={{ position: 'relative', gap: 6 }}>
          {embedded ? (
            <>
              <button className="icon-btn" onClick={() => setShowThreads((s) => !s)} aria-label="Past chats"><History /></button>
              <Link className="icon-btn" to={threadId ? `/chat/${threadId}` : '/chat'} aria-label="Open full page"><Maximize2 /></Link>
              <button className="icon-btn" onClick={onClose} aria-label="Close"><X /></button>
            </>
          ) : <button className="btn ghost sm" onClick={() => setShowThreads((s) => !s)}><History /> Chats</button>}
          {showThreads && <div style={{ position: 'absolute', right: 0, top: 44, zIndex: 30, width: 290, boxShadow: 'var(--shadow)', borderRadius: 22 }}>{threadList}</div>}
        </div>
      </div>

      <div className="chat-log" ref={logRef}>
        {!messages.length && (
          <div className="empty" style={{ margin: 'auto' }}>
            <Fern size={embedded ? 72 : 132} wave />
            <h2>Hi, I&rsquo;m Fern</h2>
            <p>{embedded ? 'I can see your garden and the forecast. Ask me anything, or tell me what you did and I’ll log it.' : 'Ask me anything about plants. I can see your garden, its care schedule and the forecast, and I can log care or set reminders for you.'}</p>
            {!embedded && !config.ai && <p className="tiny muted">Built-in mode: I answer from your garden&rsquo;s data and Verdant&rsquo;s plant library. Send a photo to identify a plant.</p>}
            <div className="suggestions" style={{ marginTop: 8 }}>{suggestions.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div>
          </div>
        )}
        {messages.map((m, i) => m.role === 'user' ? (
          <div key={i} className="msg user">
            {(m.photos?.length > 0 || m.localPhotos?.length > 0) && <div className="msg-photos">{(m.localPhotos || m.photos.map(photoUrl)).map((u) => <img key={u} src={u} alt="" />)}</div>}
            {m.text && <div className="bubble">{m.text}</div>}
          </div>
        ) : (
          <div key={i} className="msg bot">
            <Fern size={embedded ? 34 : 44} />
            <div className="stack" style={{ gap: 6, minWidth: 0 }}>
              {m.tools?.length > 0 && <div className="row wrap" style={{ gap: 6 }}>{[...new Set(m.tools)].map((t) => <span key={t} className="tool-pill"><Wrench /> {t}</span>)}</div>}
              {(m.text || m.pending) && <div className="bubble">{m.text ? <Markdown text={m.text} /> : <span className="typing"><i /><i /><i /></span>}</div>}
              {m.error && <div className="bubble" style={{ background: 'var(--rose-100)', borderColor: 'transparent' }}>{m.error}</div>}
            </div>
          </div>
        ))}
      </div>

      <div className="stack" style={{ gap: 8 }}>
        {files.length > 0 && (
          <div className="previews">{files.map((f, i) => (
            <div key={i} className="preview" style={{ width: 64, height: 64 }}><img src={URL.createObjectURL(f)} alt="" /><button onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label="Remove"><X /></button></div>
          ))}</div>
        )}
        <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { setFiles([...files, ...e.target.files].slice(0, 3)); e.target.value = ''; }} />
          <button type="button" className="icon-btn" style={{ border: 0 }} onClick={() => fileRef.current.click()} aria-label="Attach photo"><ImagePlus /></button>
          <textarea rows={1} value={text} placeholder="Ask about your plants…" onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
          {busy ? <button type="button" className="btn" onClick={stop} aria-label="Stop"><Square size={16} /></button>
            : <button className="btn" disabled={!text.trim() && !files.length} aria-label="Send"><SendHorizontal /></button>}
        </form>
      </div>
    </div>
  );
  if (embedded) return chat;
  return <div className="chat-page fern-jungle" data-theme="dark"><Backdrop day={false} />{chat}</div>;
}
