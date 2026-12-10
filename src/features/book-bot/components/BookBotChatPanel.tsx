import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookmarkCheck,
  BookmarkPlus,
  Bot,
  Compass,
  KeyRound,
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
import { useVoiceCommands, VoiceOutputLang, VoiceRecognitionLang } from '@/features/voice';
import { Book } from '@/types';
import { BotChatMessage } from '../useBookBot';

interface BookBotChatPanelProps {
  messages: BotChatMessage[];
  savedBookIds: Set<string>;
  loading?: boolean;
  responding?: boolean;
  compact?: boolean;
  geminiReady?: boolean;
  geminiModel?: string;
  geminiApiKey?: string;
  onSetGeminiApiKey?: (key: string) => void;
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
  responding = false,
  compact = false,
  geminiReady = false,
  geminiModel = 'gemini-2.5-flash',
  geminiApiKey = '',
  onSetGeminiApiKey,
  onSendMessage,
  onSaveBook,
  onResetChat,
  onNavigate,
}) => {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [draft, setDraft] = useState('');
  const [speakReplies, setSpeakReplies] = useState(true);
  const [loudVoice, setLoudVoice] = useState(true);
  const [showGeminiConfig, setShowGeminiConfig] = useState(false);
  const [geminiKeyDraft, setGeminiKeyDraft] = useState(geminiApiKey);
  const [voiceInputLang, setVoiceInputLang] = useState<VoiceRecognitionLang>('en-IN');
  const [voiceOutputLang, setVoiceOutputLang] = useState<VoiceOutputLang>('bilingual');
  const endRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenIdRef = useRef<string>('bot-welcome');

  useEffect(() => {
    setGeminiKeyDraft(geminiApiKey);
  }, [geminiApiKey]);

  const {
    supported: voiceSupported,
    ttsSupported,
    hasTeluguVoice,
    listening,
    speaking,
    interimTranscript,
    error: voiceError,
    toggleListening,
    speak,
    stopSpeaking,
  } = useVoiceCommands({
    language: voiceInputLang,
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
    if (voiceError) {
      notify(voiceError, 'warning');
    }
  }, [voiceError, notify]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!speakReplies || messages.length === 0) return;
    const latest = messages[messages.length - 1];
    if (latest.sender === 'bot' && latest.id !== lastSpokenIdRef.current) {
      lastSpokenIdRef.current = latest.id;
      speak(
        latest.spokenEn || latest.text,
        voiceOutputLang,
        latest.spokenTe || latest.teluguText,
        latest.spokenTePhonetic,
        { loud: loudVoice }
      );
    }
  }, [messages, speakReplies, voiceOutputLang, loudVoice, speak]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || loading || responding) return;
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
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          flexWrap: 'wrap',
          padding: compact ? '6px 0 8px' : '0 0 10px',
          borderBottom: '1px solid var(--border)',
          marginBottom: '6px',
          fontSize: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>Mic:</span>
          <button
            type="button"
            onClick={() => setVoiceInputLang('en-IN')}
            style={{
              padding: '3px 8px',
              borderRadius: '999px',
              border: '1px solid var(--border-strong)',
              background: voiceInputLang === 'en-IN' ? 'var(--primary)' : 'var(--surface)',
              color: voiceInputLang === 'en-IN' ? '#fff' : 'var(--text-muted)',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: '11.5px',
            }}
          >
            English (en-IN)
          </button>
          <button
            type="button"
            onClick={() => setVoiceInputLang('te-IN')}
            style={{
              padding: '3px 8px',
              borderRadius: '999px',
              border: '1px solid var(--border-strong)',
              background: voiceInputLang === 'te-IN' ? 'var(--primary)' : 'var(--surface)',
              color: voiceInputLang === 'te-IN' ? '#fff' : 'var(--text-muted)',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: '11.5px',
            }}
          >
            తెలుగు (te-IN)
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>Voice Reply:</span>
          <select
            aria-label="Voice output language"
            className="kairo-select"
            style={{ width: 'auto', height: '28px', padding: '2px 8px', fontSize: '11.5px' }}
            value={voiceOutputLang}
            onChange={(e) => setVoiceOutputLang(e.target.value as VoiceOutputLang)}
          >
            <option value="bilingual">English + తెలుగు</option>
            <option value="en-IN">English Only</option>
            <option value="te-IN">తెలుగు (Telugu)</option>
          </select>
          {ttsSupported && (
            <>
              <button
                type="button"
                onClick={() => setLoudVoice((prev) => !prev)}
                style={{
                  padding: '2px 8px',
                  borderRadius: '999px',
                  border: '1px solid var(--border-strong)',
                  background: loudVoice ? 'var(--primary)' : 'var(--surface-muted)',
                  color: loudVoice ? '#fff' : 'var(--text-muted)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
                title="Play voice chime and use clear loud articulation"
              >
                {loudVoice ? 'Loud Voice: ON' : 'Loud Voice: OFF'}
              </button>
              <button
                type="button"
                onClick={() =>
                  speak(
                    'Kairo Gemini AI Book Bot audio is loud and clear.',
                    voiceOutputLang,
                    'కైరో జెమిని బుక్ బాట్ వాయిస్ స్పష్టంగా మరియు గట్టిగా ఉంది.',
                    'Kairo Gemini Book Bot voice gattiga mariyu spashtanga undi.',
                    { loud: loudVoice }
                  )
                }
                style={{
                  padding: '2px 8px',
                  borderRadius: '999px',
                  border: '1px solid var(--border-strong)',
                  background: 'var(--surface-muted)',
                  color: 'var(--text)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
                title="Test speaker audio"
              >
                Test Sound
              </button>
            </>
          )}
          {onSetGeminiApiKey && (
            <button
              type="button"
              onClick={() => setShowGeminiConfig((prev) => !prev)}
              style={{
                padding: '2px 8px',
                borderRadius: '999px',
                border: '1px solid var(--border-strong)',
                background: geminiReady ? '#dcfce7' : 'var(--surface-muted)',
                color: geminiReady ? '#166534' : 'var(--text-muted)',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
              title={geminiReady ? `Gemini connected (${geminiModel})` : 'Connect Google Gemini API key'}
            >
              <KeyRound size={11} />
              {geminiReady ? 'Gemini Live' : 'Connect Gemini'}
            </button>
          )}
          {speaking && (
            <Button size="sm" variant="ghost" onClick={stopSpeaking}>
              Stop Audio
            </Button>
          )}
        </div>
      </div>

      {showGeminiConfig && onSetGeminiApiKey && (
        <div
          style={{
            padding: '8px 10px',
            borderRadius: '8px',
            background: 'var(--surface-muted)',
            border: '1px solid var(--border-strong)',
            marginBottom: '6px',
            display: 'flex',
            gap: '6px',
            alignItems: 'center',
            flexWrap: 'wrap',
            fontSize: '12px',
          }}
        >
          <input
            aria-label="Google Gemini API key"
            type="password"
            className="kairo-input"
            style={{ flex: '1 1 180px', height: '30px', fontSize: '12px' }}
            placeholder="Paste Gemini API key (or set GEMINI_API_KEY in .env)"
            value={geminiKeyDraft}
            onChange={(e) => setGeminiKeyDraft(e.target.value)}
          />
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onSetGeminiApiKey(geminiKeyDraft);
              setShowGeminiConfig(false);
              notify(
                geminiKeyDraft.trim() ? 'Gemini API key saved for AI Book Bot.' : 'Cleared browser Gemini API key.',
                'success'
              );
            }}
          >
            Save Key
          </Button>
        </div>
      )}

      {listening && (
        <div
          style={{
            padding: '7px 10px',
            borderRadius: '8px',
            background: 'var(--primary-soft)',
            color: 'var(--primary)',
            fontSize: '12.5px',
            fontWeight: 600,
            marginBottom: '6px',
          }}
        >
          {voiceInputLang === 'te-IN' ? 'తెలుగులో వింటున్నాను… ' : 'Listening clearly… '}
          {interimTranscript ? `"${interimTranscript}"` : 'Speak your question now.'}
        </div>
      )}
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
                    display: 'grid',
                    gap: '6px',
                  }}
                >
                  <div>
                    {msg.provider === 'gemini' && (
                      <div style={{ marginBottom: '4px' }}>
                        <Badge tone="primary">
                          <Sparkles size={10} /> Gemini AI{msg.model ? ` · ${msg.model}` : ''}
                        </Badge>
                      </div>
                    )}
                    {renderFormattedText(msg.text)}
                  </div>
                  {!isUser && msg.teluguText && (voiceOutputLang === 'te-IN' || voiceOutputLang === 'bilingual') && (
                    <div
                      style={{
                        paddingTop: '6px',
                        borderTop: '1px dashed var(--border-strong)',
                        fontSize: '13px',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <strong>తెలుగు:</strong> {renderFormattedText(msg.teluguText)}
                    </div>
                  )}
                  {!isUser && ttsSupported && (
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', paddingTop: '2px' }}>
                      <button
                        type="button"
                        onClick={() => speak(msg.spokenEn || msg.text, 'en-IN', undefined, undefined, { loud: loudVoice })}
                        style={{
                          border: '1px solid var(--border-strong)',
                          background: 'var(--surface)',
                          color: 'var(--text-muted)',
                          borderRadius: '999px',
                          padding: '2px 8px',
                          fontSize: '11px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <Volume2 size={11} /> Speak Loudly (EN)
                      </button>
                      {msg.teluguText && (
                        <button
                          type="button"
                          onClick={() =>
                            speak(
                              msg.spokenEn || msg.text,
                              'te-IN',
                              msg.spokenTe || msg.teluguText,
                              msg.spokenTePhonetic,
                              { loud: loudVoice }
                            )
                          }
                          title={
                            hasTeluguVoice
                              ? 'Speak response in Telugu (te-IN)'
                              : 'No Telugu OS voice pack installed — using phonetic Telugu speech'
                          }
                          style={{
                            border: '1px solid var(--border-strong)',
                            background: 'var(--surface)',
                            color: 'var(--primary)',
                            borderRadius: '999px',
                            padding: '2px 8px',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <Volume2 size={11} /> తెలుగులో వినండి
                        </button>
                      )}
                    </div>
                  )}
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
        {responding && (
          <div style={{ fontSize: '12.5px', color: 'var(--primary)', fontWeight: 600, paddingLeft: '36px' }}>
            Gemini AI is thinking…
          </div>
        )}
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
          value={listening && interimTranscript ? interimTranscript : draft}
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
            toggleListening(voiceInputLang);
          }}
          aria-label={listening ? 'Stop voice input' : 'Ask by voice'}
          title={`Ask by voice (${voiceInputLang})`}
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
        <Button type="submit" disabled={loading || responding || !draft.trim()} aria-label="Send interest message">
          <Send size={15} />
          {!compact && <span>Ask Bot</span>}
        </Button>
      </form>
    </div>
  );
};
