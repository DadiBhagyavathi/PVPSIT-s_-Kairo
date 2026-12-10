import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bot, Maximize2, RotateCcw, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/common';
import { READER_INTEREST_TOPICS } from './bookBotEngine';
import { BookBotChatPanel } from './components/BookBotChatPanel';
import { useBookBot } from './useBookBot';

export const FloatingBookBot: React.FC = () => {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const {
    savedBookIds,
    loading,
    responding,
    geminiReady,
    geminiModel,
    geminiApiKey,
    setGeminiApiKey,
    messages,
    selectedInterests,
    toggleInterest,
    sendMessage,
    saveToReadingList,
    resetChat,
  } = useBookBot();

  // Hide floating drawer on the dedicated full-page bot view to avoid duplicate widgets
  if (location.pathname === '/book-bot') {
    return null;
  }

  return (
    <div className="kairo-bot-floating-root">
      {open && (
        <section
          aria-label="Kairo AI Book Bot chat"
          className="kairo-bot-drawer"
        >
          <div
            style={{
              padding: '12px 14px',
              background: 'var(--navy-deep)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '8px',
                  background: 'var(--primary)',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <Bot size={17} />
              </div>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 700, lineHeight: 1.2 }}>
                  Kairo AI Book Bot
                </div>
                <div style={{ fontSize: '11px', color: '#cbd5e1' }}>
                  Interest-based catalog advisor
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Button
                variant="ghost"
                size="sm"
                style={{ color: '#e2e8f0', padding: '5px 7px' }}
                onClick={() => {
                  setOpen(false);
                  navigate('/book-bot');
                }}
                title="Open full AI Book Bot page"
                aria-label="Open full AI Book Bot page"
              >
                <Maximize2 size={14} />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                style={{ color: '#e2e8f0', padding: '5px 7px' }}
                onClick={resetChat}
                title="Reset conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw size={14} />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                style={{ color: '#e2e8f0', padding: '5px 7px' }}
                onClick={() => setOpen(false)}
                title="Close AI Book Bot"
                aria-label="Close AI Book Bot"
              >
                <X size={16} />
              </Button>
            </div>
          </div>

          <div
            style={{
              padding: '8px 12px',
              borderBottom: '1px solid var(--border)',
              background: 'var(--surface-muted)',
              display: 'flex',
              gap: '6px',
              overflowX: 'auto',
              flexShrink: 0,
            }}
          >
            {READER_INTEREST_TOPICS.slice(0, 5).map((topic) => {
              const active = selectedInterests.includes(topic.id);
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => toggleInterest(topic.id)}
                  aria-pressed={active}
                  style={{
                    border: active ? '1px solid var(--primary)' : '1px solid var(--border-strong)',
                    background: active ? 'var(--primary)' : 'var(--surface)',
                    color: active ? '#ffffff' : 'var(--text-muted)',
                    borderRadius: '999px',
                    padding: '3px 10px',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                  }}
                >
                  {topic.label}
                </button>
              );
            })}
          </div>

          <div style={{ flex: 1, minHeight: 0, padding: '0 12px 12px' }}>
            <BookBotChatPanel
              messages={messages}
              savedBookIds={savedBookIds}
              loading={loading}
              responding={responding}
              geminiReady={geminiReady}
              geminiModel={geminiModel}
              geminiApiKey={geminiApiKey}
              onSetGeminiApiKey={setGeminiApiKey}
              compact
              onSendMessage={sendMessage}
              onSaveBook={saveToReadingList}
              onNavigate={() => setOpen(false)}
            />
          </div>
        </section>
      )}

      <button
        type="button"
        className="kairo-bot-fab"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Close AI Book Bot' : 'Open AI Book Bot'}
        aria-expanded={open}
      >
        {open ? <X size={18} /> : <Sparkles size={18} />}
        <span>{open ? 'Close Bot' : 'AI Book Bot'}</span>
      </button>
    </div>
  );
};
