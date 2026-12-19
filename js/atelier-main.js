// Atelier : un seul objectif, le score est le temps pour l'atteindre. Accueil → partie → fin.
import { startRun, GOAL, clock, STRAT } from './atelier.js';
import { soundOn, setSound, unlock } from './sfx.js';
import { validPseudo, cleanPseudo, getPseudo, setPseudo, submitScore, flushQueue, fetchBoard, renderBoard, rankLine } from './scores.js';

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
  if (STRAT) { checkPseudo(); flushQueue(); }
}
// --- Stratégies : pseudo, classement ---
let runPseudo = '';
function checkPseudo(touched) {
  const inp = $('pseudo'), v = cleanPseudo(inp.value), ok = validPseudo(v);
  $('play').classList.toggle('dis', !ok); $('play').setAttribute('aria-disabled', ok ? 'false' : 'true');
  const bad = touched && v !== '' && !ok;
  inp.classList.toggle('bad', bad); inp.setAttribute('aria-invalid', bad ? 'true' : 'false');
  $('pseudoHint').classList.toggle('err', bad);
  $('pseudoHint').textContent = bad ? (v.length < 2 ? 'Au moins 2 caractères.' : v.length > 16 ? '16 caractères maximum.' : 'Lettres, chiffres, espace, - et _ seulement.') : '2 à 16 caractères : lettres, chiffres, espace, - ou _';
  return ok;
}
async function openTop() {
  show('scr-top'); const el = $('topList'); el.replaceChildren(); el.textContent = '⏳ Chargement…';
  const p = getPseudo(); renderBoard(el, await fetchBoard(p, 20), p);
}
function play() {
  if (STRAT) { if (!checkPseudo(true)) { $('pseudo').focus(); return; } runPseudo = cleanPseudo($('pseudo').value); setPseudo(runPseudo); $('pseudo').blur(); }
  unlock(); show('scr-game'); startRun(onEnd, best());
}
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
  const D = res.detail, ord = ['src', 'proc', 'gift'];
  if ($('endDetail') && D) {
    const bl = D.bld.slice().sort((a, b) => ord.indexOf(a.kind) - ord.indexOf(b.kind) || b.lvl - a.lvl);
    const totV = bl.reduce((a, x) => a + x.val, 0) || 1;
    let h = '<div class="blk"><div class="blk-h"><span>🏭 Tes bâtiments</span></div><div class="dt">';
    h += '<div class="dr dh"><span>Bâtiment</span><span>Niv.</span><span>Produit</span><span>Investi</span></div>';
    for (const x of bl) {
      const prod = x.kind === 'gift' ? `${fmt(x.del)} ${x.e} → <b>${fmt(x.val)} 🎁</b> <small>(${Math.round(x.val / totV * 100)} %)</small>` : `${fmt(x.made)} ${x.out}`;
      h += `<div class="dr"><span><img src="assets/b/${x.t}.svg" alt=""> ${x.nm}${x.cnt > 1 ? ' ×' + x.cnt : ''}</span><span><b>${x.lvl}</b></span><span>${prod}</span><span>${fmt(x.spent)} 🎁</span></div>`;
    }
    h += `<div class="dr"><span>🦌 Rennes${D.santas > 1 ? ' + 🤶' : ''}</span><span><b>${D.santa}</b></span><span></span><span>${fmt(D.santaSpent || 0)} 🎁</span></div></div></div>`;
    if (D.picks.length) {
      h += '<div class="blk"><div class="blk-h"><span>🎁 Bonus récupérés</span></div><div class="dp">';
      h += D.picks.map((x) => `<span class="pk2 ${x.rar ? 'r-' + x.rar : ''}"><small>${clock(x.at)}</small> ${x.ti}${x.rn ? ` <i>${x.rn}</i>` : ''}</span>`).join('');
      h += '</div></div>';
    }
    $('endDetail').innerHTML = h;
  }
  if (STRAT) endBoard(res);
  const me = meta.times.indexOf(res.time);
  $('endTop').innerHTML = meta.times.map((t, i) => `<div class="cr ${i === me ? 'me' : ''}"><span>${['🥇', '🥈', '🥉', '4.', '5.'][i]} ${i === me ? 'cette partie' : ''}</span><b>${STRAT && meta.combo && meta.combo[t] ? meta.combo[t] + ' ' : ''}${clock(t)}</b></div>`).join('');
  $('scr-end').querySelector('.e-scroll').scrollTop = 0;
  show('scr-end');
  // les boutons restent bloqués 2 s : on finit souvent en tapant vite, il ne faut pas relancer par erreur
  const act = document.querySelector('#scr-end .e-actions'), again = $('endAgain');
  act.classList.add('wait'); let n = 2; again.dataset.lbl = again.dataset.lbl || again.textContent;
  again.textContent = '⏳ ' + n + '…';
  clearInterval(onEnd.iv); onEnd.iv = setInterval(() => { n--; if (n > 0) again.textContent = '⏳ ' + n + '…'; else { clearInterval(onEnd.iv); act.classList.remove('wait'); again.textContent = again.dataset.lbl; } }, 1000);
}
// envoi du score (file d'attente locale si le réseau échoue) puis affichage du classement
async function endBoard(res) {
  const board = $('endBoard'), rk = $('endRank'); board.replaceChildren(); board.textContent = '⏳ Chargement…'; rk.textContent = '';
  const timeMs = Math.round(res.time * 1000);
  const sent = await submitScore({ pseudo: runPseudo, timeMs, goal: res.goal, badges: (res.badges || []).map((b) => `${b.e} ${b.n}`.slice(0, 40)).slice(0, 20), stats: { gifts: res.gifts, peak: res.peak, buildings: res.buildings, ups: res.ups } });
  const data = await fetchBoard(runPseudo, 20);
  renderBoard(board, data, runPseudo); rk.textContent = rankLine(data) || (sent ? '' : '📤 Score en attente d\'envoi');
}
if (STRAT) {
  const inp = $('pseudo'); inp.value = getPseudo();
  inp.addEventListener('input', () => checkPseudo(true));
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); play(); } });
  $('openTop').onclick = (e) => { e.preventDefault(); openTop(); };
  $('topBack').onclick = home;
}
$('play').onclick = play;
$('endAgain').onclick = () => { if (!document.querySelector('#scr-end .e-actions.wait')) play(); };
$('endHome').onclick = () => { if (!document.querySelector('#scr-end .e-actions.wait')) home(); };
$('snd').onclick = () => { setSound(!soundOn()); unlock(); home(); };
$('reset').onclick = () => { if (confirm('Effacer tes temps ?')) { localStorage.removeItem(KEY); location.reload(); } };
home();
