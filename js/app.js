/* =====================================================================
   Leeskampioen - hoofdlogica
   ===================================================================== */
'use strict';

const $ = function (id) { return document.getElementById(id); };
const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

window.LANG = 'nl';

const MISSION_MS = 30 * 60 * 1000;   /* de missie van 30 minuten */
const XP_PER_LEVEL = 160;
const MAX_WPM = 350;          /* daarboven is er doorgeklikt, niet gelezen */
const DAILY_COIN_CAP = 60;    /* per dag maximaal te verdienen munten, zodat de
                                  winkel dagen kost in plaats van één middag */

const S = {
  screen: 'home',
  topic: null, level: null, story: null,
  qi: 0, results: [], shuffled: null,
  selected: null, orderPick: [], matchSel: null, matchLeftDone: 0,
  multiPick: [], sortPick: null, mode: 'read',
  checked: false, hintUsed: false, qStart: 0, peeked: false,
  readStart: 0, readMs: 0, usedTTS: false, usedKaraoke: false, storyStart: 0,
  streak: 0,
  fontStep: 0, easyFont: false, ruler: false,
  karaokeTimer: null,
  sessionId: 'S' + Date.now().toString(36),
  activeMs: 0, lastTick: Date.now(),
  flash: null,
  draftAvatar: '🦸'
};

const SCENE_EMOJI = {
  'city-night': ['🌙','🏠','🌳','⭐','🦊'],
  'ocean':      ['🌊','🐟','🫧','🐋','⚓'],
  'forest':     ['🌲','🍃','🍄','🦌','🌿'],
  'space':      ['⭐','🪐','🚀','✨','🛰️'],
  'mars':       ['🔴','🪨','🚀','⭐','🛸'],
  'stadium':    ['⚽','🏆','🥅','👟','📣'],
  'ice':        ['❄️','⛸️','🧊','🌨️','🥶'],
  'castle':     ['🏰','🛡️','⚔️','👑','🐉'],
  'harbour':    ['⛵','🌊','🧭','📦','🗺️'],
  'lab':        ['🔬','⚗️','💡','🔧','🧪'],
  'water':      ['💧','🌊','🌬️','🚧','🐚'],
  'school':     ['🍪','📚','✏️','🎒','🔍'],
  'night':      ['🌙','🔦','🗝️','🕯️','❓'],
  'kitchen':    ['🍳','🥖','🧁','🥄','🔥'],
  'farm':       ['🌾','🚜','🐄','🥕','🌻'],
  'stage':      ['🎵','🎷','🎭','🎨','✨'],
  'world':      ['🌍','🗺️','🎏','🏔️','🛖'],
  'body':       ['🫀','🧠','🦷','💪','😴'],
  'default':    ['📚','⭐','✨','💡','🎈']
};

/* =====================================================================
   1. Start
   ===================================================================== */
function init() {
  bindGlobal();
  renderHomeGate();
  applyLang();
  setHue(defaultHue(), 'default');
  updateHUD();
  startTicker();
  Magic.home();
}

/* toont ofwel "wie speelt er?" (bestaande profielen) ofwel het formulier
   voor een nieuwe speler, afhankelijk van wat er al op dit apparaat staat */
function renderHomeGate() {
  const profiles = Store.profiles;
  const hasProfiles = profiles.length > 0;
  $('profile-picker').classList.toggle('hidden', !hasProfiles);
  $('new-player-form').classList.toggle('hidden', hasProfiles);
  $('btn-cancel-new').classList.toggle('hidden', !hasProfiles);
  if (hasProfiles) renderProfileChips(profiles);
  else resetNewPlayerForm();
}

function renderProfileChips(profiles) {
  const box = $('profile-chips');
  box.innerHTML = '';
  (profiles || Store.profiles).forEach(function (p) {
    const b = document.createElement('button');
    b.className = 'profile-chip';
    b.innerHTML = '<span class="pc-avatar"></span><span class="pc-name"></span>';
    drawAvatar(b.querySelector('.pc-avatar'), p.avatar);
    b.querySelector('.pc-name').textContent = p.name || (window.LANG === 'nl' ? 'Speler' : 'Player');
    b.addEventListener('click', function () { chooseProfile(p.id); });
    box.appendChild(b);
  });
}

function chooseProfile(id) {
  Sound.click();
  Store.switchTo(id);
  S.streak = 0;   /* de reeks goede antwoorden hoort bij één kind */
  Store.log('session_start', { session: S.sessionId, lang: window.LANG });
  updateHUD();
  setHue(defaultHue(), 'default');
  renderWorlds();
  show('worlds');
  /* welkom terug, met de dagreeks erbij als die loopt */
  const streak = Rewards.currentStreak();
  FX.toast('👋 ' + t('welcomeBack').replace('{name}', Store.player.name || '') +
    (streak > 1 ? ' 🔥 ' + t('dayStreak').replace('{n}', streak) : ''), 3200);
  /* wie al veel gespeeld had, krijgt meteen de diploma's voor wat hij al kon */
  const synced = Ladder.sync();
  if (synced) { FX.toast(t('dipSynced').replace('{n}', synced), 4200); renderWorlds(); }
}

/* leeg formulier voor een gloednieuwe speler: nooit gevuld met de naam of
   het avatar van een ander profiel dat toevallig nog in het geheugen staat */
function resetNewPlayerForm() {
  $('input-name').value = '';
  S.draftAvatar = '🦸';
  buildAvatars();
}

/* Emoji blijven de vaste sleutels in profielen, ook bij een andere taal. */
const faces = ['🦊','🐻','🐰','🐼','🐯','🦖','🦉','🦄','🦸','🦹','🧙','🥷','🐸','🐙','🤖','👽'];
function drawAvatar(el, avatar) {
  const pos = faces.indexOf(avatar);
  el.textContent = '';
  if (pos === -1) { el.textContent = avatar; return; }
  const face = document.createElement('i');
  face.className = 'face';
  face.style.setProperty('--x', [0,33.33,66.66,100][pos % 4] + '%');
  face.style.setProperty('--y', [3,37,70,102][Math.floor(pos / 4)] + '%');
  el.appendChild(face);
}

function buildAvatars(offset = 0) {
  const box = $('avatar-picker');
  box.innerHTML = '';
  AVATARS.slice(offset, offset + 5).forEach(function (a) {
    const b = document.createElement('button');
    b.className = 'avatar-opt';
    b.setAttribute('aria-label', a);
    drawAvatar(b, a);
    b.dataset.avatar = a;
    b.addEventListener('click', function () { selectDraftAvatar(a); Sound.click(); });
    box.appendChild(b);
  });
  $('prev-heroes').onclick = () => buildAvatars((offset + AVATARS.length - 5) % AVATARS.length);
  $('next-heroes').onclick = () => buildAvatars((offset + 5) % AVATARS.length);
  markSelectedAvatar();
}
function markSelectedAvatar() {
  $$('.avatar-opt').forEach(function (b) {
    const selected = b.dataset.avatar === S.draftAvatar;
    b.classList.toggle('sel', selected);
    b.setAttribute('aria-pressed', selected);
  });
}
function selectDraftAvatar(a) {
  S.draftAvatar = a;
  markSelectedAvatar();
}

/* ---- klok die bijhoudt hoelang er echt gespeeld wordt ---- */
/* op het startscherm (nog niemand gekozen) en in het ouderdeel telt de
   tijd niet mee voor de leesmissie van het kind */
/* de speelhal telt ook niet mee: dat is spelen, geen lezen */
const NO_CLOCK_SCREENS = ['home', 'mini', 'parent', 'arcade', 'arcade-result'];

function startTicker() {
  setInterval(function () {
    const now = Date.now();
    const delta = now - S.lastTick;
    S.lastTick = now;
    if (document.hidden || delta > 5000) return;   /* pauzeer bij weggeklikt tabblad */
    if (!Store.activeProfileId || NO_CLOCK_SCREENS.indexOf(S.screen) !== -1) return;
    S.activeMs += delta;
    updateMission(1000);
    if (S.screen === 'read') updateReadTimer();
  }, 1000);
}

function todayKey() { return localDay(); }

function missionMs() {
  const p = Store.player;
  return (p.daily && p.daily[todayKey()]) || 0;
}

/* de ring rechtsboven: hoeveel van de 30 minuten zit er vandaag al in */
function drawMission() {
  const ms = missionMs();
  const frac = Math.min(ms / MISSION_MS, 1);
  const c = 2 * Math.PI * 18;
  $('ring-fill').style.strokeDashoffset = String(c * (1 - frac));
  const mins = Math.floor(ms / 60000), secs = Math.floor(ms % 60000 / 1000);
  $('mission-time').textContent = mins + ':' + String(secs).padStart(2, '0');
  $('mission').classList.toggle('done', frac >= 1);
}

function updateMission(step) {
  const p = Store.player;
  if (!p.daily) p.daily = {};
  const k = todayKey();
  p.daily[k] = (p.daily[k] || 0) + step;
  drawMission();

  /* één keer per dag per speler: vroeger stond dit alleen in het geheugen,
     waardoor elke herlaadbeurt na 30 minuten opnieuw 15 munten gaf */
  if (p.daily[k] >= MISSION_MS && p.missionDay !== k) {
    p.missionDay = k;
    FX.burst(150);
    FX.toast(t('missionDone'), 4200);
    Sound.finish();
    Store.log('mission_done', { minutes: 30 });
    addCoins(15, 'mission');
    awardBadge('mission');
    /* de minuten per dag nooit eindeloos laten groeien */
    const days = Object.keys(p.daily).sort();
    days.slice(0, Math.max(0, days.length - 60)).forEach(function (d) { delete p.daily[d]; });
    Store.save();
    updateHUD();
  }
  if (Math.random() < 0.05) Store.save();   /* af en toe wegschrijven */
}

/* =====================================================================
   2. Schermen
   ===================================================================== */
function show(name) {
  Speech.stop();
  stopKaraoke();
  S.screen = name;
  $$('.screen').forEach(function (s) { s.classList.remove('active'); });
  const el = $('screen-' + name);
  if (el) el.classList.add('active');
  $('topbar').classList.toggle('hidden', name === 'home' || name === 'mini');
  if (name === 'home') Magic.home();
  else Magic.clear();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setHue(hue, scene) {
  document.documentElement.style.setProperty('--hue', hue);
  FX.setShapes(SCENE_EMOJI[scene] || SCENE_EMOJI.default);
}

/* de speler kan in de winkel een eigen kleurenthema vrijspelen; zonder
   thema blijft het de standaardkleur van het spel */
function defaultHue() {
  const p = Store.player;
  return (p && typeof p.theme === 'number') ? p.theme : 255;
}

function updateSound() {
  const on = Sound.isOn();
  const label = LANG === 'nl' ? 'Geluid' : 'Sound';
  $('btn-sound').textContent = on ? '🔊' : '🔇';
  $('welcome-sound').setAttribute('aria-pressed', on);
  $('welcome-sound').setAttribute('aria-label', label);
  $('btn-sound').title = label;
}

function bindGlobal() {
  $('hub-profiles').onclick = () => { renderHomeGate(); show('home'); };
  $('info-open').onclick = () => { Speech.stop(); $('welcome-info').showModal(); };
  $('btn-mini').onclick = $('hub-mini').onclick = Mini.open;
  $('welcome-sound').onclick = () => $('btn-sound').click();
  $('welcome-lang').onclick = toggleLang;
  $('fox').onclick = Magic.spell;
  $('btn-start').addEventListener('click', startGame);
  $('input-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') startGame(); });
  $('btn-new-player').addEventListener('click', function () {
    Sound.click();
    $('profile-picker').classList.add('hidden');
    $('new-player-form').classList.remove('hidden');
    resetNewPlayerForm();
    $('input-name').focus();
  });
  $('btn-cancel-new').addEventListener('click', function () {
    Sound.click();
    $('new-player-form').classList.add('hidden');
    $('profile-picker').classList.remove('hidden');
  });
  $('btn-home').addEventListener('click', function () { Sound.click(); setHue(defaultHue(), 'default'); renderWorlds(); show('worlds'); });
  $('btn-lang').addEventListener('click', toggleLang);
  updateSound();
  $('btn-sound').addEventListener('click', function () {
    Sound.setOn(!Sound.isOn());
    if (!Sound.isOn()) Speech.stop();
    updateSound();
    Sound.click();
  });
  $('btn-parent').addEventListener('click', openParent);
  $$('.mode-tab').forEach(function (b) {
    b.addEventListener('click', function () { Sound.click(); setMode(b.dataset.mode); });
  });

  /* winkel */
  $('btn-shop').addEventListener('click', openShop);
  $$('.shop-tab').forEach(function (b) {
    b.addEventListener('click', function () { Sound.click(); setShopKind(b.dataset.kind); });
  });

  $$('[data-back]').forEach(function (b) {
    b.addEventListener('click', function () {
      Sound.click();
      const to = b.dataset.back;
      if (to === 'worlds') { setHue(defaultHue(), 'default'); renderWorlds(); show('worlds'); }
      else if (to === 'levels') { renderLevels(); show('levels'); }
      else if (to === 'spell-cats') { setHue(defaultHue(), 'default'); S.mode = 'spell'; renderWorlds(); show('worlds'); }
      else if (to === 'spell-sets') {
        /* uit het dagdictee of de werkwoordtrainer: terug naar het overzicht */
        if (Spell.renderSets()) show('spell-sets');
        else { setHue(defaultHue(), 'default'); S.mode = 'spell'; renderWorlds(); show('worlds'); }
      }
      else if (to === 'play') { setHue(defaultHue(), 'default'); S.mode = 'play'; renderWorlds(); show('worlds'); }
      else if (to === 'story') {
        /* terug vanaf het leesscherm: naar het boek of naar de niveaus van de wereld */
        if (S.story && S.story.series) Books.openBook(S.story.series);
        else { renderLevels(); show('levels'); }
      }
    });
  });

  /* leesscherm */
  $('btn-done-reading').addEventListener('click', doneReading);
  $('btn-speak').addEventListener('click', toggleSpeak);
  $('btn-karaoke').addEventListener('click', toggleKaraoke);
  $('btn-font').addEventListener('click', cycleFont);
  $('btn-ruler').addEventListener('click', toggleRuler);
  $('btn-easyfont').addEventListener('click', toggleEasyFont);

  /* quiz */
  $('btn-check').addEventListener('click', checkAnswer);
  $('btn-next').addEventListener('click', nextQuestion);
  $('btn-hint').addEventListener('click', useHint);
  $('btn-joker').addEventListener('click', useJoker);
  $('btn-peek').addEventListener('click', togglePeek);
  $('btn-peek-close').addEventListener('click', togglePeek);

  /* resultaat */
  $('btn-again').addEventListener('click', function () { Sound.click(); openStory(S.story); });
  $('btn-continue').addEventListener('click', function () { Sound.click(); nextStory(); });
  /* boek uit? Dan mag het kind zelf het vervolg schrijven */
  $('btn-write-next').addEventListener('click', function () {
    Sound.click();
    if (!S.story || !S.story.series) return;
    Books.openBook(S.story.series);
    setTimeout(function () { const w = $('book-write'); if (w) w.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120);
  });
  $('btn-bonus').addEventListener('click', startFlash);

  /* ouders */
  $('gate-btn').addEventListener('click', checkGate);
  $('gate-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') checkGate(); });
  $('btn-dl-csv').addEventListener('click', function () { Exporter.csv(); FX.toast('CSV ✓'); });
  $('btn-dl-json').addEventListener('click', function () { Exporter.json(); FX.toast('JSON ✓'); });
  $('btn-dl-html').addEventListener('click', function () { Exporter.report(); FX.toast('HTML ✓'); });
  $('btn-wipe').addEventListener('click', function () {
    const name = Store.player.name || (window.LANG === 'nl' ? 'deze speler' : 'this player');
    if (confirm(t('wipeConfirm').replace('{name}', name))) { Store.wipe(); location.reload(); }
  });

  /* toetsenbord: 1-9 om te kiezen, Enter om te controleren */
  document.addEventListener('keydown', function (e) {
    if (S.screen !== 'quiz' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!$('peek-panel').classList.contains('hidden')) return;
    if (e.key >= '1' && e.key <= '9') {
      const opts = $$('#q-body .opt, #q-body .tf-btn, #q-body .order-item:not(.picked)');
      const i = parseInt(e.key, 10) - 1;
      if (opts[i]) opts[i].click();
    } else if (e.key === 'Enter') {
      /* anders "klikt" de browser ook nog op de knop die focus heeft, en
         wordt er in één toetsaanslag twee keer doorgegaan */
      e.preventDefault();
      if (!$('btn-next').classList.contains('hidden')) $('btn-next').click();
      else $('btn-check').click();
    }
  });
}

function startGame() {
  const name = $('input-name').value.trim() || (window.LANG === 'nl' ? 'Lezer' : 'Reader');
  Store.createProfile(name, S.draftAvatar || '🦸');
  S.streak = 0;
  Store.log('session_start', { session: S.sessionId, lang: window.LANG });
  Sound.click();
  updateHUD();
  setHue(defaultHue(), 'default');
  renderWorlds();
  show('worlds');
}

function toggleLang() {
  window.LANG = window.LANG === 'nl' ? 'en' : 'nl';
  Sound.click();
  applyLang();
  Speech.stop();
  if (S.screen === 'mini') return Mini.render();
  if (S.screen === 'home') return;
  Store.log('lang_switch', { session: S.sessionId, lang: window.LANG, screen: S.screen });
  /* huidige scherm opnieuw tekenen in de nieuwe taal */
  if (S.screen === 'worlds') renderWorlds();
  else if (S.screen === 'levels') renderLevels();
  else if (S.screen === 'read') renderStory();
  else if (S.screen === 'quiz') reRenderQuestion();
  else if (S.screen === 'result') renderResultTexts();
  else if (S.screen === 'parent') renderParent();
  else if (S.screen === 'spell-sets') Spell.renderSets();
  else if (S.screen === 'spell') Spell.renderItem();
  else if (S.screen === 'spell-result') Spell.renderResult();
  else if (S.screen === 'shop') renderShop();
  else if (S.screen === 'arcade') Arcade.renderHud();
  else if (S.screen === 'arcade-result') Arcade.renderResult();
  else if (S.screen === 'woordkist') Woordkist.render();
  else if (S.screen === 'diplomas') Ladder.render();
  else if (S.screen === 'book') Books.renderBook();
}

function applyLang() {
  const nl = window.LANG === 'nl';
  document.documentElement.lang = nl ? 'nl' : 'en';
  $('welcome-lang-code').textContent = $('lang-label').textContent = nl ? 'NL' : 'EN';
  $('input-name').placeholder = nl ? 'Vul je naam in' : 'Enter your name';
  updateSound();
  $$('#btn-lang .flag')[0].textContent = nl ? '🇳🇱' : '🇬🇧';
  $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.dataset.i18n); });
  $('btn-chest').title = t('chestBtn');
  $('btn-chest').setAttribute('aria-label', t('chestBtn'));
}

/* =====================================================================
   3. HUD, XP en badges
   ===================================================================== */
function playerLevel() { return 1 + Math.floor((Store.player.xp || 0) / XP_PER_LEVEL); }

function updateHUD() {
  const p = Store.player;
  drawAvatar($('hud-avatar'), p.avatar);
  $('hud-name').textContent = p.name || '...';
  const lvl = playerLevel();
  const into = p.xp % XP_PER_LEVEL;
  $('hud-level').textContent = lvl;
  $('hud-xp-fill').style.width = (into / XP_PER_LEVEL * 100) + '%';
  $('streak-n').textContent = S.streak;
  $('hud-streak').classList.toggle('on', S.streak >= 3);
  $('hud-coins').textContent = p.coins || 0;
  drawMission();
  Rewards.renderChestButton();
}

function addXP(n) {
  const p = Store.player;
  const before = playerLevel();
  p.xp += n;
  const after = playerLevel();
  p.level = after;
  updateHUD();
  Store.save();
  if (after > before) {
    /* laat meteen zien wat er met dit niveau in de winkel open gaat: een
       concreet doel om naartoe te sparen werkt beter dan alleen een getal */
    const unlocked = (window.SHOP_ITEMS || []).filter(function (it) {
      return it.minLevel && it.minLevel > before && it.minLevel <= after;
    });
    const sub = unlocked.length
      ? t('levelUnlocks') + ' ' + unlocked.map(function (it) { return it.emoji; }).join(' ')
      : '';
    FX.levelUp(t('levelUp') + ' ' + after, sub);
    Store.log('level_up', { level: after, xp: p.xp });
    /* elke vijf niveaus een cadeau */
    for (let lv = before + 1; lv <= after; lv++) if (lv % 5 === 0) Rewards.grantChest('level');
  }
}

/* munten worden alleen nog verdiend bij het AFRONDEN van iets (een verhaal,
   een spellingoefening, een badge, de dagmissie) - niet meer per losse
   vraag. Er geldt bovendien een dagelijkse grens (DAILY_COIN_CAP), zodat
   de winkel dagen kost in plaats van één speelsessie. */
function todayCoins() {
  const p = Store.player;
  if (!p.coinsDaily || p.coinsDaily.date !== todayKey()) {
    p.coinsDaily = { date: todayKey(), earned: 0, toastShown: false };
  }
  return p.coinsDaily;
}

function addCoins(n, reason) {
  if (!n || n <= 0) return 0;
  const p = Store.player;
  const cd = todayCoins();
  const allowed = Math.max(0, DAILY_COIN_CAP - cd.earned);
  const given = Math.min(n, allowed);
  if (given > 0) {
    p.coins = (p.coins || 0) + given;
    cd.earned += given;
    Store.log('coins_earned', { session: S.sessionId, amount: given, reason: reason || '' });
  }
  if (given < n && !cd.toastShown) {
    cd.toastShown = true;
    FX.toast(t('dailyCoinCap'), 4200);
  }
  return given;
}

function awardBadge(id) {
  const p = Store.player;
  if (!p.badges) p.badges = [];
  if (p.badges.indexOf(id) !== -1) return null;
  p.badges.push(id);
  addCoins(10, 'badge:' + id);
  updateHUD();
  Store.save();
  Store.log('badge', { badge: id });
  return BADGES.filter(function (b) { return b.id === id; })[0];
}

function checkBadges(ctx) {
  const got = [];
  const p = Store.player;
  const done = Object.keys(p.best || {});

  const push = function (id) { const b = awardBadge(id); if (b) got.push(b); };

  if (done.length >= 1) push('first');
  if (done.length >= 10) push('ten');
  if (ctx && ctx.perfect) push('perfect');
  if (S.streak >= 5) push('streak5');
  if (S.streak >= 10) push('streak10');
  if (ctx && ctx.level === 3 && ctx.stars >= 1) push('g7');
  if (ctx && ctx.level === 4 && ctx.stars >= 1) push('e7');
  if (ctx && ctx.level === 5 && ctx.stars >= 2) push('cito');
  if (ctx && ctx.wpm >= 120) push('fast');

  /* spellingbadges: die tellen mee op dezelfde plank */
  const spell = Stats.spellItems();
  if (spell.length >= 1) push('speller');
  if (spell.filter(function (e) { return e.correct; }).length >= 50) push('spell50');
  if (ctx && ctx.spellPerfect) push('dictee');
  const cats = {};
  spell.forEach(function (e) { cats[e.cat] = 1; });
  if (Object.keys(cats).length >= 5) push('ruler');

  /* de wereld van een verhaal staat in het verhaal zelf: een vervolgverhaal
     heeft een eigen id maar hoort wel bij een wereld */
  const topics = {};
  const topicOf = {};
  window.STORY_DB.forEach(function (s) { topicOf[s.id] = s.topic; });
  done.forEach(function (id) { if (topicOf[id]) topics[topicOf[id]] = 1; });
  if (Object.keys(topics).length >= window.TOPICS.length) push('explorer');

  const vocabOk = Stats.answers().filter(function (e) { return e.skill === 'woordenschat' && e.correct; }).length;
  if (vocabOk >= 10) push('wordking');

  /* beloningssysteem: dagreeks, dagopdrachten en het verzamelalbum */
  if (done.length >= 25) push('bookworm');
  const ds = p.dayStreak || {};
  if ((ds.best || 0) >= 3) push('days3');
  if ((ds.best || 0) >= 7) push('days7');
  if ((p.questDays || 0) >= 3) push('questhero');
  if (((p.owned || {}).gift || []).length >= 10) push('collector');

  /* groep 8, de speelhal, de Woordkist en de leesdraak */
  if (ctx && ctx.level === 6 && ctx.stars >= 2) push('g8');
  if (ctx && ctx.spellG8) push('spell8');
  /* het dagdictee en de werkwoordtrainer (js/dictee.js) */
  if (typeof Dictee !== 'undefined' && Dictee.daysDone() >= 30) push('spellmonth');
  if (ctx && ctx.verbs8) push('verbhero');
  if ((p.arcadeTop || 0) >= 12) push('arcade');
  /* Woordkist is een const uit een ander script en staat dus niet op window:
     "window.Woordkist" was altijd leeg, waardoor deze badge nooit kwam */
  if (typeof Woordkist !== 'undefined' && Woordkist.known() >= 25) push('kist');
  if (Rewards.petStage() >= 3) push('dragon');

  /* diploma's, boeken en alle spellen */
  const dips = Ladder.count();
  if (dips >= 1) push('diploma1');
  if (dips >= 10) push('diploma10');
  if (Ladder.list().some(function (k) { return k.indexOf('book:') === 0; })) push('book1');
  if (typeof Books !== 'undefined' && Books.writtenCount() >= 1) push('writer');
  /* de ontsnappingskamers tellen niet mee: er komen steeds nieuwe zaken bij, en
     een badge die moeilijker wordt als er content bijkomt is niet eerlijk */
  if (typeof Arcade !== 'undefined' && Arcade.games.filter(function (g) { return g.cat !== 'escape'; })
      .every(function (g) { return (p.games || {})[g.id]; })) push('allgames');

  return got;
}

/* =====================================================================
   4. Werelden
   ===================================================================== */
/* de verhalen van een wereld; vervolgverhalen staan apart in de boekenkast */
function storiesOf(topic, level) {
  return window.STORY_DB.filter(function (s) {
    return !s.series && s.topic === topic && (level === undefined || s.level === level);
  });
}

/* hoger niveau = meer XP: zo loont het om door te gaan */
function levelBonus(level) { return Math.max(0, (level || 1) - 1) * 4; }

/* Twee spelmodes delen het wereldenscherm: lezen en spelling. */
function setMode(mode) {
  S.mode = mode;
  $$('.mode-tab').forEach(function (b) { b.classList.toggle('on', b.dataset.mode === mode); });
  $('world-grid').classList.toggle('hidden', mode !== 'read');
  $('spell-grid').classList.toggle('hidden', mode !== 'spell');
  $('play-grid').classList.toggle('hidden', mode !== 'play');
  $('featured-book').classList.toggle('hidden', mode !== 'read');
  $('series-shelf').classList.toggle('hidden', mode !== 'read' || !(window.SERIES || []).length);
  $('worlds-title').textContent = mode === 'read' ? t('chooseWorld') : mode === 'spell' ? t('chooseSpell') : t('choosePlay');
  $('worlds-sub').textContent = mode === 'read' ? t('chooseWorldSub') : mode === 'spell' ? t('chooseSpellSub') : t('choosePlaySub');
  if (mode === 'spell') Spell.renderCats();
  if (mode === 'play') Arcade.renderMenu();
}

function renderWorlds() {
  const grid = $('world-grid');
  grid.innerHTML = '';
  const best = Store.player.best || {};

  window.TOPICS.forEach(function (tp) {
    const all = storiesOf(tp.id);
    const doneN = all.filter(function (s) { return best[s.id]; }).length;
    const pct = all.length ? Math.round(doneN / all.length * 100) : 0;
    const starN = all.reduce(function (n, s) { return n + (best[s.id] ? best[s.id].stars : 0); }, 0);
    const complete = all.length && doneN === all.length;

    const card = document.createElement('button');
    card.className = 'world-card' + (complete ? ' complete' : '');
    card.style.setProperty('--wh', tp.hue);
    card.innerHTML =
      '<span class="wc-emoji">' + tp.emoji + '</span>' +
      '<h3 class="wc-title">' + (window.LANG === 'nl' ? tp.nl : tp.en) + '</h3>' +
      '<p class="wc-sub">' + (window.LANG === 'nl' ? tp.subNl : tp.subEn) + '</p>' +
      '<div class="wc-progress"><i style="width:' + pct + '%"></i></div>' +
      '<span class="wc-count"><span>' + doneN + '/' + all.length + ' ' + t('storiesLabel') +
        (complete ? ' ✓' : '') + '</span><span class="wc-stars">⭐ ' + starN + '/' + (all.length * 3) + '</span></span>' +
      (complete ? '<span class="wc-crown" title="' + escHtml(t('worldDone')) + '">👑</span>' : '');
    card.addEventListener('click', function () {
      Sound.click();
      S.topic = tp.id;
      setHue(tp.hue, 'default');
      renderLevels();
      show('levels');
    });
    grid.appendChild(card);
  });

  const featured = Ladder.seriesById('nachten');
  const next = Books.upNext(featured);
  $('featured-book').querySelector('b').textContent = L(featured.title);
  $('featured-next').textContent = next ? t('bookChapter').replace('{n}', next.chapter) + ' · ' + L(next.title) : t('bookMoreShort');
  $('featured-book').onclick = () => Books.openBook(featured.id);
  Books.renderShelf();
  renderBadgeShelf();
  renderStickerShelf();
  setMode(S.mode || 'read');
  updateHUD();
  Rewards.renderToday();
}

/* de stickers die uit de winkel gekocht zijn, als plankje net als de badges */
function renderStickerShelf() {
  const shelf = $('sticker-shelf');
  shelf.innerHTML = '';
  const owned = (Store.player.owned || {}).sticker || [];
  (window.SHOP_ITEMS || []).filter(function (it) { return it.kind === 'sticker' && owned.indexOf(it.id) !== -1; })
    .forEach(function (it) {
      const d = document.createElement('div');
      d.className = 'badge';
      d.title = L(it);
      d.innerHTML = '<b>' + it.emoji + '</b> ' + L(it);
      shelf.appendChild(d);
    });
}

function renderBadgeShelf() {
  const shelf = $('badge-shelf');
  shelf.innerHTML = '';
  const owned = Store.player.badges || [];
  BADGES.forEach(function (b) {
    const d = document.createElement('div');
    const has = owned.indexOf(b.id) !== -1;
    d.className = 'badge' + (has ? '' : ' locked');
    d.title = window.LANG === 'nl' ? b.dNl : b.dEn;
    d.innerHTML = '<b>' + b.emoji + '</b> ' + (window.LANG === 'nl' ? b.nl : b.en);
    shelf.appendChild(d);
  });
}

/* =====================================================================
   5. Niveaus
   ===================================================================== */
function levelUnlocked(topic, level) {
  if (level === 1) return true;
  const best = Store.player.best || {};
  return storiesOf(topic, level - 1).some(function (s) { return best[s.id]; });
}

function renderLevels() {
  const tp = window.TOPICS.filter(function (x) { return x.id === S.topic; })[0];
  $('level-title').textContent = tp.emoji + ' ' + (window.LANG === 'nl' ? tp.nl : tp.en);

  const grid = $('level-grid');
  grid.innerHTML = '';
  const best = Store.player.best || {};
  const next = Ladder.readNext(S.topic);
  renderLadder(tp, next);

  window.LEVELS.forEach(function (lv) {
    const list = storiesOf(S.topic, lv.level);
    if (!list.length) return;
    const open = levelUnlocked(S.topic, lv.level);
    const grad = Ladder.readGraduated(S.topic, lv.level);
    const locked = grad && Ladder.lockOn();
    const bonus = levelBonus(lv.level);

    /* elk niveau kan meerdere verhalen hebben; ze krijgen allemaal een kaart */
    list.forEach(function (story, n) {
      const b = best[story.id];

      const card = document.createElement('button');
      card.className = 'level-card' + (grad ? ' graduated' : '') + (lv.level === next && open ? ' next-dip' : '');
      card.dataset.level = lv.level;
      card.dataset.story = story.id;
      const starsHtml = b ? '⭐'.repeat(b.stars) + '☆'.repeat(3 - b.stars) : lv.stars;
      card.innerHTML =
        '<span class="lc-stars">' + (grad ? '🎓' : (open ? starsHtml : '🔒')) + '</span>' +
        '<span><span class="lc-name">' + (window.LANG === 'nl' ? lv.nl : lv.en) +
          (list.length > 1 ? ' ' + (n + 1) : '') + '</span>' +
          (bonus && open && !grad ? ' <span class="lc-bonus">' + t('levelBonus').replace('{n}', bonus) + '</span>' : '') + '<br>' +
        '<span class="lc-meta">' + lv.avi + ' &middot; ' + L(story.title) + ' &middot; ' +
          story.questions.length + ' ' + t('questionsShort') + '</span><br>' +
        '<span class="lc-desc">' + (grad ? t('gradCardDesc') : (window.LANG === 'nl' ? lv.descNl : lv.descEn)) + '</span></span>' +
        '<span class="lc-right">' + (grad
          ? '<span class="lc-dip">🎓 ' + t('gradCardRight') + '</span>' + (b ? '<span class="lc-done">' + starsHtml + '</span>' : '')
          : b
            ? '<span class="lc-done">' + t('bestScore') + ' ' + b.correct + '/' + b.total + '</span>'
            : (open ? t('notYet') : t('storyLocked'))) + '</span>';

      if (!open) {
        card.style.opacity = '.55';
        card.addEventListener('click', function () { FX.toast(t('storyLocked')); Sound.wrong(); });
      } else if (locked) {
        card.addEventListener('click', function () { gradNudge(t('gradToast')); });
      } else {
        card.addEventListener('click', function () { Sound.click(); openStory(story); });
      }
      grid.appendChild(card);
    });
  });
}

/* een tik op een niveau met diploma: vriendelijk wijzen naar het volgende */
function gradNudge(msg) {
  Sound.star();
  FX.toast(msg, 3400);
  const target = $$('#screen-' + S.screen + ' .next-dip, #screen-' + S.screen + ' .level-card:not(.graduated):not(.locked-card)')
    .filter(function (c) { return c.style.opacity !== '.55'; })[0];
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  target.classList.remove('pulse');
  void target.offsetWidth;
  target.classList.add('pulse');
}

/* de leesladder boven de niveaus: 🎓 gehaald, 🎯 volgende diploma, 🔒 dicht */
function renderLadder(tp, next) {
  const box = $('level-ladder');
  if (!box) return;
  box.innerHTML = '';
  const top = Ladder.readTop(tp.id);
  const steps = document.createElement('div');
  steps.className = 'ladder-steps';
  window.LEVELS.forEach(function (lv) {
    if (!storiesOf(tp.id, lv.level).length) return;
    const grad = Ladder.readGraduated(tp.id, lv.level);
    const open = levelUnlocked(tp.id, lv.level);
    const st = document.createElement('span');
    st.className = 'ladder-step' + (grad ? ' grad' : lv.level === next ? ' here' : open ? ' open' : ' shut');
    st.innerHTML = '<b>' + (grad ? '🎓' : lv.level === next ? '🎯' : open ? (lv.level === top ? '👑' : '⭐') : '🔒') + '</b>' +
      '<small>' + (window.LANG === 'nl' ? lv.nl : lv.en) + '</small>';
    steps.appendChild(st);
  });
  box.appendChild(steps);
  const note = document.createElement('p');
  note.className = 'ladder-note';
  if (next) {
    const lv = window.LEVELS.filter(function (l) { return l.level === next; })[0];
    const need = Ladder.readStatus(tp.id, next).need;
    note.textContent = t('ladderNext').replace('{lv}', lv.stars + ' ' + (window.LANG === 'nl' ? lv.nl : lv.en)).replace('{n}', need);
  } else {
    const allGrad = window.LEVELS.every(function (lv) { return lv.level >= top || !storiesOf(tp.id, lv.level).length || Ladder.readGraduated(tp.id, lv.level); });
    note.textContent = allGrad ? t('ladderAll') : t('ladderStart');
  }
  box.appendChild(note);
}

/* =====================================================================
   6. Lezen
   ===================================================================== */
function openStory(story) {
  S.story = story;
  S.level = story.level;
  S.topic = story.topic;
  S.qi = 0;
  S.results = [];
  S.readMs = 0;
  S.usedTTS = false;
  S.usedKaraoke = false;
  S.peeked = false;
  S.helpUsed = false;
  S.wordsTapped = {};
  S.readStart = Date.now();
  S.storyStart = Date.now();
  S.coinsBefore = Store.player.coins || 0;

  const tp = window.TOPICS.filter(function (x) { return x.id === story.topic; })[0];
  setHue(tp ? tp.hue : 255, story.scene);
  renderStory();
  show('read');
  Store.log('story_start', {
    session: S.sessionId, story: story.id, topic: story.topic,
    level: story.level, title: L(story.title), lang: window.LANG
  });
}

function wordCount(story) {
  return L(story.text).join(' ').split(/\s+/).filter(Boolean).length;
}

function renderStory() {
  const st = S.story;
  const lv = window.LEVELS.filter(function (l) { return l.level === st.level; })[0];
  $('story-emoji').textContent = st.emoji;
  $('story-title').textContent = L(st.title);
  $('story-meta').textContent = (st.series
    ? t('bookChapterOf').replace('{n}', st.chapter).replace('{total}', Ladder.chapters(Ladder.seriesById(st.series)).length) +
      ' · ' + Books.gradeLabel(st.level) + ' · ' + lv.avi
    : lv.avi + ' · ' + (window.LANG === 'nl' ? lv.nl : lv.en)) +
    ' · ' + wordCount(st) + ' ' + t('words');

  /* hoofdstuk 2 en 3: eerst even terugblikken op wat er eerder gebeurde */
  const recap = $('story-recap');
  if (st.recap) {
    recap.innerHTML = '<b>📜 ' + t('bookRecapHead') + '</b> ' + escHtml(L(st.recap));
    recap.classList.remove('hidden');
  } else {
    recap.innerHTML = '';
    recap.classList.add('hidden');
  }

  /* tekst in woorden opdelen, zodat meelezen kan markeren */
  const box = $('story-text');
  box.innerHTML = '';
  const keywords = (st.words || []).map(function (w) { return L(w).toLowerCase(); });

  L(st.text).forEach(function (para) {
    const p = document.createElement('p');
    para.split(/(\s+)/).forEach(function (chunk) {
      if (/^\s+$/.test(chunk)) { p.appendChild(document.createTextNode(chunk)); return; }
      const span = document.createElement('span');
      span.className = 'w';
      const bare = chunk.toLowerCase().replace(/[^a-zà-ÿ'-]/g, '');
      if (keywords.indexOf(bare) !== -1) span.classList.add('kw');
      span.textContent = chunk;
      p.appendChild(span);
    });
    p.addEventListener('mouseenter', function () {
      if (S.ruler) { $$('#story-text p').forEach(function (x) { x.classList.remove('focus'); }); p.classList.add('focus'); }
    });
    box.appendChild(p);
  });

  /* moeilijke woorden onderaan */
  const help = $('word-help');
  help.innerHTML = '';
  (st.words || []).forEach(function (w) {
    const c = document.createElement('button');
    c.className = 'chip-word';
    c.innerHTML = '📌 ' + L(w) + '<small>' + (window.LANG === 'nl' ? w.defNl : w.defEn) + '</small>';
    c.addEventListener('click', function () {
      Sound.click();
      Speech.speak(L(w), window.LANG, 0.8);
      Store.log('word_help', { session: S.sessionId, story: st.id, word: w.nl });
      /* één keer per woord per verhaal meetellen voor de dagopdracht */
      if (!S.wordsTapped[w.nl]) { S.wordsTapped[w.nl] = true; Rewards.track('wordHelp'); }
    });
    help.appendChild(c);
  });

  speakLabel(Speech.speaking());
  updateReadTimer();
}

function updateReadTimer() {
  const ms = Date.now() - S.readStart;
  const m = Math.floor(ms / 60000), s = Math.floor(ms % 60000 / 1000);
  $$('#read-timer span')[0].textContent = m + ':' + String(s).padStart(2, '0');
}

/* ---- voorlezen ---- */
function speakLabel(on) {
  const span = $$('#btn-speak span')[0];
  if (span) span.textContent = on ? t('stopAloud') : t('readAloud');
  $('btn-speak').classList.toggle('on', on);
}

function toggleSpeak() {
  if (Speech.speaking()) {
    Speech.stop();
    speakLabel(false);
    return;
  }
  if (!Speech.available()) { FX.toast(t('noSpeech')); return; }
  S.usedTTS = true;
  speakLabel(true);
  const text = L(S.story.text).join(' ');
  Speech.speak(text, window.LANG, 0.88, function () { speakLabel(false); });
  Store.log('tts', { session: S.sessionId, story: S.story.id, lang: window.LANG });
}

/* ---- meelezen: markeert woord voor woord ---- */
function toggleKaraoke() {
  if (S.karaokeTimer) { stopKaraoke(); return; }
  S.usedKaraoke = true;
  $('btn-karaoke').classList.add('on');
  const words = $$('#story-text .w');
  let i = 0;
  const speed = 60000 / 125;   /* ongeveer 125 woorden per minuut */
  S.karaokeTimer = setInterval(function () {
    words.forEach(function (w) { w.classList.remove('lit'); });
    if (i >= words.length) { stopKaraoke(); return; }
    words[i].classList.add('lit');
    if (i % 8 === 0) words[i].scrollIntoView({ block: 'center', behavior: 'smooth' });
    i++;
  }, speed);
  Store.log('karaoke', { session: S.sessionId, story: S.story.id });
}
function stopKaraoke() {
  if (S.karaokeTimer) { clearInterval(S.karaokeTimer); S.karaokeTimer = null; }
  $$('#story-text .w').forEach(function (w) { w.classList.remove('lit'); });
  const b = $('btn-karaoke'); if (b) b.classList.remove('on');
}

/* ---- leeshulpmiddelen ---- */
function cycleFont() {
  S.fontStep = (S.fontStep + 1) % 3;
  const sizes = ['1.16rem', '1.36rem', '1.6rem'];
  const lh = ['1.95', '2.1', '2.2'];
  document.documentElement.style.setProperty('--story-size', sizes[S.fontStep]);
  document.documentElement.style.setProperty('--story-lh', lh[S.fontStep]);
  $('btn-font').classList.toggle('on', S.fontStep > 0);
  Sound.click();
}
function toggleRuler() {
  S.ruler = !S.ruler;
  document.body.classList.toggle('ruler', S.ruler);
  $('btn-ruler').classList.toggle('on', S.ruler);
  Sound.click();
}
function toggleEasyFont() {
  S.easyFont = !S.easyFont;
  document.documentElement.style.setProperty('--story-font',
    S.easyFont ? '"Comic Sans MS", "Trebuchet MS", Verdana, sans-serif' : 'var(--font-body)');
  document.documentElement.style.setProperty('--story-spacing', S.easyFont ? '0.045em' : '0px');
  $('btn-easyfont').classList.toggle('on', S.easyFont);
  Sound.click();
}

function doneReading() {
  stopKaraoke();
  Speech.stop();
  S.readMs = Date.now() - S.readStart;
  const words = wordCount(S.story);
  const mins = S.readMs / 60000;
  const raw = mins > 0 ? Math.round(words / mins) : 0;

  /* Boven de 350 woorden per minuut is er niet gelezen maar doorgeklikt.
     Dat loggen we apart, zodat het gemiddelde leestempo eerlijk blijft
     en de ouder ziet hoe vaak er doorgeklikt is. */
  const skimmed = S.readMs < 5000 || raw > MAX_WPM;
  const wpm = skimmed ? 0 : raw;
  S.lastWpm = wpm;

  Store.log('read_done', {
    session: S.sessionId, story: S.story.id, topic: S.topic, level: S.level,
    readMs: S.readMs, words: words, wpm: wpm, skimmed: skimmed,
    tts: S.usedTTS, karaoke: S.usedKaraoke, lang: window.LANG
  });

  if (!skimmed) Rewards.track('readMin', S.readMs / 60000);
  Sound.click();
  startQuiz();
}

/* =====================================================================
   7. Vragen
   ===================================================================== */
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}

/* Elke vraag krijgt één keer een geschudde weergave, zodat wisselen van
   taal of het lezen van de uitleg de volgorde niet verandert. */
function buildViews() {
  S.views = S.story.questions.map(function (q) {
    /* bewijszinnen blijven in de volgorde van de tekst staan */
    if (q.type === 'find') {
      return { opts: q.options.map(function (o, i) { return { o: o, i: i }; }) };
    }
    if (q.type === 'mc' || q.type === 'gap' || q.type === 'multi') {
      return { opts: shuffle(q.options.map(function (o, i) { return { o: o, i: i }; })) };
    }
    if (q.type === 'order') {
      return { items: shuffle(q.items.map(function (o, i) { return { o: o, i: i }; })) };
    }
    if (q.type === 'sort') {
      return { items: shuffle(q.items.map(function (o, i) { return { o: o, i: i }; })) };
    }
    if (q.type === 'match') {
      return {
        left: shuffle(q.pairs.map(function (p, i) { return { p: p, i: i }; })),
        right: shuffle(q.pairs.map(function (p, i) { return { p: p, i: i }; }))
      };
    }
    return {};
  });
}

function startQuiz() {
  S.qi = 0;
  S.results = [];
  buildViews();
  show('quiz');
  FX.say(I18N.greet[window.LANG], 'happy');
  setTimeout(function () { FX.hush(); }, 3200);
  renderQuestion();
}

function currentQ() { return S.story.questions[S.qi]; }

function renderProgress() {
  const box = $('q-progress');
  box.innerHTML = '';
  S.story.questions.forEach(function (q, i) {
    const d = document.createElement('i');
    d.className = 'q-dot' + (i === S.qi ? ' now' : '') +
      (S.results[i] === true ? ' ok' : S.results[i] === false ? ' no' : '');
    box.appendChild(d);
  });
}

function renderQuestion() {
  const q = currentQ();
  const v = S.views[S.qi];

  S.selected = null;
  S.orderPick = [];
  S.multiPick = [];
  S.sortPick = null;
  S.matchSel = null;
  S.matchLeftDone = 0;
  S.matchWrong = 0;
  S.checked = false;
  S.hintUsed = false;
  S.jokerUsed = false;
  S.qStart = Date.now();

  renderProgress();
  const sk = window.SKILLS[q.skill];
  $('q-skill').textContent = sk.emoji + ' ' + (window.LANG === 'nl' ? sk.nl : sk.en) +
    ' · ' + t('question') + ' ' + (S.qi + 1) + ' ' + t('of') + ' ' + S.story.questions.length;

  const fb = $('q-feedback');
  fb.className = 'q-feedback';
  fb.innerHTML = '';
  $('btn-check').classList.remove('hidden');
  $('btn-next').classList.add('hidden');
  $('btn-hint').classList.toggle('hidden', q.type === 'match');
  $('btn-joker').classList.toggle('hidden',
    !jokerFitsType(q.type) || !((Store.player.tools || {}).jokers > 0));
  $('btn-check').textContent = t('check');
  $('btn-next').textContent = (S.qi === S.story.questions.length - 1) ? t('finishStory') : t('next');

  const body = $('q-body');
  body.innerHTML = '';

  if (q.type === 'mc') { $('q-text').textContent = L(q.q); renderChoices(body, v.opts); }
  else if (q.type === 'gap') { renderGap(body, q, v); }
  else if (q.type === 'tf') { $('q-text').textContent = L(q.q); renderTF(body); }
  else if (q.type === 'order') { $('q-text').textContent = L(q.q); renderOrder(body, v); }
  else if (q.type === 'match') { $('q-text').textContent = L(q.q); renderMatch(body, q, v); }
  else if (q.type === 'multi') { $('q-text').textContent = L(q.q); renderMulti(body, q, v); }
  else if (q.type === 'sort') { $('q-text').textContent = L(q.q); renderSort(body, q, v); }
  else if (q.type === 'find') { $('q-text').textContent = L(q.q); renderFind(body, v); }
}

/* ---- zoek het bewijs: tik de zin uit de tekst aan die het antwoord
   bewijst (groep 8 / doorstroomtoets). Werkt verder precies als meerkeuze. ---- */
function renderFind(body, v) {
  const hint = document.createElement('p');
  hint.className = 'order-hint';
  hint.textContent = t('findHint');
  body.appendChild(hint);
  const wrap = document.createElement('div');
  wrap.className = 'q-body find-list';
  body.appendChild(wrap);
  v.opts.forEach(function (item, n) {
    const b = document.createElement('button');
    b.className = 'opt find-opt';
    b.dataset.orig = item.i;
    b.innerHTML = '<span class="key">' + (n + 1) + '</span><span class="find-quote">' + escHtml(L(item.o)) + '</span>';
    b.addEventListener('click', function () {
      if (S.checked) return;
      Sound.click();
      $$('#q-body .opt').forEach(function (x) { x.classList.remove('sel'); });
      b.classList.add('sel');
      S.selected = item.i;
    });
    wrap.appendChild(b);
  });
}

function renderChoices(body, opts) {
  opts.forEach(function (item, n) {
    const b = document.createElement('button');
    b.className = 'opt';
    b.dataset.orig = item.i;
    b.innerHTML = '<span class="key">' + (n + 1) + '</span><span>' + L(item.o) + '</span>';
    b.addEventListener('click', function () {
      if (S.checked) return;
      Sound.click();
      $$('#q-body .opt').forEach(function (x) { x.classList.remove('sel'); });
      b.classList.add('sel');
      S.selected = item.i;
    });
    body.appendChild(b);
  });
}

function renderGap(body, q, v) {
  $('q-text').textContent = window.LANG === 'nl' ? 'Vul het goede woord in:' : 'Fill in the right words:';
  const sent = document.createElement('div');
  sent.className = 'gap-sentence';
  sent.innerHTML = L(q.q).replace('___', '<span class="blank" id="the-blank">?</span>');
  body.appendChild(sent);
  const wrap = document.createElement('div');
  wrap.className = 'q-body';
  body.appendChild(wrap);
  v.opts.forEach(function (item, n) {
    const b = document.createElement('button');
    b.className = 'opt';
    b.dataset.orig = item.i;
    b.innerHTML = '<span class="key">' + (n + 1) + '</span><span>' + L(item.o) + '</span>';
    b.addEventListener('click', function () {
      if (S.checked) return;
      Sound.click();
      $$('#q-body .opt').forEach(function (x) { x.classList.remove('sel'); });
      b.classList.add('sel');
      S.selected = item.i;
      const blank = $('the-blank');
      if (blank) blank.textContent = L(item.o);
    });
    wrap.appendChild(b);
  });
}

function renderTF(body) {
  const row = document.createElement('div');
  row.className = 'tf-row';
  [[true, '✅ ' + t('trueLabel')], [false, '❌ ' + t('falseLabel')]].forEach(function (pair) {
    const b = document.createElement('button');
    b.className = 'tf-btn';
    b.textContent = pair[1];
    b.dataset.val = pair[0] ? '1' : '0';
    b.addEventListener('click', function () {
      if (S.checked) return;
      Sound.click();
      $$('#q-body .tf-btn').forEach(function (x) { x.classList.remove('sel'); });
      b.classList.add('sel');
      S.selected = pair[0];
    });
    row.appendChild(b);
  });
  body.appendChild(row);
}

function renderOrder(body, v) {
  const hint = document.createElement('p');
  hint.className = 'order-hint';
  hint.textContent = t('orderHint');
  body.appendChild(hint);

  const slots = document.createElement('div');
  slots.className = 'order-slots';
  slots.id = 'order-slots';
  body.appendChild(slots);

  const pool = document.createElement('div');
  pool.className = 'order-pool';
  pool.id = 'order-pool';
  body.appendChild(pool);

  v.items.forEach(function (item, n) {
    const b = document.createElement('button');
    b.className = 'order-item';
    b.dataset.orig = item.i;
    b.innerHTML = '<span class="num">+</span><span>' + L(item.o) + '</span>';
    b.addEventListener('click', function () {
      if (S.checked || b.classList.contains('picked')) return;
      Sound.click();
      b.classList.add('picked');
      S.orderPick.push(item.i);
      drawSlots();
    });
    pool.appendChild(b);
  });
  drawSlots();
}

function drawSlots() {
  const q = currentQ();
  const v = S.views[S.qi];
  const slots = $('order-slots');
  if (!slots) return;
  slots.innerHTML = '';
  if (!S.orderPick.length) {
    const p = document.createElement('div');
    p.className = 'order-hint';
    p.style.margin = '0';
    p.textContent = window.LANG === 'nl' ? '⬇ Hier komt jouw volgorde' : '⬇ Your order appears here';
    slots.appendChild(p);
  }
  S.orderPick.forEach(function (origIdx, pos) {
    const item = v.items.filter(function (x) { return x.i === origIdx; })[0];
    const d = document.createElement('button');
    d.className = 'order-slot';
    d.innerHTML = '<span class="num">' + (pos + 1) + '</span><span>' + L(item.o) + '</span>';
    d.title = t('orderUndo');
    d.addEventListener('click', function () {
      if (S.checked) return;
      Sound.click();
      S.orderPick.splice(pos, 1);
      $$('#order-pool .order-item').forEach(function (b) {
        if (parseInt(b.dataset.orig, 10) === origIdx) b.classList.remove('picked');
      });
      drawSlots();
    });
    slots.appendChild(d);
  });
  if (S.orderPick.length === q.answer.length) S.selected = S.orderPick.slice();
  else S.selected = null;
}

function renderMatch(body, q, v) {
  const hint = document.createElement('p');
  hint.className = 'order-hint';
  hint.textContent = t('matchHint');
  body.appendChild(hint);

  const grid = document.createElement('div');
  grid.className = 'match-grid';
  const colL = document.createElement('div'); colL.className = 'match-col';
  const colR = document.createElement('div'); colR.className = 'match-col';
  grid.appendChild(colL); grid.appendChild(colR);
  body.appendChild(grid);

  v.left.forEach(function (item) {
    const b = document.createElement('button');
    b.className = 'match-item';
    b.dataset.pair = item.i;
    b.textContent = L(item.p.word);
    b.addEventListener('click', function () {
      if (S.checked) return;
      Sound.click();
      $$('#q-body .match-col:first-child .match-item').forEach(function (x) { x.classList.remove('sel'); });
      b.classList.add('sel');
      S.matchSel = item.i;
    });
    colL.appendChild(b);
  });

  v.right.forEach(function (item) {
    const b = document.createElement('button');
    b.className = 'match-item';
    b.dataset.pair = item.i;
    b.textContent = L(item.p.meaning);
    b.addEventListener('click', function () {
      if (S.checked || S.matchSel === null) return;
      if (S.matchSel === item.i) {
        Sound.correct();
        b.classList.add('done');
        $$('#q-body .match-col:first-child .match-item').forEach(function (x) {
          if (parseInt(x.dataset.pair, 10) === item.i) { x.classList.add('done'); x.classList.remove('sel'); }
        });
        S.matchSel = null;
        S.matchLeftDone++;
        if (S.matchLeftDone === q.pairs.length) {
          S.selected = true;
          setTimeout(checkAnswer, 350);
        }
      } else {
        Sound.wrong();
        S.matchWrong++;
        b.classList.add('wrong');
        setTimeout(function () { b.classList.remove('wrong'); }, 420);
      }
    });
    colR.appendChild(b);
  });

  /* de koppelvraag controleert zichzelf */
  $('btn-check').classList.add('hidden');
}

/* ---- meerdere antwoorden goed (komt zo in de Cito-toets voor) ---- */
function renderMulti(body, q, v) {
  const need = q.answer.length;
  const hint = document.createElement('p');
  hint.className = 'order-hint';
  hint.textContent = t('multiHint').replace('{n}', need);
  body.appendChild(hint);

  const wrap = document.createElement('div');
  wrap.className = 'q-body';
  body.appendChild(wrap);

  v.opts.forEach(function (item, n) {
    const b = document.createElement('button');
    b.className = 'opt multi';
    b.dataset.orig = item.i;
    b.innerHTML = '<span class="key">' + (n + 1) + '</span><span class="box">☐</span><span>' + L(item.o) + '</span>';
    b.addEventListener('click', function () {
      if (S.checked) return;
      Sound.click();
      const at = S.multiPick.indexOf(item.i);
      if (at === -1) S.multiPick.push(item.i); else S.multiPick.splice(at, 1);
      b.classList.toggle('sel', at === -1);
      $$('.box', b)[0].textContent = at === -1 ? '☑' : '☐';
      /* pas als er genoeg aangekruist is, telt het antwoord als gegeven */
      S.selected = S.multiPick.length ? S.multiPick.slice() : null;
    });
    wrap.appendChild(b);
  });
}

/* ---- sorteren in twee bakken (feit/mening, oorzaak/gevolg, ...) ---- */
function renderSort(body, q, v) {
  const hint = document.createElement('p');
  hint.className = 'order-hint';
  hint.textContent = t('sortHint');
  body.appendChild(hint);

  S.sortPick = v.items.map(function () { return null; });

  const list = document.createElement('div');
  list.className = 'sort-list';
  body.appendChild(list);

  v.items.forEach(function (item, n) {
    const row = document.createElement('div');
    row.className = 'sort-row';
    row.dataset.orig = item.i;

    const label = document.createElement('span');
    label.className = 'sort-text';
    label.textContent = L(item.o);
    row.appendChild(label);

    const bins = document.createElement('span');
    bins.className = 'sort-bins';
    q.bins.forEach(function (bin, bi) {
      const b = document.createElement('button');
      b.className = 'sort-bin';
      b.textContent = L(bin);
      b.addEventListener('click', function () {
        if (S.checked) return;
        Sound.click();
        $$('.sort-bin', bins).forEach(function (x) { x.classList.remove('sel'); });
        b.classList.add('sel');
        S.sortPick[n] = bi;
        S.selected = S.sortPick.indexOf(null) === -1 ? S.sortPick.slice() : null;
      });
      bins.appendChild(b);
    });
    row.appendChild(bins);
    list.appendChild(row);
  });
}

/* ---- hint ---- */
function useHint() {
  const q = currentQ();
  if (S.checked) return;
  S.hintUsed = true;
  S.helpUsed = true;
  Sound.click();
  const sk = window.SKILLS[q.skill];
  FX.say(window.LANG === 'nl' ? sk.tipNl : sk.tipEn, 'happy');
  setTimeout(function () { FX.hush(); }, 6000);

  /* bij meerkeuze verdwijnt één fout antwoord */
  if (q.type === 'mc' || q.type === 'gap' || q.type === 'multi' || q.type === 'find') {
    const isAnswer = function (i) {
      return q.type === 'multi' ? q.answer.indexOf(i) !== -1 : i === q.answer;
    };
    const wrong = $$('#q-body .opt').filter(function (b) {
      return !isAnswer(parseInt(b.dataset.orig, 10)) && b.style.opacity !== '.25';
    });
    if (wrong.length > 1) {
      const kill = wrong[Math.floor(Math.random() * wrong.length)];
      kill.style.opacity = '.25';
      kill.style.pointerEvents = 'none';
    }
  }
  /* bij sorteren wordt één regel alvast goed gezet */
  if (q.type === 'sort') {
    const v = S.views[S.qi];
    for (let n = 0; n < v.items.length; n++) {
      if (S.sortPick[n] === v.items[n].o.bin) continue;
      const row = $$('#q-body .sort-row')[n];
      const btns = $$('.sort-bin', row);
      btns.forEach(function (x) { x.classList.remove('sel'); });
      btns[v.items[n].o.bin].classList.add('sel');
      row.classList.add('hinted');
      S.sortPick[n] = v.items[n].o.bin;
      S.selected = S.sortPick.indexOf(null) === -1 ? S.sortPick.slice() : null;
      break;
    }
  }
  Store.log('hint', { session: S.sessionId, story: S.story.id, qId: q.id, skill: q.skill });
}

/* ---- tekst terugkijken tijdens de vragen ---- */
function togglePeek() {
  const panel = $('peek-panel');
  const opening = panel.classList.contains('hidden');
  if (opening) {
    S.peeked = true;
    $('peek-text').innerHTML = '<h3>' + L(S.story.title) + '</h3>' +
      L(S.story.text).map(function (p) { return '<p>' + p + '</p>'; }).join('');
    Store.log('peek', { session: S.sessionId, story: S.story.id, qId: currentQ().id });
  }
  panel.classList.toggle('hidden');
  Sound.click();
}

/* ---- nakijken ---- */
function answerText(q, val) {
  if (q.type === 'tf') return val === true ? t('trueLabel') : val === false ? t('falseLabel') : '-';
  if (q.type === 'mc' || q.type === 'gap' || q.type === 'find') return (val === null || val === undefined) ? '-' : L(q.options[val]);
  if (q.type === 'multi') {
    if (!Array.isArray(val)) return '-';
    return val.slice().sort(function (a, b) { return a - b; })
      .map(function (i) { return L(q.options[i]); }).join(' + ');
  }
  if (q.type === 'order') return Array.isArray(val) ? val.map(function (i) { return i + 1; }).join('-') : '-';
  if (q.type === 'sort') {
    if (!Array.isArray(val)) return '-';
    const v = S.views[S.qi];
    return val.map(function (bin, n) {
      return L(v.items[n].o).slice(0, 18) + '=' + L(q.bins[bin]);
    }).join(' | ');
  }
  if (q.type === 'match') return window.LANG === 'nl' ? 'gekoppeld' : 'matched';
  return String(val);
}

/* wat had het moeten zijn? (gaat mee in het logboek voor de ouder) */
function expectedText(q) {
  if (q.type === 'sort') {
    return q.items.map(function (it) {
      return L(it).slice(0, 18) + '=' + L(q.bins[it.bin]);
    }).join(' | ');
  }
  return answerText(q, q.answer);
}

function isCorrect(q, val) {
  if (q.type === 'tf') return val === q.answer;
  if (q.type === 'mc' || q.type === 'gap' || q.type === 'find') return val === q.answer;
  if (q.type === 'multi') {
    if (!Array.isArray(val) || val.length !== q.answer.length) return false;
    const a = val.slice().sort(function (x, y) { return x - y; });
    const b = q.answer.slice().sort(function (x, y) { return x - y; });
    return a.every(function (x, i) { return x === b[i]; });
  }
  if (q.type === 'order') {
    if (!Array.isArray(val) || val.length !== q.answer.length) return false;
    return val.every(function (x, i) { return x === q.answer[i]; });
  }
  if (q.type === 'sort') {
    if (!Array.isArray(val)) return false;
    const v = S.views[S.qi];
    return val.every(function (bin, n) { return bin === v.items[n].o.bin; });
  }
  if (q.type === 'match') return S.matchWrong === 0;
  return false;
}

/* Zet de vraag terug zoals de speler hem had staan. Nodig als er van taal
   gewisseld wordt: dan wordt het scherm opnieuw getekend, maar de keuze en
   het nakijkresultaat moeten blijven staan. */
function reRenderQuestion() {
  const q = currentQ();
  const keep = {
    checked: S.checked, selected: S.selected, hintUsed: S.hintUsed, jokerUsed: S.jokerUsed, qStart: S.qStart,
    orderPick: S.orderPick.slice(), multiPick: S.multiPick.slice(),
    sortPick: S.sortPick ? S.sortPick.slice() : null,
    matchWrong: S.matchWrong, matchLeftDone: S.matchLeftDone
  };
  renderQuestion();
  if (!keep.checked) return;

  Object.assign(S, keep);

  /* de gemaakte keuzes weer zichtbaar maken in de nieuwe taal */
  if (q.type === 'mc' || q.type === 'gap' || q.type === 'find') {
    const b = $$('#q-body .opt').filter(function (x) { return parseInt(x.dataset.orig, 10) === S.selected; })[0];
    if (b) {
      b.classList.add('sel');
      const blank = $('the-blank');
      if (blank) blank.textContent = L(q.options[S.selected]);
    }
  } else if (q.type === 'multi') {
    $$('#q-body .opt').forEach(function (x) {
      if (S.multiPick.indexOf(parseInt(x.dataset.orig, 10)) === -1) return;
      x.classList.add('sel');
      const box = $$('.box', x)[0];
      if (box) box.textContent = '☑';
    });
  } else if (q.type === 'tf') {
    $$('#q-body .tf-btn').forEach(function (x) {
      if ((x.dataset.val === '1') === S.selected) x.classList.add('sel');
    });
  } else if (q.type === 'order') {
    $$('#order-pool .order-item').forEach(function (x) {
      if (S.orderPick.indexOf(parseInt(x.dataset.orig, 10)) !== -1) x.classList.add('picked');
    });
    drawSlots();
    S.selected = keep.selected;
  } else if (q.type === 'sort') {
    $$('#q-body .sort-row').forEach(function (row, n) {
      const bin = S.sortPick[n];
      if (bin === null || bin === undefined) return;
      $$('.sort-bin', row)[bin].classList.add('sel');
    });
  } else if (q.type === 'match') {
    $$('#q-body .match-item').forEach(function (x) { x.classList.add('done'); });
  }

  markAnswer(q);
  showVerdict(q, S.results[S.qi]);
}

/* de kleuren en vinkjes na het nakijken */
function markAnswer(q) {
  if (q.type === 'mc' || q.type === 'gap' || q.type === 'find') {
    $$('#q-body .opt').forEach(function (b) {
      const orig = parseInt(b.dataset.orig, 10);
      if (orig === q.answer) b.classList.add('ok');
      else if (orig === S.selected) b.classList.add('no');
      b.style.pointerEvents = 'none';
    });
  } else if (q.type === 'tf') {
    $$('#q-body .tf-btn').forEach(function (b) {
      const val = b.dataset.val === '1';
      if (val === q.answer) b.classList.add('ok');
      else if (val === S.selected) b.classList.add('no');
      b.style.pointerEvents = 'none';
    });
  } else if (q.type === 'order') {
    $$('#order-slots .order-slot').forEach(function (d, i) {
      d.classList.add(S.orderPick[i] === q.answer[i] ? 'ok' : 'no');
    });
  } else if (q.type === 'multi') {
    $$('#q-body .opt').forEach(function (b) {
      const orig = parseInt(b.dataset.orig, 10);
      const should = q.answer.indexOf(orig) !== -1;
      const picked = S.multiPick.indexOf(orig) !== -1;
      if (should) b.classList.add('ok');
      else if (picked) b.classList.add('no');
      b.style.pointerEvents = 'none';
    });
  } else if (q.type === 'sort') {
    const v = S.views[S.qi];
    $$('#q-body .sort-row').forEach(function (row, n) {
      row.classList.add(S.sortPick[n] === v.items[n].o.bin ? 'ok' : 'no');
      $$('.sort-bin', row).forEach(function (x) { x.style.pointerEvents = 'none'; });
    });
  }
}

/* de uitleg onder de vraag en de knoppen die daarbij horen */
function showVerdict(q, ok) {
  const fb = $('q-feedback');
  fb.className = 'q-feedback show ' + (ok ? 'good' : 'bad');
  fb.innerHTML = '<b>' + (ok ? '✅ ' + t('correct') : '❌ ' + t('wrong')) + '</b>' + L(q.explain);
  if (S.jokerUsed) fb.innerHTML += '<p class="sp-answer">🃏 ' + t('jokerUsedNote') + '</p>';

  $('btn-check').classList.add('hidden');
  $('btn-hint').classList.add('hidden');
  $('btn-joker').classList.add('hidden');
  $('btn-next').classList.remove('hidden');
  renderProgress();
}

/* ---- joker: verklap het goede antwoord, tegen een lagere beloning ---- */
function jokerFitsType(type) {
  return ['mc', 'gap', 'tf', 'multi', 'find'].indexOf(type) !== -1;
}
function useJoker() {
  const q = currentQ();
  if (!q || S.checked || !jokerFitsType(q.type)) return;
  const p = Store.player;
  if (!p.tools) p.tools = { jokers: 0 };
  if (!(p.tools.jokers > 0)) return;
  p.tools.jokers--;
  Store.save();
  Sound.click();
  S.jokerUsed = true;
  S.helpUsed = true;
  if (q.type === 'tf') {
    const b = $$('.tf-btn[data-val="' + (q.answer ? '1' : '0') + '"]')[0];
    if (b) b.click();
  } else if (q.type === 'multi') {
    const need = {};
    q.answer.forEach(function (i) { need[i] = true; });
    $$('#q-body .opt').forEach(function (b) {
      const orig = parseInt(b.dataset.orig, 10);
      if (!!need[orig] !== b.classList.contains('sel')) b.click();
    });
  } else {
    const b = $$('#q-body .opt[data-orig="' + q.answer + '"]')[0];
    if (b) b.click();
  }
  $('btn-joker').classList.add('hidden');
}

function checkAnswer() {
  if (S.checked) return;
  const q = currentQ();
  if (S.selected === null || S.selected === undefined) { FX.toast(t('chooseFirst')); Sound.wrong(); return; }

  S.checked = true;
  const ok = isCorrect(q, S.selected);
  const ms = Date.now() - S.qStart;
  S.results[S.qi] = ok;

  markAnswer(q);

  /* punten en reeks */
  if (ok) {
    if (S.jokerUsed) {
      addXP(2);
    } else {
      S.streak++;
      const bonus = Math.min(S.streak, 5) * 2;
      addXP((S.hintUsed ? 6 : 10) + bonus);
      FX.burst(S.streak >= 3 ? 60 : 26);
      if ([3, 5, 10, 15, 20].indexOf(S.streak) !== -1) FX.combo(S.streak);
    }
    Sound.correct();
    FX.say(tRandom('praise'), 'happy');
    Rewards.track('correct');
  } else {
    S.streak = 0;
    Sound.wrong();
    FX.say(tRandom('comfort'), 'sad');
  }
  updateHUD();

  showVerdict(q, ok);

  Store.log('answer', {
    session: S.sessionId, story: S.story.id, topic: S.topic, level: S.level,
    qId: q.id, qType: q.type, skill: q.skill, correct: ok,
    given: answerText(q, S.selected), expected: expectedText(q),
    qText: L(q.q), ms: ms, hint: S.hintUsed, joker: S.jokerUsed, peek: S.peeked, lang: window.LANG
  });
}

function nextQuestion() {
  FX.hush();
  Sound.click();
  if (S.qi < S.story.questions.length - 1) { S.qi++; renderQuestion(); }
  else finishStory();
}

/* =====================================================================
   8. Resultaat
   ===================================================================== */
function finishStory() {
  const total = S.story.questions.length;
  const correct = S.results.filter(Boolean).length;
  const ratio = correct / total;
  const stars = ratio === 1 ? 3 : ratio >= 0.7 ? 2 : ratio >= 0.4 ? 1 : 0;
  const totalMs = Date.now() - S.storyStart;
  const wpm = S.lastWpm || 0;

  /* hoger niveau = meer XP en een muntje extra: doorgaan loont */
  const bonus = stars >= 1 ? levelBonus(S.level) : 0;
  const xpGain = stars * 15 + correct * 2 + bonus;
  addXP(xpGain);
  addCoins(stars * 4 + (stars >= 1 ? Math.floor((S.level - 1) / 2) : 0), 'story:' + S.story.id);
  const coinsGain = (Store.player.coins || 0) - (S.coinsBefore || 0);

  /* beste score bewaren */
  const p = Store.player;
  if (!p.best) p.best = {};
  const prev = p.best[S.story.id];
  if (!prev || correct > prev.correct) {
    p.best[S.story.id] = { stars: stars, correct: correct, total: total, wpm: wpm, at: Date.now() };
  }
  Store.save();

  /* beloningen: dagreeks, dagopdrachten en een cadeau voor de eerste
     keer drie sterren bij dit verhaal */
  Rewards.markPlayedToday();
  Rewards.track('story');
  Rewards.track('world', 1, S.topic);
  if (stars === 3) Rewards.track('perfect');
  if (!S.helpUsed && stars >= 1) Rewards.track('nohint');
  if (stars === 3 && !(prev && prev.stars === 3)) Rewards.grantChest('star');
  /* speelkaartjes en eten voor de leesdraak: alleen voor echt lezen */
  const earned = stars >= 1 ? Rewards.earn('story') : { tickets: 0 };
  if (prev && correct > prev.correct) FX.toast('📈 ' + t('improved').replace('{a}', prev.correct).replace('{b}', correct), 3000);

  Store.log('story_done', {
    session: S.sessionId, story: S.story.id, topic: S.topic, level: S.level,
    correct: correct, total: total, stars: stars, xp: xpGain,
    totalMs: totalMs, readMs: S.readMs, wpm: wpm, lang: window.LANG
  });

  /* een diploma voor dit niveau (of voor het hele boek)? */
  const diplomas = Ladder.checkStory(S.story);
  if (diplomas.some(function (k) { return k.indexOf('book:') === 0; })) Rewards.grantChest('book');
  else if (diplomas.length) Rewards.grantChest('diploma');
  const newBadges = checkBadges({ perfect: ratio === 1, level: S.level, stars: stars, wpm: wpm });

  S.lastResult = { correct: correct, total: total, stars: stars, xp: xpGain, bonus: bonus, coins: coinsGain, tickets: earned.tickets, wpm: wpm, totalMs: totalMs, badges: newBadges, diplomas: diplomas };
  S.lastResult.fact = Rewards.factFor(S.topic);
  renderResult();
  show('result');

  if (stars === 3) { FX.burst(200); Sound.finish(); }
  else if (stars >= 1) { FX.burst(90); Sound.star(); }
  Ladder.present(diplomas);
}

function renderResult() {
  const r = S.lastResult;
  const box = $('result-stars');
  box.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const s = document.createElement('span');
    s.textContent = i < r.stars ? '⭐' : '☆';
    s.style.animationDelay = (i * 0.22) + 's';
    box.appendChild(s);
    if (i < r.stars) setTimeout(function () { Sound.star(); }, 300 + i * 220);
  }
  $('rt-correct').textContent = r.correct + '/' + r.total;
  FX.countUp($('rt-xp'), r.xp, '+');
  FX.countUp($('rt-coins'), r.coins || 0, '+');
  $('rt-tickets').textContent = '+' + (r.tickets || 0);
  $('rt-wpm').textContent = r.wpm || '–';
  const m = Math.floor(r.totalMs / 60000), s = Math.floor(r.totalMs % 60000 / 1000);
  $('rt-time').textContent = m + ':' + String(s).padStart(2, '0');

  renderResultTexts();
}

/* alles met tekst op het resultaatscherm, zodat een taalwissel het
   hele scherm vertaalt zonder de sterren en het geluid opnieuw af te spelen */
function renderResultTexts() {
  const r = S.lastResult;
  if (!r) return;
  $('result-title').textContent = t('res' + r.stars);
  $('result-sub').textContent = t('res' + r.stars + 'sub');
  $('btn-again').textContent = t('tryAgain');
  $('btn-bonus').textContent = t('bonusRound');
  /* een niveau met diploma speel je niet nog eens: dan liever verder */
  $('btn-again').classList.toggle('hidden', Ladder.storyLocked(S.story));
  const nextCh = S.story.series ? Books.nextChapter(S.story) : null;
  $('btn-continue').textContent = nextCh && Ladder.chapterUnlocked(nextCh)
    ? t('bookReadNext').replace('{n}', nextCh.chapter)
    : (S.story.series && !nextCh ? t('bookPickNew') : t('keepGoing'));

  const wser = S.story.series ? Ladder.seriesById(S.story.series) : null;
  const canWrite = !!(wser && !nextCh && Ladder.bookDone(wser));
  $('btn-write-next').classList.toggle('hidden', !canWrite);
  $('btn-write-next').textContent = '✍️ ' + t('bookWriteBtn');

  /* hoe ver is het volgende diploma, of het vervolg van het boek? */
  const lad = $('result-ladder');
  let line = '';
  if (r.bonus) line += '<span>' + t('resLevelBonus').replace('{n}', r.bonus) + '</span>';
  if (r.diplomas && r.diplomas.length) line += '<span>🎓 ' + t('resDiploma') + '</span>';
  else if (S.story.series) {
    if (nextCh && !Ladder.chapterUnlocked(nextCh)) line += '<span>' + t('bookNeedStar') + '</span>';
  } else if (S.level >= Ladder.readTop(S.topic)) line += '<span>' + t('resLadderTop') + '</span>';
  else if (!Ladder.readGraduated(S.topic, S.level)) {
    line += '<span>' + t('resLadderNeed').replace('{n}', Ladder.readStatus(S.topic, S.level).need) + '</span>';
  }
  lad.innerHTML = line;
  lad.classList.toggle('hidden', !line);
  const teaser = $('result-teaser');
  const tz = S.story.series && S.story.teaser ? L(S.story.teaser) : '';
  teaser.innerHTML = tz ? '<b>📖 ' + t('bookTeaserHead') + '</b> ' + escHtml(tz) : '';
  teaser.classList.toggle('hidden', !tz);

  /* per vaardigheid van dit verhaal */
  const sk = $('result-skills');
  sk.innerHTML = '';
  S.story.questions.forEach(function (q, i) {
    const d = document.createElement('span');
    const info = window.SKILLS[q.skill];
    d.className = 'skill-pill ' + (S.results[i] ? 'good' : 'bad');
    d.textContent = info.emoji + ' ' + (window.LANG === 'nl' ? info.nl : info.en) + (S.results[i] ? ' ✓' : ' ✗');
    sk.appendChild(d);
  });

  const nb = $('result-new-badges');
  nb.innerHTML = '';
  (r.badges || []).forEach(function (b) {
    const d = document.createElement('div');
    d.className = 'new-badge';
    d.textContent = b.emoji + ' ' + (window.LANG === 'nl' ? b.nl : b.en);
    nb.appendChild(d);
  });

  Rewards.renderQuestStrip($('result-quests'));
  const fact = $('result-fact');
  fact.innerHTML = r.fact ? '<b>🦉 ' + t('didYouKnow') + '</b> ' + escHtml(L(r.fact)) : '';
  fact.classList.toggle('hidden', !r.fact);
}

/* volgend logisch verhaal kiezen */
function nextStory() {
  const best = Store.player.best || {};
  const top = window.LEVELS.length;
  /* een vervolgverhaal: door naar het volgende hoofdstuk, of een nieuw boek */
  if (S.story && S.story.series) {
    const nx = Books.nextChapter(S.story);
    if (nx && Ladder.chapterUnlocked(nx)) { openStory(nx); return; }
    if (nx) { Books.openBook(S.story.series); return; }
    Books.openShelf();
    return;
  }
  const firstUndone = function (list) {
    const open = list.filter(function (s) { return !best[s.id]; });
    return open.length ? open[0] : list[0];
  };

  /* zelfde wereld: eerst nog een verhaal op dit niveau, anders een niveau hoger */
  const here = storiesOf(S.topic, S.level).filter(function (s) { return !best[s.id]; });
  if (here.length) { openStory(here[0]); return; }
  for (let lv = S.level + 1; lv <= top; lv++) {
    const list = storiesOf(S.topic, lv);
    if (list.length && levelUnlocked(S.topic, lv) && !Ladder.readLocked(S.topic, lv)) { openStory(firstUndone(list)); return; }
  }
  /* anders: eerste wereld met een verhaal dat nog niet af is */
  const order = shuffle(window.TOPICS.slice());
  for (let i = 0; i < order.length; i++) {
    for (let lv = 1; lv <= top; lv++) {
      const list = storiesOf(order[i].id, lv).filter(function (s) { return !best[s.id]; });
      if (list.length && levelUnlocked(order[i].id, lv)) { openStory(list[0]); return; }
    }
  }
  FX.toast(t('allDone'), 3800);
  setHue(defaultHue(), 'default');
  renderWorlds();
  show('worlds');
}

/* =====================================================================
   9. Bonusronde: flitswoorden
   Traint het snel herkennen van woorden, wat het leestempo helpt.
   ===================================================================== */
const wordPoolCache = {};
function wordPool() {
  /* 100 verhalen doorlopen kost even; per taal één keer is genoeg */
  if (wordPoolCache[window.LANG]) return wordPoolCache[window.LANG];
  const pool = [];
  window.STORY_DB.forEach(function (s) {
    (s.words || []).forEach(function (w) { pool.push(L(w)); });
    /* ook wat gewone woorden uit de tekst, zodat het gevarieerd blijft */
    L(s.text).join(' ').split(/\s+/).forEach(function (w) {
      const clean = w.replace(/[^A-Za-zÀ-ÿ'-]/g, '');
      if (clean.length >= 6 && clean.length <= 13) pool.push(clean.toLowerCase());
    });
  });
  wordPoolCache[window.LANG] = Array.from(new Set(pool));
  return wordPoolCache[window.LANG];
}

function startFlash() {
  Sound.click();
  S.flash = { round: 0, score: 0, rounds: 10, pool: shuffle(wordPool()) };
  $('flits-score').textContent = '0';
  show('flits');
  $('btn-flits-quit').onclick = function () { endFlash(); };
  flashRound();
}

function flashRound() {
  const f = S.flash;
  if (!f) return;   /* al gestopt */
  if (f.round >= f.rounds) { endFlash(); return; }
  f.round++;
  /* elke timer hieronder checkt of dit nog steeds dezelfde bonusronde is:
     wie halverwege op Stoppen drukt, mag niet daarna nog een toast of een
     sprong terug naar het wereldscherm krijgen */
  const alive = function () { return S.flash === f && S.screen === 'flits'; };

  const stage = $('flits-stage');
  const opts = $('flits-options');
  opts.innerHTML = '';

  const target = f.pool[(f.round * 7) % f.pool.length];
  /* afleiders die op het doelwoord lijken: zelfde beginletter of lengte */
  const others = f.pool.filter(function (w) {
    return w !== target && (w[0] === target[0] || Math.abs(w.length - target.length) <= 1);
  });
  const distract = shuffle(others.length >= 3 ? others : f.pool.filter(function (w) { return w !== target; })).slice(0, 3);
  const choices = shuffle([target].concat(distract));

  /* aftellen, dan flits */
  let count = 3;
  stage.innerHTML = '<span>' + count + '</span>';
  const tick = setInterval(function () {
    if (!alive()) { clearInterval(tick); return; }
    count--;
    if (count > 0) { stage.innerHTML = '<span>' + count + '</span>'; Sound.click(); }
    else {
      clearInterval(tick);
      const ms = Math.max(260, 800 - f.round * 45);   /* elke ronde iets korter */
      stage.innerHTML = '<span class="flash">' + target + '</span>';
      Sound.flash();
      setTimeout(function () {
        if (!alive()) return;
        stage.innerHTML = '<span style="opacity:.35">👀</span>';
        choices.forEach(function (w) {
          const b = document.createElement('button');
          b.className = 'flits-opt';
          b.textContent = w;
          b.addEventListener('click', function () {
            if (b.dataset.done) return;
            $$('.flits-opt').forEach(function (x) { x.dataset.done = '1'; });
            if (w === target) {
              b.classList.add('ok'); f.score += 10; Sound.correct(); FX.burst(20); addXP(4);
            } else {
              b.classList.add('no'); Sound.wrong();
              $$('.flits-opt').forEach(function (x) { if (x.textContent === target) x.classList.add('ok'); });
            }
            $('flits-score').textContent = f.score;
            setTimeout(function () { if (alive()) flashRound(); }, 900);
          });
          opts.appendChild(b);
        });
      }, ms);
    }
  }, 550);
}

function endFlash() {
  const f = S.flash;
  if (f) {
    Store.log('flash', { session: S.sessionId, score: f.score, rounds: f.round, lang: window.LANG });
    const record = f.score > (Store.player.flashBest || 0);
    if (record) { Store.player.flashBest = f.score; Store.save(); }
    FX.toast(t('flashScore').replace('{n}', f.score) + (record && f.score ? ' ' + t('flashRecord') : ''));
    if (f.round >= 3) Rewards.track('flash');
  }
  S.flash = null;
  setHue(defaultHue(), 'default');
  renderWorlds();
  show('worlds');
}

/* =====================================================================
   9b. Winkel
   ===================================================================== */
const TIER_LABEL = {
  common:    { nl: 'Gewoon',       en: 'Common' },
  uncommon:  { nl: 'Bijzonder',    en: 'Uncommon' },
  rare:      { nl: 'Zeldzaam',     en: 'Rare' },
  epic:      { nl: 'Episch',       en: 'Epic' },
  legendary: { nl: 'Legendarisch', en: 'Legendary' }
};

/* hoever de speler is met ECHT alles: nodig voor het legendarische item */
function legendaryProgress() {
  const totalStories = (window.STORY_DB || []).length;
  const doneStories = Object.keys(Store.player.best || {}).length;
  const totalSets = (window.SPELL_SETS || []).length;
  const doneSets = Object.keys(Store.player.spellBest || {}).length;
  const totalBadges = BADGES.length;
  const doneBadges = (Store.player.badges || []).length;
  return {
    doneStories: doneStories, totalStories: totalStories,
    doneSets: doneSets, totalSets: totalSets,
    doneBadges: doneBadges, totalBadges: totalBadges
  };
}

function itemUnlockOk(it) {
  if (!it.unlock) return true;
  const pr = legendaryProgress();
  if (it.unlock.allStories && pr.doneStories < pr.totalStories) return false;
  if (it.unlock.allSpelling && pr.doneSets < pr.totalSets) return false;
  if (it.unlock.allBadges && pr.doneBadges < pr.totalBadges) return false;
  return true;
}

/* korte voortgangstekst onder een op-slot item: level en/of de checklist */
function itemReqText(it) {
  const parts = [];
  if (it.minLevel) parts.push('⭐ ' + playerLevel() + '/' + it.minLevel);
  if (it.unlock) {
    const pr = legendaryProgress();
    if (it.unlock.allStories) parts.push('📚 ' + pr.doneStories + '/' + pr.totalStories);
    if (it.unlock.allSpelling) parts.push('✍️ ' + pr.doneSets + '/' + pr.totalSets);
    if (it.unlock.allBadges) parts.push('🏅 ' + pr.doneBadges + '/' + pr.totalBadges);
  }
  return parts.join(' · ');
}

function openShop() {
  Sound.click();
  if (!S.shopKind) S.shopKind = 'sticker';
  renderShop();
  show('shop');
}

function setShopKind(kind) {
  S.shopKind = kind;
  renderShop();
}

function renderShop() {
  const kind = S.shopKind || 'sticker';
  $$('.shop-tab').forEach(function (b) { b.classList.toggle('on', b.dataset.kind === kind); });

  const note = $('shop-note');
  const grid = $('shop-grid');
  /* het album: cadeaus die je niet kunt kopen, alleen uit een cadeaudoos */
  if (kind === 'gift') { Rewards.renderAlbum(grid, note); return; }
  const cd = todayCoins();
  const capLine = '🪙 ' + (window.LANG === 'nl' ? 'vandaag verdiend' : 'earned today') + ': ' + cd.earned + '/' + DAILY_COIN_CAP;
  if (kind === 'tool') {
    const p = Store.player;
    const jokers = (p.tools || {}).jokers || 0;
    const theme = typeof p.theme === 'number'
      ? (window.SHOP_ITEMS || []).filter(function (it) { return it.effect === 'theme' && it.hue === p.theme; })[0]
      : null;
    note.innerHTML = '🃏 ' + jokers + ' &middot; 🎨 ' + (theme ? theme.emoji + ' ' + L(theme) : (window.LANG === 'nl' ? 'standaardkleur' : 'default colour')) +
      ' &middot; ' + capLine;
  } else {
    note.innerHTML = capLine;
  }
  note.classList.remove('hidden');

  grid.innerHTML = '';
  const p = Store.player;
  const owned = p.owned || {};

  (window.SHOP_ITEMS || []).filter(function (it) { return it.kind === kind && !it.chestOnly; }).forEach(function (it) {
    const isJoker = it.kind === 'tool' && it.effect === 'joker';
    const isTheme = it.kind === 'tool' && it.effect === 'theme';
    const has = !isJoker && (owned[it.kind] || []).indexOf(it.id) !== -1;
    const equipped = has && ((isTheme && p.theme === it.hue) ||
      ((it.kind === 'icon' || it.kind === 'character') && p.avatar === it.emoji));

    const levelOk = playerLevel() >= (it.minLevel || 0);
    const unlockOk = itemUnlockOk(it);
    const gated = !has && !isJoker && (!levelOk || !unlockOk);

    let action;
    if (gated) {
      action = '<span class="sc-locked">🔒 ' + (window.LANG === 'nl' ? 'Nog op slot' : 'Still locked') + '</span>';
    } else if (isJoker) {
      action = '<button class="big-btn sc-buy">' + t('buyBtn') + ' (' + it.cost + ' 🪙)</button>';
    } else if (!has) {
      action = '<button class="big-btn sc-buy">' + t('buyBtn') + ' (' + it.cost + ' 🪙)</button>';
    } else if (equipped) {
      action = '<span class="sc-equipped">✅ ' + t('equippedLabel') + '</span>';
    } else if (it.kind === 'sticker') {
      action = '<span class="sc-owned">✅ ' + t('ownedLabel') + '</span>';
    } else {
      action = '<button class="ghost-btn sc-equip">' + t('equipBtn') + '</button>';
    }

    const tier = it.tier || 'common';
    const tierPill = tier !== 'common' ? '<span class="sc-tier sc-tier-' + tier + '">' + L(TIER_LABEL[tier]) + '</span>' : '';
    const reqLine = gated ? '<span class="sc-req">' + itemReqText(it) + '</span>' : '';

    const card = document.createElement('div');
    card.className = 'shop-card tier-' + tier + (has || isJoker ? '' : ' locked');
    card.innerHTML =
      tierPill +
      '<span class="sc-emoji">' + it.emoji + '</span>' +
      '<span class="sc-name">' + L(it) + (isJoker ? ' × ' + it.amount : '') + '</span>' +
      action + reqLine;

    const buyBtn = card.querySelector('.sc-buy');
    if (buyBtn) buyBtn.addEventListener('click', function () { buyItem(it); });
    const equipBtn = card.querySelector('.sc-equip');
    if (equipBtn) equipBtn.addEventListener('click', function () { equipItem(it); });
    grid.appendChild(card);
  });
}

function buyItem(it) {
  const p = Store.player;
  if (playerLevel() < (it.minLevel || 0) || !itemUnlockOk(it)) {
    FX.toast(window.LANG === 'nl' ? 'Dit is nog op slot.' : 'This is still locked.');
    Sound.wrong();
    return;
  }
  if ((p.coins || 0) < it.cost) { FX.toast(t('notEnoughCoins')); Sound.wrong(); return; }
  p.coins -= it.cost;

  if (it.kind === 'tool' && it.effect === 'joker') {
    if (!p.tools) p.tools = { jokers: 0 };
    p.tools.jokers = (p.tools.jokers || 0) + it.amount;
  } else {
    if (!p.owned) p.owned = { sticker: [], icon: [], character: [], tool: [] };
    if (!p.owned[it.kind]) p.owned[it.kind] = [];
    if (p.owned[it.kind].indexOf(it.id) === -1) p.owned[it.kind].push(it.id);
  }
  Store.save();
  Sound.correct();
  FX.burst(60);
  FX.toast(it.emoji + ' ' + L(it) + ' ' + t('boughtToast'));
  updateHUD();
  renderShop();
}

function equipItem(it) {
  Sound.click();
  if (it.kind === 'tool' && it.effect === 'theme') {
    Store.player.theme = it.hue;
    Store.save();
    setHue(defaultHue(), 'default');
  } else {
    /* een gekocht icoon of personage wordt de nieuwe avatar van deze speler
       (Store.save() zet hem ook in het profielregister, voor de chips) */
    Store.player.avatar = it.emoji;
    Store.save();
    updateHUD();
    FX.toast(it.emoji + ' ' + L(it) + ' ' + t('equippedToast'));
  }
  renderShop();
}

/* =====================================================================
   10. Oudergedeelte
   ===================================================================== */
let gateAnswer = 0;
function openParent() {
  Sound.click();
  const a = 3 + Math.floor(Math.random() * 7);
  const b = 4 + Math.floor(Math.random() * 8);
  gateAnswer = a * b;
  $('gate-sum').textContent = a + ' × ' + b + ' = ?';
  $('gate-input').value = '';
  $('parent-gate').classList.remove('hidden');
  $('parent-body').classList.add('hidden');
  show('parent');
}

function checkGate() {
  if (parseInt($('gate-input').value, 10) === gateAnswer) {
    $('parent-gate').classList.add('hidden');
    $('parent-body').classList.remove('hidden');
    renderParent();
  } else {
    FX.toast(t('gateWrong'));
    Sound.wrong();
    $('gate-input').value = '';
  }
}

/* laat de ouder wisselen tussen de kinderen die op dit apparaat spelen,
   zodat elk logboek apart te bekijken en te downloaden is */
function renderParentProfileSwitch() {
  const box = $('p-profile-switch');
  const profiles = Store.profiles;
  box.innerHTML = '';
  if (profiles.length < 2) {
    $('p-profile-switch-card').classList.toggle('hidden', profiles.length < 1);
  } else {
    $('p-profile-switch-card').classList.remove('hidden');
  }
  profiles.forEach(function (p) {
    const b = document.createElement('button');
    b.className = 'profile-chip' + (p.id === Store.activeProfileId ? ' sel' : '');
    b.innerHTML = '<span class="pc-avatar"></span><span class="pc-name"></span>';
    drawAvatar(b.querySelector('.pc-avatar'), p.avatar);
    b.querySelector('.pc-name').textContent = p.name || (window.LANG === 'nl' ? 'Speler' : 'Player');
    b.addEventListener('click', function () {
      if (p.id === Store.activeProfileId) return;
      Sound.click();
      Store.switchTo(p.id);
      S.streak = 0;
      updateHUD();
      renderParent();
    });
    box.appendChild(b);
  });
}

function renderParent() {
  renderParentProfileSwitch();
  const s = Stats.summary();
  $('p-stories').textContent = s.stories;
  $('p-questions').textContent = s.questions;
  $('p-acc').textContent = s.accuracy + '%';
  $('p-time').textContent = Math.round(s.totalMs / 60000) + 'm';
  $('p-wpm').textContent = s.wpm || '–';
  $('p-days').textContent = s.days;
  $('p-coins').textContent = Store.player.coins || 0;
  $('p-streak').textContent = ((Store.player.dayStreak || {}).best || 0);
  $('p-gifts').textContent = ((Store.player.owned || {}).gift || []).length;
  $('p-arcade').textContent = Store.player.arcadePlays || 0;
  $('p-dictee').textContent = Dictee.daysDone();
  $('p-verbs').textContent = Dictee.rounds();
  $('p-kist').textContent = Woordkist.known();
  $('p-diplomas').textContent = Ladder.count();
  $('p-lock-easy').checked = Ladder.lockOn();
  const owned = Store.player.owned || {};
  $('p-owned').textContent = Object.keys(owned).reduce(function (n, k) { return n + (owned[k] || []).length; }, 0);

  /* activiteitenlog per dag: apart bewaard van de losse gebeurtenissen,
     dus dit blijft staan (minstens de laatste maanden) ook als het ruwe
     logboek ooit ingekort wordt, en overleeft gewoon het verversen van
     de pagina omdat alles in localStorage staat */
  const daily = Stats.dailyLog(21);
  let dHtml = '<table><tr><th>' + (window.LANG === 'nl' ? 'Datum' : 'Date') + '</th><th>' +
    (window.LANG === 'nl' ? 'Sessies' : 'Sessions') + '</th><th>' + (window.LANG === 'nl' ? 'Tijd' : 'Time') +
    '</th><th>' + (window.LANG === 'nl' ? 'Verhalen' : 'Stories') + '</th><th>' + (window.LANG === 'nl' ? 'Vragen' : 'Questions') +
    '</th><th>' + (window.LANG === 'nl' ? 'Goed' : 'Correct') + '</th><th>' + (window.LANG === 'nl' ? 'Spelling' : 'Spelling') +
    '</th><th>🪙</th><th>🏅</th><th>🎮</th><th>🗃️</th></tr>';
  if (!daily.length) {
    dHtml += '<tr><td colspan="11">' + (window.LANG === 'nl' ? 'Nog geen dagen gespeeld.' : 'No days played yet.') + '</td></tr>';
  }
  daily.forEach(function (d) {
    dHtml += '<tr><td>' + d.date + '</td><td>' + d.sessions + '</td><td>' + d.minutes + 'm</td><td>' +
      d.stories + '</td><td>' + d.questions + '</td><td>' + (d.questions ? d.accuracy + '%' : '–') +
      '</td><td>' + d.spellWords + '</td><td>' + d.coinsEarned + '</td><td>' + d.badges +
      '</td><td>' + d.games + '</td><td>' + d.kist + '</td></tr>';
  });
  dHtml += '</table>';
  $('p-daily-log').innerHTML = dHtml;

  /* balken per vaardigheid */
  const sk = Stats.bySkill();
  const box = $('p-skills');
  box.innerHTML = '';
  Object.keys(sk).forEach(function (k) {
    const info = window.SKILLS[k];
    const n = sk[k].n, ok = sk[k].ok;
    const pct = n ? Math.round(ok / n * 100) : 0;
    const col = !n ? '#ccc' : pct >= 80 ? 'var(--ok)' : pct >= 60 ? '#f0a500' : 'var(--no)';
    const row = document.createElement('div');
    row.className = 'sb-row';
    row.innerHTML = '<span>' + info.emoji + ' ' + (window.LANG === 'nl' ? info.nl : info.en) + '</span>' +
      '<span class="sb-track"><i class="sb-fill" style="width:' + pct + '%;background:' + col + '"></i></span>' +
      '<span>' + (n ? pct + '%' : '–') + '</span>';
    box.appendChild(row);
  });

  /* spelling: balken per regel en de woorden die misgingen */
  const sp = Stats.spellSummary();
  $('p-spell-words').textContent = sp.words;
  $('p-spell-acc').textContent = sp.words ? sp.accuracy + '%' : '–';

  const spCats = Stats.spellByCat();
  const spBox = $('p-spell');
  spBox.innerHTML = '';
  (window.SPELL_CATS || []).forEach(function (c) {
    const d = spCats[c.id] || { n: 0, ok: 0 };
    const pct = d.n ? Math.round(d.ok / d.n * 100) : 0;
    const col = !d.n ? '#ccc' : pct >= 80 ? 'var(--ok)' : pct >= 60 ? '#f0a500' : 'var(--no)';
    const row = document.createElement('div');
    row.className = 'sb-row';
    row.innerHTML = '<span>' + c.emoji + ' ' + (window.LANG === 'nl' ? c.nl : c.en) + '</span>' +
      '<span class="sb-track"><i class="sb-fill" style="width:' + pct + '%;background:' + col + '"></i></span>' +
      '<span>' + (d.n ? pct + '%' : '–') + '</span>';
    spBox.appendChild(row);
  });

  const missed = Stats.spellMistakes().slice(0, 15);
  let mHtml = '<table><tr><th>' + (window.LANG === 'nl' ? 'Goed' : 'Correct') + '</th><th>' +
    (window.LANG === 'nl' ? 'Schreef' : 'Wrote') + '</th><th>' + (window.LANG === 'nl' ? 'Regel' : 'Rule') +
    '</th><th>' + (window.LANG === 'nl' ? 'Keer' : 'Times') + '</th></tr>';
  if (!missed.length) mHtml += '<tr><td colspan="4">' + (sp.words ? (window.LANG === 'nl' ? 'Alles goed gespeld!' : 'Everything spelled correctly!') : t('pNoSpell')) + '</td></tr>';
  missed.forEach(function (m) {
    const c = (window.SPELL_CATS || []).filter(function (x) { return x.id === m.cat; })[0];
    mHtml += '<tr><td class="good">' + escHtml(m.word) + '</td><td class="bad">' + escHtml(m.given || '-') +
      '</td><td>' + (c ? (window.LANG === 'nl' ? c.nl : c.en) : '') + '</td><td>' + m.n + '×</td></tr>';
  });
  mHtml += '</table>';
  $('p-spell-missed').innerHTML = mHtml;

  /* tabel per onderwerp */
  const topicName = function (id) {
    const tp = window.TOPICS.filter(function (x) { return x.id === id; })[0];
    return tp ? tp.emoji + ' ' + (window.LANG === 'nl' ? tp.nl : tp.en) : id;
  };
  const rows = Stats.byTopicLevel();
  let html = '<table><tr><th>' + (window.LANG === 'nl' ? 'Onderwerp' : 'Topic') + '</th><th>' +
    (window.LANG === 'nl' ? 'Niveau' : 'Level') + '</th><th>' + (window.LANG === 'nl' ? 'Goed' : 'Correct') + '</th><th>%</th></tr>';
  if (!rows.length) html += '<tr><td colspan="4">' + (window.LANG === 'nl' ? 'Nog geen gegevens.' : 'No data yet.') + '</td></tr>';
  rows.forEach(function (r) {
    const pct = Math.round(r.ok / r.n * 100);
    html += '<tr><td>' + topicName(r.topic) + '</td><td>' + r.level + '</td><td>' + r.ok + '/' + r.n +
      '</td><td class="' + (pct >= 70 ? 'good' : 'bad') + '">' + pct + '%</td></tr>';
  });
  html += '</table>';
  $('p-topics').innerHTML = html;

  /* advies */
  const ul = $('p-advice');
  ul.innerHTML = '';
  Stats.advice().forEach(function (tip) {
    const li = document.createElement('li');
    li.innerHTML = tip;
    ul.appendChild(li);
  });

  /* laatste antwoorden */
  const titleOf = function (id) {
    const st = window.STORY_DB.filter(function (x) { return x.id === id; })[0];
    return st ? L(st.title) : id;
  };
  let log = '<table><tr><th>' + (window.LANG === 'nl' ? 'Wanneer' : 'When') + '</th><th>' +
    (window.LANG === 'nl' ? 'Verhaal' : 'Story') + '</th><th>' + (window.LANG === 'nl' ? 'Vraag' : 'Question') +
    '</th><th>' + (window.LANG === 'nl' ? 'Goed?' : 'Correct?') + '</th><th>' + (window.LANG === 'nl' ? 'Sec' : 'Sec') + '</th></tr>';
  const recent = Stats.answers().slice(-20).reverse();
  if (!recent.length) log += '<tr><td colspan="5">' + (window.LANG === 'nl' ? 'Nog niets gespeeld.' : 'Nothing played yet.') + '</td></tr>';
  recent.forEach(function (e) {
    const d = new Date(e.ts);
    log += '<tr><td>' + d.toLocaleDateString() + ' ' + d.toTimeString().slice(0, 5) + '</td><td>' +
      titleOf(e.story) + '</td><td>' + escHtml((e.qText || '').slice(0, 60)) + '</td><td class="' + (e.correct ? 'good' : 'bad') + '">' +
      (e.correct ? '✓' : '✗') + '</td><td>' + (e.ms ? (e.ms / 1000).toFixed(0) : '') + '</td></tr>';
  });
  log += '</table>';
  $('p-log').innerHTML = log;
}

/* ===================================================================== */
document.addEventListener('DOMContentLoaded', init);
