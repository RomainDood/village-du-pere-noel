// Pseudo, classement et envoi des scores (mode Stratégies uniquement).
// Aucune erreur réseau ne doit gêner le jeu : les scores non envoyés restent en file d'attente (localStorage).
export const GAME_VERSION = 'strat-v1';
const API = 'api/scores.php';
const PSEUDO_KEY = 'village-pere-noel/strategie-pseudo';
const QUEUE_KEY = 'village-pere-noel/strategie-queue/v1';
const QUEUE_MAX = 20;

const PSEUDO_RE = /^[\p{L}\p{N} _-]{2,16}$/u;
export const cleanPseudo = (s) => String(s || '').trim();
export const validPseudo = (s) => PSEUDO_RE.test(cleanPseudo(s));
export function getPseudo() { try { return cleanPseudo(localStorage.getItem(PSEUDO_KEY)); } catch (e) { return ''; } }
export function setPseudo(s) { try { localStorage.setItem(PSEUDO_KEY, cleanPseudo(s)); } catch (e) { /* rien */ } }

function readQueue() { try { const q = JSON.parse(localStorage.getItem(QUEUE_KEY)); return Array.isArray(q) ? q : []; } catch (e) { return []; } }
function writeQueue(q) { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-QUEUE_MAX))); } catch (e) { /* rien */ } }
const uid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

async function http(url, opt = {}, ms = 8000) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...opt, signal: ctl.signal, cache: 'no-store', credentials: 'same-origin' }); } finally { clearTimeout(t); }
}

// Met un score en file d'attente puis tente de vider la file. Renvoie la réponse du serveur pour ce score (ou null).
export function submitScore({ pseudo, timeMs, goal, badges, stats }) {
  const item = { client_id: uid(), pseudo: cleanPseudo(pseudo), time_ms: timeMs, goal, badges: badges || [], stats: stats || {}, version: GAME_VERSION };
  writeQueue([...readQueue(), item]);
  return flushQueue(item.client_id);
}

let flushing = null;
export function flushQueue(wantId) {
  if (flushing) return flushing.then(() => (wantId ? flushQueue(wantId) : null));
  flushing = (async () => {
    let mine = null;
    for (const item of readQueue()) {
      try {
        const r = await http(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) });
        // 2xx : envoyé ; 4xx (sauf 429/408) : refusé pour de bon, inutile de réessayer
        if (r.ok || (r.status >= 400 && r.status < 500 && r.status !== 429 && r.status !== 408)) {
          writeQueue(readQueue().filter((x) => x.client_id !== item.client_id));
          if (r.ok && item.client_id === wantId) { try { mine = await r.json(); } catch (e) { /* rien */ } }
        } else break; // 429 / 5xx : on réessaiera plus tard
      } catch (e) { break; } // pas de réseau
    }
    return mine;
  })().catch(() => null).finally(() => { flushing = null; });
  return flushing;
}
export const pendingCount = () => readQueue().length;

// Classement : { top: [...], me: {...}|null, total } ou null si le serveur ne répond pas
export async function fetchBoard(pseudo, limit = 20) {
  try {
    const r = await http(`${API}?limit=${limit}` + (pseudo ? '&pseudo=' + encodeURIComponent(pseudo) : ''));
    if (!r.ok) return null;
    const d = await r.json();
    return d && Array.isArray(d.top) ? d : null;
  } catch (e) { return null; }
}

// Affichage sans innerHTML : tout ce qui vient du serveur passe par textContent.
const clk = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const MEDALS = ['🥇', '🥈', '🥉'];
function row(r, me) {
  const d = document.createElement('div'); d.className = 'lb-row' + (me ? ' me' : '');
  const a = document.createElement('span'); a.className = 'lb-rk'; a.textContent = MEDALS[r.rank - 1] || r.rank + '.';
  const b = document.createElement('span'); b.className = 'lb-nm'; b.textContent = r.pseudo;
  const c = document.createElement('b'); c.className = 'lb-t'; c.textContent = clk(r.time_ms);
  d.append(a, b, c); return d;
}
export function renderBoard(el, data, pseudo) {
  el.replaceChildren();
  if (!data) { const p = document.createElement('div'); p.className = 'lb-msg'; p.textContent = '📡 Classement indisponible pour le moment.'; el.append(p); return; }
  if (!data.top.length) { const p = document.createElement('div'); p.className = 'lb-msg'; p.textContent = 'Personne n\'a encore fini : sois le premier !'; el.append(p); return; }
  const key = (s) => String(s || '').toLocaleLowerCase();
  let seen = false;
  for (const r of data.top) { const mine = !!pseudo && key(r.pseudo) === key(pseudo); seen = seen || mine; el.append(row(r, mine)); }
  if (data.me && !seen) {
    const s = document.createElement('div'); s.className = 'lb-gap'; s.textContent = '⋯'; el.append(s);
    el.append(row(data.me, true));
  }
}
export const rankLine = (data) => (data && data.me ? `🌍 Ton rang : ${data.me.rank}${data.me.rank === 1 ? 'er' : 'e'} sur ${data.total}` : '');
