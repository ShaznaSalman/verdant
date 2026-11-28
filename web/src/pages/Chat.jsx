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

