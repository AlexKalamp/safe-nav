/**
 * Safari on iPhone only speaks after the page has spoken during a tap. Call this from the tap
 * that starts navigation, so later directions are allowed to play.
 */
export function unlockSpeech(): void {
  if (typeof speechSynthesis === 'undefined') return;
  const silent = new SpeechSynthesisUtterance(' ');
  silent.volume = 0;
  speechSynthesis.speak(silent);
}
