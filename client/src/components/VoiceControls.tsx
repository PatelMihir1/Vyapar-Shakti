import React from 'react';
import { Mic, MicOff, Volume2, Square, Pause, Play } from 'lucide-react';
import { useVoice } from '../context/VoiceContext';
import { useApp } from '../context/AppContext';
import { lt, UI_TEXT } from '../i18n/translations';

export const MicButton: React.FC<{
  onResult: (transcript: string) => void;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ onResult, label, size = 'md', className = '' }) => {
  const { isListening, startListening, stopListening } = useVoice();
  const { language } = useApp();

  const sizeClass =
    size === 'sm'
      ? 'px-3 py-2 text-xs rounded-xl'
      : size === 'lg'
      ? 'px-6 py-3.5 text-base rounded-2xl'
      : 'px-4 py-2.5 text-sm rounded-2xl';

  return (
    <button
      type="button"
      onClick={() => (isListening ? stopListening() : startListening(onResult))}
      className={`inline-flex items-center justify-center gap-2 font-bold transition-all ${sizeClass} ${
        isListening
          ? 'bg-red-600 text-white animate-pulse-soft shadow-md'
          : 'bg-saffron text-charcoal hover:bg-saffron-dark hover:text-white shadow-sm'
      } ${className}`}
      aria-label={isListening ? lt(UI_TEXT.common.stopListening, language) : lt(UI_TEXT.common.speak, language)}
      title={isListening ? lt(UI_TEXT.common.listening, language) : lt(UI_TEXT.common.speak, language)}
    >
      {isListening ? <MicOff className="h-4 w-4 shrink-0" /> : <Mic className="h-4 w-4 shrink-0" />}
      {label !== '' && (
        <span>{isListening ? lt(UI_TEXT.common.listening, language) : label || lt(UI_TEXT.common.speak, language)}</span>
      )}
    </button>
  );
};

export const SpeakButton: React.FC<{
  text: string;
  label?: string;
  compact?: boolean;
  className?: string;
  langOverride?: 'en' | 'hi' | 'gu';
}> = ({ text, label, compact = false, className = '', langOverride }) => {
  const { isSpeaking, isPaused, speak, pauseSpeaking, resumeSpeaking, stopSpeaking, lastSpokenText } = useVoice();
  const { language } = useApp();
  const trimmed = String(text || '').trim();
  const isThisActive = Boolean(trimmed) && isSpeaking && lastSpokenText === trimmed;

  if (!trimmed) return null;

  if (isThisActive) {
    return (
      <div className={`inline-flex items-center gap-1 ${className}`}>
        <button
          type="button"
          onClick={() => (isPaused ? resumeSpeaking() : pauseSpeaking())}
          className={`inline-flex items-center gap-1 rounded-xl border border-forest/30 bg-forest-tint font-bold text-forest hover:bg-forest hover:text-cream transition-colors ${
            compact ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm'
          }`}
          aria-label={isPaused ? lt(UI_TEXT.common.resume, language) : lt(UI_TEXT.common.pause, language)}
        >
          {isPaused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5 fill-current" />}
          <span>{isPaused ? lt(UI_TEXT.common.resume, language) : lt(UI_TEXT.common.pause, language)}</span>
        </button>
        <button
          type="button"
          onClick={stopSpeaking}
          className={`inline-flex items-center gap-1 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-700 transition-colors ${
            compact ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm'
          }`}
          aria-label={lt(UI_TEXT.common.stopListening, language)}
        >
          <Square className="h-3.5 w-3.5 fill-current" />
          <span>{lt(UI_TEXT.common.stopListening, language)}</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => speak(trimmed, langOverride)}
      className={`inline-flex items-center gap-1.5 rounded-xl border border-forest/25 bg-forest-tint/80 font-semibold text-forest transition-colors hover:bg-forest hover:text-cream ${
        compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm'
      } ${className}`}
      aria-label={lt(UI_TEXT.common.listen, language)}
    >
      <Volume2 className="h-4 w-4" />
      <span>{label || lt(UI_TEXT.common.listen, language)}</span>
    </button>
  );
};
