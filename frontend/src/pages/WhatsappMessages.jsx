import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { formatWhatsapp } from '../utils/format';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import Spinner from '../components/ui/Spinner';
import { MdOutlineSync, MdArrowBack, MdOutlineScience } from 'react-icons/md';
import './WhatsappMessages.css';

const REFRESH_MS = 10000;
const QUICK = ['pesan', '1', 'ya', 'status', 'batal'];
const time = (d) => new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

// Read-only log of the WhatsApp ordering chats, plus an optional test chat to act as a buyer.
export default function WhatsappMessages() {
  const [conversations, setConversations] = useState(null);
  const [selected, setSelected] = useState(null); // phone
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState('');
  const [testOpen, setTestOpen] = useState(false);
  const [testPhone, setTestPhone] = useState('');
  const [testText, setTestText] = useState('');
  const [testError, setTestError] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  const loadList = useCallback(() =>
    api.get('/whatsapp/conversations')
      .then((r) => { setConversations(r.data); setError(''); })
      .catch((e) => setError(e.response?.data?.message || 'Could not load conversations')), []);

  const loadChat = useCallback((phone) =>
    api.get(`/whatsapp/conversations/${phone}`).then((r) => setMessages(r.data)).catch(() => {}), []);

  const refresh = useCallback(() => {
    loadList();
    if (selected) loadChat(selected);
  }, [loadList, loadChat, selected]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages]);

  const open = (phone) => { setMessages([]); setSelected(phone); setTestPhone(phone); setTestError(''); };
  const closeChat = () => { setSelected(null); setTestOpen(false); };

  const sendTest = async (text) => {
    if (!text.trim()) return;
    setSending(true); setTestError('');
    try {
      const r = await api.post('/whatsapp/simulate', { phone: testPhone, text });
      setTestText(''); setSelected(r.data.phone); setTestPhone(r.data.phone);
      await Promise.all([loadList(), loadChat(r.data.phone)]);
    } catch (e) {
      setTestError(e.response?.data?.message || 'Could not send the test message');
    } finally {
      setSending(false);
    }
  };

  const current = conversations?.find((c) => c.phone === selected);
  const showChat = Boolean(selected) || testOpen;

  if (!conversations && !error) return <Spinner fullPage label="Loading conversations…" />;

  return (
    <div>
      <PageHeader
        title="WhatsApp Messages"
        subtitle="Buyer chats with the ordering bot. Orders they confirm appear in Orders with source WhatsApp."
        action={
          <div className="wa__actions">
            <Button variant={testOpen ? 'primary' : 'secondary'} icon={<MdOutlineScience />} onClick={() => setTestOpen((o) => !o)}>
              Test chat
            </Button>
            <Button variant="secondary" icon={<MdOutlineSync />} onClick={refresh}>Refresh</Button>
          </div>
        }
      />
      <Alert tone="danger">{error}</Alert>

      <div className={`wa ${showChat ? 'wa--chat-open' : ''}`}>
        {/* ---- Conversations ---- */}
        <aside className="wa__list">
          <div className="wa__list-head">Conversations{conversations ? ` (${conversations.length})` : ''}</div>
          <div className="wa__list-body">
            {conversations?.length === 0 && (
              <p className="wa__empty">No messages yet. Conversations appear when a buyer messages your WhatsApp number{testOpen ? '' : ', or start a test chat'}.</p>
            )}
            {conversations?.map((c) => (
              <button key={c.phone} className={`wa__item ${c.phone === selected ? 'wa__item--active' : ''}`} onClick={() => open(c.phone)}>
                <div className="wa__item-top">
                  <span className="cell-primary">{c.name || formatWhatsapp(c.phone)}</span>
                  <span className="cell-secondary">{time(c.lastAt)}</span>
                </div>
                <div className="wa__preview">{c.lastDirection === 'out' ? 'Bot: ' : ''}{c.lastText}</div>
              </button>
            ))}
          </div>
        </aside>

        {/* ---- Chat ---- */}
        <section className="wa__chat">
          {selected ? (
            <div className="wa__chat-head">
              <button className="icon-btn wa__back" onClick={closeChat} aria-label="Back to conversations"><MdArrowBack /></button>
              <div>
                <div className="cell-primary">{current?.name || 'Unregistered number'}</div>
                <div className="cell-secondary mono">{formatWhatsapp(selected)}</div>
              </div>
            </div>
          ) : (
            <div className="wa__chat-head wa__chat-head--plain">
              <button className="icon-btn wa__back" onClick={closeChat} aria-label="Back to conversations"><MdArrowBack /></button>
              <div className="cell-primary">{testOpen ? 'New test chat' : 'No conversation selected'}</div>
            </div>
          )}

          <div className="wa__messages">
            {!selected && (
              <div className="wa__placeholder">
                {testOpen ? 'Enter a buyer number below and send a message to start.' : 'Select a conversation from the list.'}
              </div>
            )}
            {messages.map((m) => (
              <div key={m._id} className={`wa__bubble wa__bubble--${m.direction}`}>
                <div className="wa__text">{m.text}</div>
                <div className="wa__time">{m.direction === 'out' ? 'Bot · ' : ''}{time(m.createdAt)}{m.simulated ? ' · test' : ''}</div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {testOpen && (
            <div className="wa__composer">
              <div className="wa__composer-note">Test chat: you act as the buyer. It runs the real bot and creates real orders, but nothing is sent to WhatsApp.</div>
              {testError && <Alert tone="danger">{testError}</Alert>}
              <div className="wa__chips">
                {QUICK.map((q) => (
                  <button key={q} className="wa__chip" disabled={sending || !testPhone} onClick={() => sendTest(q)}>{q}</button>
                ))}
              </div>
              <div className="wa__composer-row">
                <input className="wa__phone" value={testPhone} onChange={(e) => setTestPhone(e.target.value)} placeholder="Buyer number, e.g. 0812…" aria-label="Buyer WhatsApp number" />
                <input
                  className="wa__msg" value={testText} placeholder="Type a message…" aria-label="Message"
                  onChange={(e) => setTestText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') sendTest(testText); }}
                />
                <Button disabled={sending || !testText.trim()} onClick={() => sendTest(testText)}>Send</Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
