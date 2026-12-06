// Petits sons synthétisés (WebAudio, aucun fichier) et vibrations. Coupables depuis l'écran d'accueil.
const KEY = 'village-pere-noel/sound';
let ctx = null, last = 0, lastVib = 0;
export const soundOn = () => localStorage.getItem(KEY) !== 'off';
export const setSound = (on) => localStorage.setItem(KEY, on ? 'on' : 'off');
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// à appeler sur un geste utilisateur (iOS n'autorise le son qu'après un toucher)
export function unlock() { if (soundOn()) ac(); }
function tone(f, t0, dur, vol, type = 'triangle') {
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, a.currentTime + t0);
  g.gain.setValueAtTime(0, a.currentTime + t0);
  g.gain.linearRampToValueAtTime(vol, a.currentTime + t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t0 + dur);
  o.connect(g).connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + dur + 0.05);
}
// grelot au ramassage : plus aigu si la maison rêvait de ce jouet
export function ding(big) {
  const now = performance.now();
  if (now - lastVib > 150) { lastVib = now; if (navigator.vibrate) navigator.vibrate(big ? 25 : 12); }
  if (!soundOn() || now - last < 70) return;
  last = now;
  const f = big ? 1568 : 1175 + Math.random() * 120;
  tone(f, 0, 0.18, 0.06); tone(f * 1.5, 0.05, 0.15, 0.035);
}
export function chime() { if (!soundOn()) return; [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.09, 0.35, 0.07)); }
export function buy() { if (!soundOn()) return; tone(523, 0, 0.12, 0.06, 'square'); tone(784, 0.07, 0.16, 0.05, 'square'); }
