import { describe, expect, it } from 'vitest';
import { splitSpeechChunks } from './useVoiceCommands';
import { parseVoiceCommand } from './voiceCommandParser';

describe('parseVoiceCommand', () => {
  it('parses navigation voice commands', () => {
    expect(parseVoiceCommand('Open library map')).toEqual({
      type: 'navigate',
      path: '/library-twin',
      label: 'Library Twin Map',
    });
    expect(parseVoiceCommand('Go to seat booking')).toEqual({
      type: 'navigate',
      path: '/bookings',
      label: 'Seat Pre-Booking',
    });
    expect(parseVoiceCommand('Show AI Book Bot')).toEqual({
      type: 'navigate',
      path: '/book-bot',
      label: 'AI Book Bot',
    });
  });

  it('parses catalog search, rack locate, theme, and bot reset commands', () => {
    expect(parseVoiceCommand('Search for Operating Systems')).toEqual({
      type: 'search',
      query: 'Operating Systems',
    });
    expect(parseVoiceCommand('Locate rack b1')).toEqual({
      type: 'locate-rack',
      rackId: 'RACK-B1',
    });
    expect(parseVoiceCommand('Switch to dark mode')).toEqual({
      type: 'theme',
      theme: 'dark',
    });
    expect(parseVoiceCommand('Reset chat')).toEqual({
      type: 'reset-bot',
    });
  });

  it('routes natural interest requests to AI Book Bot queries', () => {
    expect(parseVoiceCommand('Suggest books on machine learning and neural networks')).toEqual({
      type: 'bot-query',
      prompt: 'Suggest books on machine learning and neural networks',
    });
    expect(parseVoiceCommand('I am interested in backend distributed systems')).toEqual({
      type: 'bot-query',
      prompt: 'I am interested in backend distributed systems',
    });
  });

  it('splits long bot replies into clean short chunks for continuous TTS playback', () => {
    const longReply =
      '**Deep Learning** is available in **Rack C2** right now. You can also explore **Pattern Recognition and Machine Learning** for Bayesian foundations, neural architectures, and statistical evaluation metrics across graduate coursework.';
    const chunks = splitSpeechChunks(longReply, 90);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks.every((c) => c.length <= 90)).toBe(true);
    expect(chunks.join(' ')).not.toContain('**');
    expect(chunks.join(' ')).toContain('Deep Learning');
  });
});
