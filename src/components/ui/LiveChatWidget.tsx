import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  Headset,
  MessageCircle,
  Minimize2,
  Phone,
  Send,
  Users,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { useLiveChat } from '../../hooks/useLiveChat';
import { Dropdown, DropdownItem, Tooltip } from './Primitives';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from './MotionPrimitives';

function roleBadgeLabel(role: string, lang: 'ar' | 'en'): string {
  if (role === 'Customer') return lang === 'ar' ? 'عميل' : 'Customer';
  if (role === 'Technician') return lang === 'ar' ? 'فني صلحلي' : 'Technician';
  return lang === 'ar' ? 'غرفة العمليات' : 'Operations Dispatch';
}

export function LiveChatPanel({
  compact = false,
  preferredChannelId,
  onClose,
}: {
  compact?: boolean;
  preferredChannelId?: string | null;
  onClose?: () => void;
}) {
  const { user } = useAuth();
  const { lang, pick } = useI18n();
  const {
    channels,
    activeChannelId,
    selectChannel,
    messagesByChannel,
    onlineByChannel,
    typingByChannel,
    unreadByChannel,
    connectionState,
    sendMessage,
    sendTyping,
  } = useLiveChat(true);

  const [draft, setDraft] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (preferredChannelId) {
      selectChannel(preferredChannelId);
    }
  }, [preferredChannelId, selectChannel]);

  const activeChannel = channels.find((c) => c.channelId === activeChannelId) || channels[0] || null;
  const activeId = activeChannel?.channelId || activeChannelId || '';
  const messages = activeId ? messagesByChannel[activeId] || [] : [];
  const onlinePeers = (activeId ? onlineByChannel[activeId] || [] : []).filter((p) => p.id !== user?.id);
  const typingPeer = activeId ? typingByChannel[activeId] : null;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, activeId, typingPeer]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    const sent = sendMessage(activeId, draft);
    if (sent) {
      setDraft('');
      sendTyping(activeId, false);
    }
  };

  const handleInputChange = (val: string) => {
    setDraft(val);
    if (!activeId) return;
    sendTyping(activeId, val.trim().length > 0);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      sendTyping(activeId, false);
    }, 1800);
  };

  return (
    <div
      className={`flex flex-col bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden ${
        compact ? 'h-full' : 'h-[540px] lg:h-[600px]'
      }`}
    >
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              connectionState === 'connected'
                ? 'bg-emerald-500'
                : connectionState === 'reconnecting' || connectionState === 'connecting'
                ? 'bg-amber-500 animate-pulse'
                : 'bg-neutral-400'
            }`}
          />
          <div className="min-w-0">
            <div className="font-display font-bold text-xs sm:text-sm truncate">
              {activeChannel
                ? pick(activeChannel.titleAr, activeChannel.titleEn)
                : lang === 'ar'
                ? 'المحادثة المباشرة — صلحلي'
                : 'Sal7lyy Live Chat'}
            </div>
            <div className="text-[11px] text-neutral-500 flex items-center gap-1.5 truncate">
              {connectionState === 'connected' ? (
                <Wifi className="w-3 h-3 text-emerald-500 shrink-0" />
              ) : (
                <WifiOff className="w-3 h-3 text-amber-500 shrink-0" />
              )}
              <span>
                {onlinePeers.length > 0
                  ? `${onlinePeers.map((p) => p.fullName).join(', ')} (${lang === 'ar' ? 'متصل الآن' : 'Online'})`
                  : connectionState === 'connected'
                  ? lang === 'ar'
                    ? 'متصل بالخادم الفوري'
                    : 'Live WebSocket Connected'
                  : lang === 'ar'
                  ? 'جاري إعادة الاتصال...'
                  : 'Connecting...'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {channels.length > 0 && compact && (
            <Dropdown
              align="end"
              panelClassName="w-64 max-h-64 overflow-y-auto"
              trigger={
                <button
                  type="button"
                  className="h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-[11px] font-bold inline-flex items-center gap-1 hover:border-[#fedd16]"
                >
                  <span>{lang === 'ar' ? 'الغرف' : 'Rooms'}</span>
                  <span className="font-mono-tabular text-neutral-500">({channels.length})</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              }
            >
              {(close) => (
                <div className="space-y-0.5">
                  {channels.map((ch) => (
                    <DropdownItem
                      key={ch.channelId}
                      icon={ch.kind === 'dispatch' ? Headset : Wrench}
                      label={pick(ch.titleAr, ch.titleEn)}
                      hint={unreadByChannel[ch.channelId] ? `${unreadByChannel[ch.channelId]}` : ch.referenceCode || undefined}
                      active={ch.channelId === activeId}
                      onClick={() => {
                        selectChannel(ch.channelId);
                        close();
                      }}
                    />
                  ))}
                </div>
              )}
            </Dropdown>
          )}
          {onClose && (
            <Tooltip content={lang === 'ar' ? 'تصغير' : 'Minimize'} placement="bottom">
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={onClose}
                aria-label={lang === 'ar' ? 'إغلاق المحادثة' : 'Close chat'}
                className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-neutral-800 transition-colors"
              >
                <Minimize2 className="w-4 h-4" />
              </motion.button>
            </Tooltip>
          )}
        </div>
      </div>

      {/* Body: Split sidebar in full panel mode, single feed in compact drawer */}
      <div className={`flex-1 min-h-0 flex ${compact ? 'flex-col' : 'flex-col md:flex-row'}`}>
        {!compact && (
          <aside className="md:w-72 border-b md:border-b-0 md:border-e border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/50 overflow-y-auto max-h-48 md:max-h-none">
            <div className="p-3 text-[11px] font-bold text-neutral-500 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'قنوات التواصل النشطة' : 'Active Channels'}</span>
            </div>
            {channels.length === 0 ? (
              <div className="px-4 py-6 text-xs text-neutral-500 text-center">
                {lang === 'ar' ? 'لا توجد محادثات نشطة حالياً' : 'No active channels yet'}
              </div>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                {channels.map((ch) => {
                  const isActive = ch.channelId === activeId;
                  const unread = unreadByChannel[ch.channelId] || 0;
                  return (
                    <button
                      key={ch.channelId}
                      type="button"
                      onClick={() => selectChannel(ch.channelId)}
                      className={`relative w-full p-3 text-start transition-colors flex items-start justify-between gap-2 ${
                        isActive
                          ? 'bg-[#fedd16]/15'
                          : 'hover:bg-neutral-100 dark:hover:bg-neutral-900'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="chat-channel-active-bar"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-y-0 start-0 w-[3px] bg-[#fedd16]"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {ch.kind === 'dispatch' ? (
                            <Headset className="w-3.5 h-3.5 text-[#eab308] shrink-0" />
                          ) : (
                            <Wrench className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                          )}
                          <span className="font-bold text-xs truncate">{pick(ch.titleAr, ch.titleEn)}</span>
                        </div>
                        <div className="text-[11px] text-neutral-500 truncate mt-0.5">{ch.subtitle}</div>
                        {ch.lastMessage && (
                          <div className="text-[11px] text-neutral-600 dark:text-neutral-400 truncate mt-1">
                            {ch.lastSenderName}: {ch.lastMessage}
                          </div>
                        )}
                      </div>
                      {unread > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#fedd16] text-black font-mono-tabular text-[10px] font-bold shrink-0">
                          {unread}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        )}

        {/* Messages + Composer */}
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8 text-xs text-neutral-500 space-y-2">
                <MessageCircle className="w-8 h-8 text-neutral-300 dark:text-neutral-700" />
                <p className="font-semibold text-neutral-700 dark:text-neutral-300">
                  {lang === 'ar'
                    ? 'ابدأ المحادثة الفورية مع غرفة العمليات أو الفني المختص'
                    : 'Start a real-time conversation with Operations Dispatch or your assigned technician'}
                </p>
                <p className="max-w-xs opacity-80">
                  {lang === 'ar'
                    ? 'تصل رسائلك فورياً وتُحفظ في سجل الطلب لضمان متابعة الجودة.'
                    : 'Messages sync instantaneously across portals and are stored in the job record.'}
                </p>
              </div>
            ) : (
              messages.map((m) => {
                const mine = m.sender_id === user?.id;
                return (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <div className="text-[10px] text-neutral-500 mb-0.5 px-1 flex items-center gap-1.5">
                      <span className="font-bold text-neutral-700 dark:text-neutral-300">{m.sender_name}</span>
                      <span>·</span>
                      <span>{roleBadgeLabel(m.sender_role, lang)}</span>
                      <span>·</span>
                      <span className="font-mono-tabular">
                        {new Date(m.created_at).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs sm:text-sm leading-relaxed break-words ${
                        mine
                          ? 'bg-[#fedd16] text-black font-medium rounded-te-xs'
                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-ts-xs'
                      }`}
                    >
                      {m.body}
                    </div>
                  </motion.div>
                );
              })
            )}
            <AnimatePresence>
              {typingPeer && typingPeer.userId !== user?.id && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14 }}
                  className="text-[11px] text-neutral-500 italic px-1"
                >
                  {lang === 'ar' ? `${typingPeer.userName} يكتب الآن...` : `${typingPeer.userName} is typing...`}
                </motion.div>
              )}
            </AnimatePresence>
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/70 flex items-center gap-2"
          >
            <input
              type="text"
              maxLength={2000}
              disabled={!activeId || connectionState !== 'connected'}
              value={draft}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder={
                connectionState !== 'connected'
                  ? lang === 'ar'
                    ? 'جاري الاتصال بالمحادثة...'
                    : 'Connecting to live chat...'
                  : lang === 'ar'
                  ? 'اكتب رسالتك هنا...'
                  : 'Type your message...'
              }
              className="flex-1 min-w-0 h-10 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#fedd16] disabled:opacity-60"
            />
            <motion.button
              type="submit"
              whileTap={{ scale: 0.94 }}
              disabled={!draft.trim() || !activeId || connectionState !== 'connected'}
              aria-label={lang === 'ar' ? 'إرسال' : 'Send'}
              className="h-10 px-4 rounded-xl bg-[#fedd16] hover:bg-[#e5c60d] disabled:opacity-50 text-black font-bold text-xs inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lang === 'ar' ? 'إرسال' : 'Send'}</span>
            </motion.button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function LiveChatWidget() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [preferredChannelId, setPreferredChannelId] = useState<string | null>(null);
  const { totalUnread } = useLiveChat(open);

  useEffect(() => {
    const onOpenChat = (e: Event) => {
      const detail = (e as CustomEvent<{ channelId?: string }>).detail;
      if (detail?.channelId) {
        setPreferredChannelId(detail.channelId);
      }
      setOpen(true);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('sal7lyy:open-chat', onOpenChat);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('sal7lyy:open-chat', onOpenChat);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

  return (
    <div className="fixed bottom-4 end-4 z-40">
      <AnimatePresence mode="wait">
        {open ? (
          user ? (
            <motion.div
              key="chat-panel"
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              style={{ transformOrigin: 'bottom center' }}
              className="w-[calc(100vw-2rem)] sm:w-[390px] h-[min(78dvh,540px)] shadow-2xl rounded-2xl"
            >
              <LiveChatPanel compact preferredChannelId={preferredChannelId} onClose={() => setOpen(false)} />
            </motion.div>
          ) : (
            <motion.div
              key="chat-auth-prompt"
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              className="w-[calc(100vw-2rem)] sm:w-80 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display font-bold text-sm">
                  <Headset className="w-4 h-4 text-[#eab308]" />
                  <span>{lang === 'ar' ? 'غرفة العمليات — صلحلي' : 'Sal7lyy Live Dispatch'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {lang === 'ar'
                  ? 'قم بتسجيل الدخول للتحدث مباشرة مع فريق العمليات أو الفني المعيّن لطلبك.'
                  : 'Sign in to chat live with Operations Dispatch and your assigned technician.'}
              </p>
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="flex-1 text-center py-2.5 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black text-xs font-bold"
                >
                  {lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
                </Link>
                <a
                  href="tel:01505820795"
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-bold font-mono-tabular"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>01505820795</span>
                </a>
              </div>
            </motion.div>
          )
        ) : (
          <motion.div
            key="chat-launcher"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
          >
            <Tooltip
              content={lang === 'ar' ? 'تحدث مباشرة مع العمليات أو الفني' : 'Live chat with Dispatch & Tech'}
              placement="top"
            >
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setOpen(true)}
                aria-label={lang === 'ar' ? 'فتح المحادثة الفورية' : 'Open live chat'}
                className="h-11 px-4 rounded-full bg-neutral-950 dark:bg-[#fedd16] text-white dark:text-black shadow-lg inline-flex items-center gap-2 text-xs font-bold border border-white/10 dark:border-black/10"
              >
                <MessageCircle className="w-4 h-4 text-[#fedd16] dark:text-black shrink-0" />
                <span className="whitespace-nowrap">{lang === 'ar' ? 'تواصل فوري' : 'Live Chat'}</span>
                <AnimatePresence>
                  {totalUnread > 0 && (
                    <motion.span
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.4, opacity: 0 }}
                      transition={SPRING_SNAPPY}
                      className="px-1.5 py-0.5 rounded-full bg-[#fedd16] dark:bg-black text-black dark:text-[#fedd16] font-mono-tabular text-[10px] font-bold"
                    >
                      {totalUnread}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </Tooltip>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
