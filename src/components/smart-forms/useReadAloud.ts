import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Reads text aloud with the browser's built-in speech synthesis, so caregivers
 * who struggle to read can listen to each question. Nothing is sent to Vela's
 * servers. Unsupported browsers get `supported: false` and no controls.
 */
export function useReadAloud(lang: string) {
  const supported =
    typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  const [speaking, setSpeaking] = useState(false);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (!supported) return;
    const pick = () => {
      const voices = window.speechSynthesis.getVoices();
      const base = lang.toLowerCase().split('-')[0];
      voiceRef.current =
        voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ??
        voices.find((v) => v.lang.toLowerCase().startsWith(base)) ??
        null;
    };
    pick();
    window.speechSynthesis.addEventListener?.('voiceschanged', pick);
    const synth = window.speechSynthesis;
    return () => {
      synth?.removeEventListener?.('voiceschanged', pick);
      synth?.cancel();
    };
  }, [supported, lang]);

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (text: string) => {
      if (!supported || !text.trim()) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = voiceRef.current?.lang ?? lang;
      if (voiceRef.current) u.voice = voiceRef.current;
      u.rate = 0.92;
      u.onstart = () => setSpeaking(true);
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(u);
    },
    [supported, lang],
  );

  return { supported, speaking, speak, stop };
}
