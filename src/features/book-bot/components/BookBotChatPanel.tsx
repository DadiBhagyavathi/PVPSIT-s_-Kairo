import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookmarkCheck,
  BookmarkPlus,
  Bot,
  Compass,
  MapPin,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Badge, Button, useToast } from '@/components/common';
import { useVoiceCommands } from '@/features/voice';
import { Book } from '@/types';
import { BotChatMessage } from '../useBookBot';

interface BookBotChatPanelProps {
  messages: BotChatMessage[];
  savedBookIds: Set<string>;
  loading?: boolean;
  compact?: boolean;
  onSendMessage: (text: string) => void;
  onSaveBook: (book: Book) => void;
  onResetChat?: () => void;
  onNavigate?: () => void;
}

function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const BookBotChatPanel: React.FC<BookBotChatPanelProps> = ({
  messages,
  savedBookIds,
  loading = false,
  compact = false,
  onSendMessage,
  onSaveBook,
  onResetChat,
  onNavigate,
}) => {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [draft, setDraft] = useState('');
  const [speakReplies, setSpeakReplies] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenIdRef = useRef<string>('bot-welcome');

  const {
    supported: voiceSupported,
    ttsSupported,
    listening,
    interimTranscript,
    toggleListening,
    speak,
    stopSpeaking,
  } = useVoiceCommands({
    onCommand: (transcript, action) => {
      if (action.type === 'reset-bot') {
        onResetChat?.();
        return;
      }
      if (action.type === 'navigate') {
        navigate(action.path);
        onNavigate?.();
        return;
      }
      if (action.type === 'locate-rack') {
        navigate(`/library-twin?rack=${encodeURIComponent(action.rackId)}`);
        onNavigate?.();
        return;
      }
      if (transcript.trim()) {
        onSendMessage(transcript);
      }
    },
  });

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!speakReplies || messages.length === 0) return;
    const latest = messages[messages.length - 1];
    if (latest.sender === 'bot' && latest.id !== lastSpokenIdRef.current) {
      lastSpokenIdRef.current = latest.id;
      speak(latest.text);
    }
  }, [messages, speakReplies, speak]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || loading) return;
    onSendMessage(draft);
    setDraft('');
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: compact ? '380px' : '520px',
      }}
    >
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          padding: compact ? '12px' : '4px 4px 12px',
        }}
      >
        {messages.map((msg, msgIndex) => {
          const isUser = msg.sender === 'user';
          const isLatestBot = !isUser && msgIndex === messages.length - 1;

          return (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: isUser ? 'flex-end' : 'flex-start',
                gap: '8px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  maxWidth: isUser ? '84%' : '100%',
                  flexDirection: isUser ? 'row-reverse' : 'row',
                }}
              >
                {!isUser && (
                  <div
                    aria-hidden="true"
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '8px',
                      background: 'var(--primary-soft)',
                      color: 'var(--primary)',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                      marginTop: '2px',
                    }}
                  >
                    <Bot size={16} />
                  </div>
                )}

                <div
                  style={{
                    padding: '10px 13px',
                    borderRadius: isUser ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                    background: isUser ? 'var(--primary)' : 'var(--surface-muted)',
                    color: isUser ? '#ffffff' : 'var(--text)',
                    border: isUser ? 'none' : '1px solid var(--border)',
                    fontSize: '13.5px',
                    lineHeight: 1.5,
                  }}
                >
                  {renderFormattedText(msg.text)}
                </div>
              </div>

              {msg.recommendations && msg.recommendations.length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: compact
                      ? '1fr'
                      : 'repeat(auto-fit, minmax(250px, 1fr))',
                    gap: '10px',
                    width: '100%',
                    paddingLeft: compact ? '0' : '36px',
                  }}
                >
                  {msg.recommendations.map((rec) => {
                    const isSaved = savedBookIds.has(rec.book.id) || rec.inReadingList;
                    return (
                      <div
                        key={rec.book.id}
                        style={{
                          border: '1px solid var(--border)',
                          borderRadius: '12px',
                          padding: '12px',
                          background: 'var(--surface)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '6px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <Badge tone={rec.availableCopies > 0 ? 'success' : 'warning'}>
                            {rec.availableCopies > 0
                              ? `${rec.availableCopies}/${rec.totalCopies} available`
                              : 'All copies loaned'}
                          </Badge>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              fontSize: '12px',
                              fontWeight: 600,
                              color: 'var(--text-muted)',
                            }}
                          >
                            <Star size={13} fill="#f59e0b" color="#f59e0b" />
                            {rec.book.rating.toFixed(1)} · {rec.book.branch}
                          </span>
                        </div>

                        <div>
                          <div style={{ fontWeight: 700, fontSize: '14px', lineHeight: 1.3 }}>
                            {rec.book.title}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            {rec.book.authors.join(', ')} · {rec.book.year}
                          </div>
                        </div>

                        <div style={{ display: 'grid', gap: '3px' }}>
                          {rec.reasons.map((reason) => (
                            <div
                              key={reason}
                              style={{
                                fontSize: '11.5px',
                                color: 'var(--primary)',
                                fontWeight: 600,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              <Sparkles size={11} style={{ flexShrink: 0 }} />
                              <span>{reason}</span>
                            </div>
                          ))}
                        </div>

                        <div
                          style={{
                            marginTop: 'auto',
                            paddingTop: '4px',
                            display: 'flex',
                            gap: '6px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              navigate(`/library-twin?rack=${rec.book.rackId}&book=${rec.book.id}`);
                              onNavigate?.();
                            }}
                          >
                            <MapPin size={13} /> {rec.book.rackId}
                          </Button>
                          <Button
                            size="sm"
                            variant={isSaved ? 'ghost' : 'primary'}
                            disabled={isSaved}
                            onClick={() => onSaveBook(rec.book)}
                          >
                            {isSaved ? (
                              <>
                                <BookmarkCheck size={13} /> Saved
                              </>
                            ) : (
                              <>
                                <BookmarkPlus size={13} /> Save
                              </>
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              navigate(`/discover?q=${encodeURIComponent(rec.book.title)}`);
                              onNavigate?.();
                            }}
                          >
                            <Compass size={13} /> Details
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {isLatestBot && msg.followUpPrompts && msg.followUpPrompts.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '6px',
                    paddingLeft: compact ? '0' : '36px',
                  }}
                >
                  {msg.followUpPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="kairo-btn kairo-btn-secondary kairo-btn-sm"
                      style={{
                        borderRadius: '999px',
                        fontSize: '12px',
                        fontWeight: 500,
                        whiteSpace: 'normal',
                        textAlign: 'left',
                      }}
                      onClick={() => onSendMessage(prompt)}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        style={{
          display: 'flex',
          gap: '8px',
          paddingTop: '10px',
          borderTop: '1px solid var(--border)',
        }}
      >
        <input
          aria-label="Ask AI Book Bot about your reading interests"
          className="kairo-input"
          placeholder={
            loading
              ? 'Loading library catalog...'
              : listening
                ? interimTranscript || 'Listening to your question...'
                : 'Describe your interests (e.g., ML, backend systems, GATE ECE)...'
          }
          value={draft}
          disabled={loading}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button
          type="button"
          variant={listening ? 'danger' : 'secondary'}
          disabled={loading}
          onClick={() => {
            if (!voiceSupported) {
              notify('Voice recognition requires Chrome or Edge.', 'warning');
              return;
            }
            toggleListening();
          }}
          aria-label={listening ? 'Stop voice input' : 'Ask by voice'}
          title="Ask by voice"
        >
          {listening ? <MicOff size={15} /> : <Mic size={15} />}
        </Button>
        {ttsSupported && (
          <Button
            type="button"
            variant={speakReplies ? 'primary' : 'ghost'}
            onClick={() => {
              const next = !speakReplies;
              setSpeakReplies(next);
              if (!next) stopSpeaking();
            }}
            aria-label={speakReplies ? 'Mute bot voice replies' : 'Speak bot replies'}
            title={speakReplies ? 'Bot voice replies enabled' : 'Read bot replies aloud'}
          >
            {speakReplies ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </Button>
        )}
        <Button type="submit" disabled={loading || !draft.trim()} aria-label="Send interest message">
          <Send size={15} />
          {!compact && <span>Ask Bot</span>}
        </Button>
      </form>
    </div>
  );
};
