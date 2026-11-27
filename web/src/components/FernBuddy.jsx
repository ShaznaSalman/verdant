// Fern, floating on every page. Opens the chat in place, so nobody has to leave what they're looking at.
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../state.jsx';
import { Fern } from './PlantArt.jsx';
import { Backdrop } from './Scene.jsx';
import Chat from '../pages/Chat.jsx';

const LINES = [
  [/^\/plants\/./, 'Ask me about this plant'],
  [/^\/plants/, 'Which plant needs help?'],
  [/^\/calendar/, 'Not sure what to sow?'],
  [/^\/progress/, 'Want a quick summary?'],
  [/^\/(identify|spot)/, 'Need a hand?'],
  [/^\/$/, 'Hi! Ask me anything'],
];

export default function FernBuddy() {
  const { garden } = useApp();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false); // once opened, the chat stays mounted so the conversation survives closing
  const btn = useRef();
  const panel = useRef();
  const close = () => { setOpen(false); btn.current?.focus(); };

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector('textarea')?.focus();
    const onKey = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // On a phone Fern steps aside while you scroll down, so nothing underneath is covered, and comes back when you scroll up.
  const [aside, setAside] = useState(false);
  useEffect(() => {
    setAside(false);
    let last = window.scrollY;
    const onScroll = () => {
      const y = Math.max(0, window.scrollY);
      if (y < 24) setAside(false);
      else if (Math.abs(y - last) < 8) return; // ignore tiny wobbles
      else setAside(y > last);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  const onChatPage = pathname.startsWith('/chat');
  useEffect(() => { if (onChatPage) setOpen(false); }, [onChatPage]);
  if (!garden || pathname.startsWith('/welcome') || pathname.startsWith('/join')) return null;

  const line = LINES.find(([re]) => re.test(pathname))?.[1];
  return (
    <div className={`buddy ${onChatPage ? 'away' : ''}`}>
      {used && (
        <div ref={panel} className={`buddy-panel fern-jungle ${open ? '' : 'shut'}`} role="dialog" aria-label="Chat with Fern" data-theme="dark">
          <div className="buddy-jungle" aria-hidden>
            <Backdrop day={false} />
          </div>
          <Chat key={garden.id} embedded onClose={close} plantId={pathname.match(/^\/plants\/([^/]+)/)?.[1]} />
        </div>
      )}
      <button ref={btn} className={`buddy-btn ${open ? 'open' : ''} ${aside && !open ? 'aside' : ''}`} onClick={() => { setUsed(true); setOpen((o) => !o); }} aria-expanded={open} aria-label={open ? 'Close chat with Fern' : 'Ask Fern'}>
        {!open && line && <span key={line} className="buddy-line">{line}</span>}
        <span className="buddy-face"><Fern size={56} wave={!open} /></span>
      </button>
    </div>
  );
}
