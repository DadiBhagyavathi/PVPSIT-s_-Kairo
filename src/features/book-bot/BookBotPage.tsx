import React, { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bot, RotateCcw, Sparkles } from 'lucide-react';
import { Badge, Button, Card } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { READER_INTEREST_TOPICS } from './bookBotEngine';
import { BookBotChatPanel } from './components/BookBotChatPanel';
import { useBookBot } from './useBookBot';

export const BookBotPage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const handledParamRef = useRef<string | null>(null);
  const {
    books,
    loans,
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
    clearInterests,
    sendMessage,
    suggestFromProfileInterests,
    saveToReadingList,
    resetChat,
  } = useBookBot();

  useEffect(() => {
    if (loading) return;
    const resetParam = searchParams.get('reset');
    const qParam = searchParams.get('q');
    if (resetParam === '1') {
      resetChat();
      setSearchParams({}, { replace: true });
      return;
    }
    if (qParam && handledParamRef.current !== qParam) {
      handledParamRef.current = qParam;
      sendMessage(qParam);
      setSearchParams({}, { replace: true });
    }
  }, [loading, searchParams, resetChat, sendMessage, setSearchParams]);

  const userLoanCount = loans.filter((l) => !user || l.userId === user.id).length;

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 className="kairo-page-title">AI Book Advisor Bot</h1>
            <Badge tone="primary">
              <Bot size={12} /> Catalog-Grounded AI
            </Badge>
          </div>
          <p className="kairo-page-subtitle">
            Chat about your learning goals or pick interest topics below — get ranked book suggestions from our {books.filter((b) => !b.archived).length}-title catalog with live shelf availability.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Button variant="secondary" size="sm" onClick={resetChat}>
            <RotateCcw size={14} /> New Chat
          </Button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(280px, 340px) minmax(0, 1fr)',
          gap: '20px',
          alignItems: 'start',
        }}
        className="kairo-bot-layout"
      >
        <Card
          title="Reader Interest Profile"
          subtitle="Select topics you enjoy to personalize bot replies"
          action={
            selectedInterests.length > 0 ? (
              <Button variant="ghost" size="sm" onClick={clearInterests}>
                Clear
              </Button>
            ) : undefined
          }
        >
          {user && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'var(--surface-muted)',
                border: '1px solid var(--border)',
                fontSize: '12.5px',
                marginBottom: '14px',
                display: 'grid',
                gap: '4px',
              }}
            >
              <div style={{ fontWeight: 700, color: 'var(--text)' }}>
                {user.name} · {user.branch}
                {user.semester !== 'Staff' && user.semester !== 'Faculty' ? ` (Sem ${user.semester})` : ''}
              </div>
              <div style={{ color: 'var(--text-muted)' }}>
                {userLoanCount} loan(s) · {savedBookIds.size} saved reading-list item(s)
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gap: '8px', marginBottom: '14px' }}>
            {READER_INTEREST_TOPICS.map((topic) => {
              const active = selectedInterests.includes(topic.id);
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => toggleInterest(topic.id)}
                  aria-pressed={active}
                  style={{
                    textAlign: 'left',
                    padding: '9px 11px',
                    borderRadius: '10px',
                    border: active ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                    background: active ? 'var(--primary-soft)' : 'var(--surface)',
                    color: 'var(--text)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontWeight: 600,
                      fontSize: '13px',
                      color: active ? 'var(--primary)' : 'var(--text)',
                    }}
                  >
                    <span>{topic.label}</span>
                    {active && <Badge tone="primary">Active</Badge>}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {topic.description}
                  </div>
                </button>
              );
            })}
          </div>

          <Button style={{ width: '100%' }} onClick={suggestFromProfileInterests} disabled={loading}>
            <Sparkles size={15} />
            {selectedInterests.length > 0
              ? `Suggest for ${selectedInterests.length} Selected Interest${selectedInterests.length > 1 ? 's' : ''}`
              : 'Suggest for My Profile'}
          </Button>
        </Card>

        <Card
          title="Ask Kairo Book Bot"
          subtitle="Matches topics, synonyms, branch/semester, reading history, voice input, and shelf availability"
          style={{ height: '650px', display: 'flex', flexDirection: 'column' }}
        >
          <div style={{ flex: 1, minHeight: 0 }}>
            <BookBotChatPanel
              messages={messages}
              savedBookIds={savedBookIds}
              loading={loading}
              responding={responding}
              geminiReady={geminiReady}
              geminiModel={geminiModel}
              geminiApiKey={geminiApiKey}
              onSetGeminiApiKey={setGeminiApiKey}
              onSendMessage={sendMessage}
              onSaveBook={saveToReadingList}
              onResetChat={resetChat}
            />
          </div>
        </Card>
      </div>
    </div>
  );
};
