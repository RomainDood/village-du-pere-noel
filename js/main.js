// Écrans hors partie : préparation (3 bonus), boutique, fin de partie. Sauvegarde locale.
import { BONUSES, STARTER, COMBOS, CHALLENGES, nightGoal as nightGoalMap, STAR_T, DAILY_GOAL as DAILY_MAP, nightGoalAtelier, DAILY_GOAL_ATELIER } from './data.js';
import { todaySeed } from './map.js';
import { soundOn, setSound, unlock } from './sfx.js';
import { startRun as startMap, fmt } from './game.js';
import { startRun as startAtelier, ATELIER } from './atelier.js';

// deux versions du jeu : la carte (index.html) et l'atelier sans placement (atelier.html), progressions séparées
const startRun = ATELIER ? startAtelier : startMap;
const nightGoal = ATELIER ? nightGoalAtelier : nightGoalMap;
const DAILY_GOAL = ATELIER ? DAILY_GOAL_ATELIER : DAILY_MAP;
const KEY = ATELIER ? 'village-pere-noel/meta-atelier/v1' : 'village-pere-noel/meta/v1';
const $ = (id) => document.getElementById(id);
const B = (id) => BONUSES.find((b) => b.id === id);

function load() {
  try {
    const m = JSON.parse(localStorage.getItem(KEY));
    if (m && Array.isArray(m.owned)) { m.night = m.night || 0; m.times = m.times || {}; m.stars = m.stars || {}; m.daily = m.daily || {}; if (m.sel == null) m.sel = m.night; return m; }
  } catch (e) { /* sauvegarde illisible : on repart de zéro */ }
  return { cookies: 0, owned: [...STARTER], picked: [...STARTER], best: 0, runs: 0, night: 0, times: {}, stars: {}, daily: {}, sel: 0 };
}
const meta = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(meta));

function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
}

const desc = (b) => `<span class="upd">▲ ${b.up}</span>${b.dn ? `<br><span class="dnd">▼ ${b.dn}</span>` : ''}`;

// ---------- préparation
function drawPrep() {
  meta.picked = meta.picked.filter((id) => meta.owned.includes(id)).slice(0, 3);
  $('cookies').textContent = '🍪 ' + meta.cookies;
  if (meta.sel > meta.night) meta.sel = meta.night;
  const tot = Object.values(meta.stars).reduce((a, b) => a + b, 0), day = todaySeed();
  $('snd').textContent = soundOn() ? '🔊' : '🔇';
  const daily = meta.sel < 0, rt = daily ? meta.daily[day] : meta.times[meta.sel];
  $('best').innerHTML = (tot ? `⭐ ${tot} · ` : '') + (daily ? `🎯 Défi du jour · <b>${fmt(DAILY_GOAL)} 🎁</b> le plus vite possible, même carte et mêmes tirages pour toute la famille` : `🌙 Nuit ${meta.sel + 1} · objectif <b>${fmt(nightGoal(meta.sel))} 🎁</b>`) + (rt ? ` · record ⏱ ${Math.ceil(rt)} s` : '');
  let nh = `<div class="night daily ${daily ? 'sel' : ''}" data-n="-1">🎯 Défi<small>${meta.daily[day] ? Math.ceil(meta.daily[day]) + ' s' : 'du jour'}</small></div>`;
  for (let i = 0; i <= meta.night; i++) { const st = meta.stars[i] || 0; nh += `<div class="night ${meta.sel === i ? 'sel' : ''}" data-n="${i}">🌙 ${i + 1}<small>${i < meta.night || st ? '⭐'.repeat(st) + '☆'.repeat(3 - st) : 'nouvelle'}</small></div>`; }
  $('nights').innerHTML = nh;
  document.querySelectorAll('.night').forEach((e) => { e.onclick = () => { meta.sel = +e.dataset.n; save(); drawPrep(); }; });
  $('slots').innerHTML = [0, 1, 2].map((i) => {
    const b = meta.picked[i] && B(meta.picked[i]);
    return `<div class="slot ${b ? 'f' : ''}" data-i="${i}">${b ? b.e + '<small>' + b.n + '</small>' : '+'}</div>`;
  }).join('');
  document.querySelectorAll('.slot').forEach((s) => { s.onclick = () => { meta.picked.splice(+s.dataset.i, 1); save(); drawPrep(); }; });
  const cs = COMBOS.filter((c) => c.i.every((x) => meta.picked.includes(x)));
  const sy = $('syn');
  if (cs.length) { sy.className = 'syn on'; sy.innerHTML = cs.map((c) => `🔗 COMBO « ${c.n} » : ${c.d}`).join('<br>'); }
  else {
    const near = COMBOS.find((c) => c.i.some((x) => meta.picked.includes(x)) && c.i.some((x) => !meta.picked.includes(x) && meta.owned.includes(x)));
    sy.className = 'syn';
    sy.innerHTML = near ? `💡 Astuce : ${near.i.map((x) => B(x).e).join(' + ')} forment un combo…` : 'Choisis 3 bonus. Certaines associations forment des combos 🔗';
  }
  $('nOwn').textContent = meta.owned.length + ' / ' + BONUSES.length;
  $('own').innerHTML = BONUSES.filter((b) => meta.owned.includes(b.id)).map((b) =>
    `<div class="it ${meta.picked.includes(b.id) ? 'sel' : ''}" data-id="${b.id}"><span class="e">${b.e}</span><div><b>${b.n}</b><br>${desc(b)}</div></div>`).join('')
    + (meta.owned.length < BONUSES.length ? `<div class="it more" id="toShop2">🔒 ${BONUSES.length - meta.owned.length} autres bonus à la boutique 🧁</div>` : '');
  document.querySelectorAll('#own .it[data-id]').forEach((e) => {
    e.onclick = () => {
      const id = e.dataset.id;
      if (meta.picked.includes(id)) meta.picked = meta.picked.filter((x) => x !== id);
      else if (meta.picked.length < 3) meta.picked.push(id);
      else meta.picked[2] = id;
      save(); drawPrep();
    };
  });
  const s2 = $('toShop2'); if (s2) s2.onclick = openShop;
  const ok = meta.picked.length === 3;
  $('play').className = 'go' + (ok ? '' : ' dis');
  $('play').textContent = ok ? '▶️ Lancer (1:30)' : `Choisis encore ${3 - meta.picked.length} bonus`;
}

// ---------- boutique
function openShop() { drawShop(); show('scr-shop'); }
function drawShop() {
  $('cookies2').textContent = '🍪 ' + meta.cookies;
  $('shop').innerHTML = BONUSES.filter((b) => b.p > 0).map((b) => {
    const o = meta.owned.includes(b.id);
    return `<div class="it" data-id="${b.id}"><span class="e">${b.e}</span><div><b>${b.n}</b><br>${desc(b)}</div>${o ? '<span class="own">✓</span>' : `<span class="price ${meta.cookies >= b.p ? '' : 'no'}">${b.p} 🍪</span>`}</div>`;
  }).join('');
  document.querySelectorAll('#shop .it').forEach((e) => {
    e.onclick = () => {
      const b = B(e.dataset.id);
      if (meta.owned.includes(b.id) || meta.cookies < b.p) return;
      meta.cookies -= b.p; meta.owned.push(b.id); save(); drawShop();
    };
  });
}

// ---------- partie et fin
function play() {
  if (meta.picked.length !== 3) return;
  show('scr-game');
  // ?goal=300 dans l'URL force l'objectif (pratique pour tester)
  const n = meta.sel;
  const g = Number(new URLSearchParams(location.search).get('goal')) || (n < 0 ? DAILY_GOAL : nightGoal(n));
  startRun([...meta.picked], onEnd, n, g);
}
function countUp(el, to, ms) {
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(to * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function drawEndShop() {
  const left = BONUSES.filter((b) => b.p > 0 && !meta.owned.includes(b.id)).sort((a, b) => a.p - b.p);
  $('endCookies').textContent = '🍪 ' + meta.cookies + ' en poche';
  if (!left.length) { $('endShopList').innerHTML = '<div class="es-empty">🎉 Tu as toute la collection !</div>'; return; }
  const afford = left.filter((b) => b.p <= meta.cookies).slice(0, 2);
  const show2 = afford.length ? afford : left.slice(0, 1);
  $('endShopList').innerHTML = show2.map((b) => {
    const ok = b.p <= meta.cookies, pct = Math.min(100, (meta.cookies / b.p) * 100);
    return `<div class="es-it"><span class="e">${b.e}</span><div class="es-tx"><b>${b.n}</b><span class="upd">▲ ${b.up}</span>${b.dn ? `<span class="dnd">▼ ${b.dn}</span>` : ''}
      ${ok ? '' : `<div class="es-bar"><i style="width:${pct}%"></i></div><span class="es-miss">encore ${b.p - meta.cookies} 🍪</span>`}</div>
      ${ok ? `<button class="es-buy" data-id="${b.id}">${b.p} 🍪<br><small>Acheter</small></button>` : ''}</div>`;
  }).join('');
  document.querySelectorAll('.es-buy').forEach((btn) => {
    btn.onclick = () => {
      const b = B(btn.dataset.id);
      if (meta.cookies < b.p || meta.owned.includes(b.id)) return;
      meta.cookies -= b.p; meta.owned.push(b.id); save();
      const it = btn.closest('.es-it');
      it.classList.add('bought');
      btn.outerHTML = '<span class="es-ok">✓ Ajouté</span>';
      $('endCookies').textContent = '🍪 ' + meta.cookies + ' en poche';
      setTimeout(drawEndShop, 1200);
    };
  });
}

function onEnd(res) {
  if (res.aborted) { drawPrep(); show('scr-prep'); return; }
  const isDaily = res.night < 0, day = todaySeed();
  const key = res.night, prevT = isDaily ? meta.daily[day] : meta.times[key];
  const prevStars = isDaily ? 0 : meta.stars[key] || 0;
  const record = res.win && (!prevT || res.time < prevT);
  const left = Math.max(0, 90 - res.time);
  const rows = [['🏁 Tournée terminée', 10]];
  if (res.win) {
    rows.push([isDaily ? '🎯 Défi du jour réussi' : `🎯 Objectif de la nuit ${res.night + 1} atteint`, 20]);
    rows.push([`⏱ Temps d'avance <small>(1 🍪 / 3 s)</small>`, Math.floor(left / 3)]);
    if (record && prevT) rows.push(['🏆 Nouveau record de temps', 10]);
    if (res.time < STAR_T[0]) rows.push([`⭐⭐ En moins de ${STAR_T[0]} s`, 10]);
    if (res.time < STAR_T[1]) rows.push([`⭐⭐⭐ En moins de ${STAR_T[1]} s`, 15]);
  } else rows.push([`🎁 Progression <small>(${Math.floor((res.best / res.goal) * 100)} %)</small>`, Math.floor((res.best / res.goal) * 15)]);
  for (const c of CHALLENGES) if (c.ok(res)) rows.push([`🏅 ${c.n}`, c.r]);
  const newStars = !isDaily && res.win && res.night < meta.night ? Math.max(0, (1 + (res.time < STAR_T[0] ? 1 : 0) + (res.time < STAR_T[1] ? 1 : 0)) - prevStars) : 0;
  if (newStars && prevStars) rows.push([`🌟 Nouvelle${newStars > 1 ? 's' : ''} étoile${newStars > 1 ? 's' : ''}`, 5 * newStars]);
  const total = rows.reduce((s, r) => s + r[1], 0);
  meta.cookies += total; meta.runs++;
  const stars = res.win ? 1 + (res.time < STAR_T[0] ? 1 : 0) + (res.time < STAR_T[1] ? 1 : 0) : 0;
  if (isDaily) { if (record) meta.daily[day] = res.time; }
  else {
    if (record) meta.times[key] = res.time;
    meta.stars[key] = Math.max(prevStars, stars);
    if (res.win && meta.night === res.night) meta.night++;
    if (res.win) meta.sel = Math.min(res.night + 1, meta.night);
  }
  save();

  $('endTitle').textContent = res.win ? (isDaily ? '🎉 Défi du jour réussi !' : `🎉 Nuit ${res.night + 1} réussie !`) : '⏰ Le temps est écoulé…';
  $('endStars').innerHTML = res.win ? [0, 1, 2].map((i) => `<span class="${i < stars ? '' : 'off'}">⭐</span>`).join('') + `<div style="font-size:11px;letter-spacing:0;opacity:.8">⭐⭐ moins de ${STAR_T[0]} s · ⭐⭐⭐ moins de ${STAR_T[1]} s</div>` : '';
  $('endIcon').textContent = res.win ? '⏱' : '🎁';
  if (res.win) $('endScore').textContent = Math.ceil(res.time) + ' s';
  else countUp($('endScore'), res.best, 1000);
  $('endBon').innerHTML = res.bonuses.map((x) => `<span title="${B(x).n}">${B(x).e}</span>`).join('');
  $('endRecord').className = 'e-rec' + (record ? ' new' : '');
  $('endRecord').innerHTML = res.win
    ? (record ? `🏆 Record ${isDaily ? 'du jour' : 'de la nuit'} !${prevT ? ` <small>(avant : ${Math.ceil(prevT)} s)</small>` : ''}` : `Record : ⏱ ${Math.ceil(prevT)} s`) + (isDaily ? '<br><small>Compare ton temps avec la famille : même carte pour tous aujourd\'hui</small>' : `<br><small>Prochaine nuit : objectif ${fmt(nightGoal(meta.night))} 🎁</small>`)
    : `Objectif : ${fmt(res.goal)} 🎁 · il manquait <b>${fmt(res.goal - res.best)} 🎁</b>`;

  $('endStats').innerHTML = [
    ['🎁', fmt(res.gifts), 'cadeaux livrés'],
    ['🔥', fmt(res.peak), '🎁/s au max'],
    ['🏭', res.buildings, 'bâtiments'],
    ['⬆', res.ups, 'améliorations'],
  ].map(([e, v, l]) => `<div class="st"><span>${e}</span><b>${v}</b><small>${l}</small></div>`).join('')
    + (res.syn && res.syn.length ? `<div class="st syn"><span>✨</span><b>${res.syn.join(' · ')}</b><small>synergies</small></div>` : '');

  $('endTotal').textContent = '+' + total;
  $('endRows').innerHTML = rows.filter((r) => r[1] > 0).map((r) => `<div class="cr"><span>${r[0]}</span><b>+${r[1]}</b></div>`).join('');

  $('endChal').innerHTML = CHALLENGES.map((c) => {
    const ok = c.ok(res);
    let extra = '';
    if (!ok && c.prog) { const [cur, goal] = c.prog(res); extra = `<div class="es-bar"><i style="width:${Math.min(100, (cur / goal) * 100)}%"></i></div><small>${fmt(cur)} / ${fmt(goal)}</small>`; }
    else if (!ok && c.hint) extra = `<small>${c.hint}</small>`;
    return `<div class="ch ${ok ? 'ok' : ''}"><span class="ce">${ok ? '✅' : c.e}</span><div class="cx"><b>${c.n}</b>${extra}</div><span class="cr2">+${c.r} 🍪</span></div>`;
  }).join('');

  drawEndShop();
  $('endAgain').textContent = isDaily ? '🔁 Retenter le défi' : res.win ? `▶️ Nuit ${meta.sel + 1}` : '🔁 Réessayer';
  $('scr-end').scrollTop = 0;
  show('scr-end');
}

$('play').onclick = () => { unlock(); play(); };
$('snd').onclick = () => { setSound(!soundOn()); unlock(); drawPrep(); };
$('toShop').onclick = openShop;
$('backPrep').onclick = () => { drawPrep(); show('scr-prep'); };
$('endShop').onclick = openShop;
$('endAgain').onclick = () => { unlock(); play(); };
$('endPrep').onclick = () => { drawPrep(); show('scr-prep'); };
$('reset').onclick = () => {
  if (!confirm('Effacer ta progression (biscuits, bonus achetés, record) ?')) return;
  localStorage.removeItem(KEY); location.reload();
};
drawPrep();
show('scr-prep');
