// Atelier : un seul objectif, le score est le temps pour l'atteindre. Accueil → partie → fin.
import { startRun, GOAL, clock, STRAT } from './atelier.js';
import { soundOn, setSound, unlock } from './sfx.js';

const KEY = STRAT ? 'village-pere-noel/strategie-chrono/v1' : 'village-pere-noel/atelier-chrono/v1';
const $ = (id) => document.getElementById(id);
const fmt = (v) => Math.floor(v).toLocaleString('fr-FR');
function load() { try { const m = JSON.parse(localStorage.getItem(KEY)); if (m && Array.isArray(m.times)) return m; } catch (e) { /* rien */ } return { times: [], runs: 0, last: null }; }
const meta = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(meta));
const best = () => (meta.times.length ? meta.times[0] : 0);
const show = (id) => document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));

function home() {
  $('hGoal').textContent = fmt(GOAL);
  $('snd').textContent = soundOn() ? '🔊' : '🔇';
  $('hRec').innerHTML = best() ? `🏆 Ton record : <b>${clock(best())}</b>` : '🏆 Pas encore de record : prends ton temps pour la première partie !';
  $('hLast').textContent = meta.last ? `Dernière partie : ${meta.last.win ? clock(meta.last.time) : 'abandonnée'} · ${meta.runs} partie${meta.runs > 1 ? 's' : ''}` : '';
  show('scr-home');
}
function play() { unlock(); show('scr-game'); startRun(onEnd, best()); }
function onEnd(res) {
  if (res.aborted || !res.win) { meta.last = { win: false }; meta.runs++; save(); home(); return; }
  const prev = best(), record = !prev || res.time < prev;
  meta.times = [...meta.times, res.time].sort((a, b) => a - b).slice(0, 5);
  if (STRAT) { meta.combo = meta.combo || {}; meta.combo[res.time] = (res.badges || []).map((b) => b.e).join(''); }
  meta.runs++; meta.last = { win: true, time: res.time }; save();
  $('endTitle').textContent = record ? '🎉 Nouveau record !' : '🎁 Objectif atteint !';
  $('endScore').textContent = clock(res.time);
  $('endRecord').className = 'e-rec' + (record ? ' new' : '');
  $('endRecord').innerHTML = record ? (prev ? `🏆 Tu bats ton record de <b>${Math.round(prev - res.time)} s</b> (avant : ${clock(prev)})` : '🏆 Premier record ! Maintenant, essaie d\'aller plus vite.') : `Record : ⏱ ${clock(prev)} · encore <b>${Math.ceil(res.time - prev)} s</b> à gagner`;
  $('endStats').innerHTML = [['🎁', fmt(res.gifts), 'cadeaux livrés'], ['🔥', fmt(res.peak), '🎁/s au max'], ['🏭', res.buildings, 'bâtiments'], ['⬆', res.ups, 'améliorations']]
    .map(([e, v, l]) => `<div class="st"><span>${e}</span><b>${v}</b><small>${l}</small></div>`).join('')
    + (res.badges && res.badges.length ? `<div class="st syn"><span>🏅</span><b>${res.badges.map((b) => b.e + ' ' + b.n).join(' · ')}</b><small>écussons</small></div>` : '')
    + (res.syn && res.syn.length ? `<div class="st syn"><span>✨</span><b>${res.syn.join(' · ')}</b><small>synergies</small></div>` : '');
  const me = meta.times.indexOf(res.time);
  $('endTop').innerHTML = meta.times.map((t, i) => `<div class="cr ${i === me ? 'me' : ''}"><span>${['🥇', '🥈', '🥉', '4.', '5.'][i]} ${i === me ? 'cette partie' : ''}</span><b>${STRAT && meta.combo && meta.combo[t] ? meta.combo[t] + ' ' : ''}${clock(t)}</b></div>`).join('');
  $('scr-end').querySelector('.e-scroll').scrollTop = 0;
  show('scr-end');
}
$('play').onclick = play;
$('endAgain').onclick = play;
$('endHome').onclick = home;
$('snd').onclick = () => { setSound(!soundOn()); unlock(); home(); };
$('reset').onclick = () => { if (confirm('Effacer tes temps ?')) { localStorage.removeItem(KEY); location.reload(); } };
home();
