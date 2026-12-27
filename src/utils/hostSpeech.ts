import type { Host } from '../types/studio';

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices();
}

export function stopHostSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech cancel errors
  }
}

export function speakAsHost(
  text: string,
  host: Pick<Host, 'voice_name' | 'voice_pitch' | 'voice_rate' | 'voice_lang'>,
  onEnd?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return false;
  }

  const trimmed = text.trim();
  if (!trimmed) {
    onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(trimmed);
    const voices = window.speechSynthesis.getVoices();

    if (host.voice_name) {
      const exact = voices.find((v) => v.name === host.voice_name);
      if (exact) utterance.voice = exact;
    } else {
      const langPrefix = (host.voice_lang || 'en-US').toLowerCase().slice(0, 2);
      const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
      if (matching.length > 0) {
        // Pick deterministic voice variation per pitch so hosts sound distinct even without explicit voice choice
        const idx = Math.abs(Math.round(host.voice_pitch * 10)) % matching.length;
        utterance.voice = matching[idx];
      }
    }

    utterance.lang = host.voice_lang || 'en-US';
    utterance.pitch = Math.max(0.5, Math.min(2, host.voice_pitch || 1));
    utterance.rate = Math.max(0.5, Math.min(2, host.voice_rate || 1));
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}
