let speaking = false;

export function canSpeak(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

export function isSpeaking(): boolean {
  return speaking;
}

export function stopSpeaking(): void {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel();
  speaking = false;
}

export function toggleSpeech(text: string, onStateChange: (active: boolean) => void): void {
  if (!canSpeak()) return;
  if (speaking) {
    stopSpeaking();
    onStateChange(false);
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = 0.92;
  const finish = () => {
    speaking = false;
    onStateChange(false);
  };
  utterance.onend = finish;
  utterance.onerror = finish;
  speaking = true;
  window.speechSynthesis.speak(utterance);
  onStateChange(true);
}
