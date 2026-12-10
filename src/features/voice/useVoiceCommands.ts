import { useCallback, useEffect, useRef, useState } from 'react';
import { parseVoiceCommand, VoiceAction } from './voiceCommandParser';

export type VoiceRecognitionLang = 'en-IN' | 'te-IN';
export type VoiceOutputLang = 'en-IN' | 'te-IN' | 'bilingual';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[#_~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitSpeechChunks(text: string, maxLen = 170): string[] {
  const cleaned = stripMarkdownForSpeech(text);
  if (!cleaned) return [];
  const rawSentences = cleaned
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const sentence of rawSentences) {
    if (sentence.length <= maxLen) {
      chunks.push(sentence);
      continue;
    }
    const words = sentence.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length > maxLen && current) {
        chunks.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) chunks.push(current);
  }
  return chunks;
}

function playAttentionChime(loud: boolean): void {
  if (!loud || typeof window === 'undefined') return;
  try {
    const win = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const AudioCtx = win.AudioContext ?? win.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
    osc.onended = () => {
      ctx.close().catch(() => undefined);
    };
  } catch {
    // Ignore AudioContext restriction errors
  }
}

function pickVoice(voices: SpeechSynthesisVoice[], targetLang: 'en-IN' | 'te-IN'): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  if (targetLang === 'te-IN') {
    return (
      voices.find((v) => v.lang.toLowerCase() === 'te-in' && /natural|google/i.test(v.name)) ??
      voices.find((v) => v.lang.toLowerCase() === 'te-in') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('te')) ??
      voices.find((v) => /telugu/i.test(v.name)) ??
      null
    );
  }
  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-in' && /natural|google|neerja|prabhat|ravi|heera/i.test(v.name)) ??
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en-') && /google|natural/i.test(v.name)) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en-')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
    voices.find((v) => v.default) ??
    voices[0] ??
    null
  );
}

interface UseVoiceCommandsOptions {
  language?: VoiceRecognitionLang;
  onCommand: (transcript: string, action: VoiceAction) => void;
}

export function useVoiceCommands({ language = 'en-IN', onCommand }: UseVoiceCommandsOptions) {
  const onCommandRef = useRef(onCommand);
  onCommandRef.current = onCommand;

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const activeUtterancesRef = useRef<SpeechSynthesisUtterance[]>([]);
  const speakTimerRef = useRef<number | null>(null);
  const speechSessionRef = useRef(0);
  const latestInterimRef = useRef('');
  const committedRef = useRef(false);

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastTranscript, setLastTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    return window.speechSynthesis.getVoices?.() ?? [];
  });

  const supported = getSpeechRecognitionCtor() !== null;
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const hasTeluguVoice = voices.some(
    (v) => v.lang.toLowerCase().startsWith('te') || /telugu/i.test(v.name)
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const refreshVoices = () => {
      setVoices(synth.getVoices?.() ?? []);
    };
    refreshVoices();
    if ('onvoiceschanged' in synth) {
      synth.addEventListener?.('voiceschanged', refreshVoices);
      return () => synth.removeEventListener?.('voiceschanged', refreshVoices);
    }
    return undefined;
  }, []);

  const stopSpeaking = useCallback(() => {
    speechSessionRef.current += 1;
    if (speakTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    activeUtterancesRef.current = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (
      englishText: string,
      mode: VoiceOutputLang = 'en-IN',
      teluguText?: string,
      phoneticTeluguText?: string,
      options?: { loud?: boolean }
    ) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const synth = window.speechSynthesis;
      const availableVoices = synth.getVoices?.() ?? voices;
      const teluguVoice = pickVoice(availableVoices, 'te-IN');
      const englishVoice = pickVoice(availableVoices, 'en-IN');
      const loud = options?.loud ?? true;

      const enChunks = splitSpeechChunks(englishText);
      const teChunks = splitSpeechChunks(teluguText || '');
      const tePhoneticChunks = splitSpeechChunks(phoneticTeluguText || '');

      const queue: Array<{ text: string; lang: 'en-IN' | 'te-IN'; voice: SpeechSynthesisVoice | null }> = [];
      const pushChunks = (chunks: string[], lang: 'en-IN' | 'te-IN', voice: SpeechSynthesisVoice | null) => {
        for (const text of chunks) {
          queue.push({ text, lang, voice });
        }
      };

      if (mode === 'te-IN') {
        if (teluguVoice && teChunks.length > 0) {
          pushChunks(teChunks, 'te-IN', teluguVoice);
        } else if (tePhoneticChunks.length > 0) {
          pushChunks(tePhoneticChunks, 'en-IN', englishVoice);
        } else if (enChunks.length > 0) {
          pushChunks(enChunks, 'en-IN', englishVoice);
        }
      } else if (mode === 'bilingual') {
        if (enChunks.length > 0) {
          pushChunks(enChunks, 'en-IN', englishVoice);
        }
        if (teluguVoice && teChunks.length > 0) {
          pushChunks(teChunks, 'te-IN', teluguVoice);
        } else if (tePhoneticChunks.length > 0) {
          pushChunks(tePhoneticChunks, 'en-IN', englishVoice);
        }
      } else if (enChunks.length > 0) {
        pushChunks(enChunks, 'en-IN', englishVoice);
      }

      if (queue.length === 0) return;

      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
        speakTimerRef.current = null;
      }

      const sessionId = speechSessionRef.current + 1;
      speechSessionRef.current = sessionId;

      const speakChunkAt = (idx: number) => {
        if (speechSessionRef.current !== sessionId) return;
        if (idx >= queue.length) {
          activeUtterancesRef.current = [];
          setSpeaking(false);
          return;
        }

        const item = queue[idx];
        const utterance = new SpeechSynthesisUtterance(item.text);
        utterance.lang = item.lang;
        utterance.volume = 1;
        utterance.rate = loud
          ? item.lang === 'te-IN'
            ? 0.94
            : 0.98
          : item.lang === 'te-IN'
            ? 0.95
            : 1.0;
        utterance.pitch = loud ? 1.05 : 1.0;
        if (item.voice) {
          utterance.voice = item.voice;
        }

        utterance.onend = () => {
          if (speechSessionRef.current !== sessionId) return;
          speakChunkAt(idx + 1);
        };
        utterance.onerror = () => {
          if (speechSessionRef.current !== sessionId) return;
          activeUtterancesRef.current = [];
          setSpeaking(false);
        };

        // Retain strong reference so Chrome GC never cuts off speech
        activeUtterancesRef.current = [utterance];
        synth.resume?.();
        synth.speak(utterance);
      };

      const startQueue = () => {
        if (speechSessionRef.current !== sessionId) return;
        playAttentionChime(loud);
        setSpeaking(true);
        synth.resume?.();
        speakChunkAt(0);
      };

      // Chrome silently drops speak() if called synchronously right after cancel()
      if (synth.speaking || synth.pending) {
        synth.cancel();
        speakTimerRef.current = window.setTimeout(() => {
          speakTimerRef.current = null;
          startQueue();
        }, 70);
      } else {
        startQueue();
      }
    },
    [voices]
  );

  const commitTranscript = useCallback((rawText: string) => {
    const transcript = rawText.trim();
    if (!transcript || committedRef.current) return;
    committedRef.current = true;
    setLastTranscript(transcript);
    setInterimTranscript('');
    latestInterimRef.current = '';
    const action = parseVoiceCommand(transcript);
    onCommandRef.current(transcript, action);
  }, []);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    if (!committedRef.current && latestInterimRef.current.trim()) {
      commitTranscript(latestInterimRef.current);
    }
    setListening(false);
  }, [commitTranscript]);

  const startListening = useCallback(
    (overrideLang?: VoiceRecognitionLang) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setError('Voice recognition is not supported in this browser. Try Chrome or Edge.');
        return;
      }

      stopSpeaking();
      setError(null);
      setInterimTranscript('');
      latestInterimRef.current = '';
      committedRef.current = false;

      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }

      const recognition = new Ctor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;
      recognition.lang = overrideLang ?? language;

      let finalText = '';

      recognition.onstart = () => {
        setListening(true);
      };

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          let bestChunk = res[0]?.transcript ?? '';
          let bestConf = res[0]?.confidence ?? 0;
          for (let a = 1; a < res.length; a += 1) {
            const alt = res[a];
            if ((alt?.confidence ?? 0) > bestConf && alt?.transcript) {
              bestConf = alt.confidence ?? 0;
              bestChunk = alt.transcript;
            }
          }
          if (res.isFinal) {
            finalText += ` ${bestChunk}`;
          } else {
            interim += ` ${bestChunk}`;
          }
        }

        const cleanInterim = interim.trim();
        latestInterimRef.current = cleanInterim;
        setInterimTranscript(cleanInterim);

        if (finalText.trim()) {
          commitTranscript(finalText);
          finalText = '';
        }
      };

      recognition.onerror = (event) => {
        setListening(false);
        setInterimTranscript('');
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setError('Microphone permission denied. Please allow mic access in your browser.');
        } else if (event.error === 'no-speech') {
          setError('No speech detected. Speak clearly closer to your mic and try again.');
        } else if (event.error === 'language-not-supported') {
          setError(`Selected speech language (${recognition.lang}) is not supported by this browser.`);
        } else if (event.error !== 'aborted') {
          setError(`Voice recognition error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        if (!committedRef.current && latestInterimRef.current.trim()) {
          commitTranscript(latestInterimRef.current);
        }
        setListening(false);
        setInterimTranscript('');
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        setListening(false);
        setError('Could not start microphone listening.');
      }
    },
    [commitTranscript, language, stopSpeaking]
  );

  const toggleListening = useCallback(
    (overrideLang?: VoiceRecognitionLang) => {
      if (listening) {
        stopListening();
      } else {
        startListening(overrideLang);
      }
    },
    [listening, startListening, stopListening]
  );

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      if (speakTimerRef.current !== null) {
        window.clearTimeout(speakTimerRef.current);
      }
      activeUtterancesRef.current = [];
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return {
    supported,
    ttsSupported,
    hasTeluguVoice,
    listening,
    speaking,
    interimTranscript,
    lastTranscript,
    error,
    startListening,
    stopListening,
    toggleListening,
    speak,
    stopSpeaking,
  };
}
