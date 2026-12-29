/* Serve only local assets through Playwright, without network access. Speech is intercepted so a
   machine without installed voices can still verify language and mute. */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const url = 'http://localhost:8789/';
const base = new URL('../', import.meta.url);
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
const issues = [];

async function open(fallback) {
  const page = await browser.newPage({ viewport: {width: 360, height: 760}, reducedMotion:'reduce' });
  page.on('pageerror', e => issues.push(e.message));
  page.on('requestfailed', req => issues.push(req.url()));
  await page.route('**/*', route => {
    const requested = route.request().url();
    if (!requested.startsWith(url)) return route.abort();
    const file = new URL(requested.slice(url.length) || 'index.html', base);
    if (!file.href.startsWith(base.href)) return route.abort();
    return route.fulfill({ path: fileURLToPath(file) });
  });
  await page.addInitScript(disable => {
    window.spoken = [];
    Object.defineProperty(window, 'speechSynthesis', { value:{
      speak(u) { window.spoken.push([u.lang, u.text]); },
      cancel() {}, getVoices() { return []; }
    } });
    if (disable) {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
        return kind === 'webgl2' ? null : get.call(this, kind, ...args);
      };
    }
  }, fallback);
  await page.goto(url);
  return page;
}

try {
  const page = await open(false);
  const click = selector => page.locator(selector).click({ timeout: 8000 });
  assert.equal(await page.locator('#magic canvas').count(), 1);
  await click('#btn-mini');
  await click('[data-book="poort"]');
  await click('#welcome-lang');
  assert.equal(await page.evaluate(() => spoken.at(-1)[0]), 'en-GB');
  await click('#welcome-sound');
  const muted = await page.evaluate(() => spoken.length);
  await click('#mini-next');
  assert.equal(await page.evaluate(() => spoken.length), muted);
  await click('#mini-prev');
  await click('#welcome-lang');
  await click('#mini-listen');
  assert.equal(await page.evaluate(() => spoken.at(-1)[0]), 'nl-NL');
  const booksRead = await page.evaluate(() => {
    for (const book of MINI_BOOKS) {
      for (const line of book.pages.nl) {
        if (document.querySelector('.mini-question h2').textContent !== line) throw Error(book.id + ': page');
        $('mini-next').click();
      }
      const buttons = Array.from(document.querySelectorAll('#mini-choices button'));
      if (buttons.length !== 2) throw Error(book.id + ': pictures');
      const [right, wrong] = book.options.map(o => buttons.find(b => b.querySelector('b').textContent === o.nl));
      wrong.click();
      if (!$('mini-next').hidden || !wrong.classList.contains('retry')) throw Error(book.id + ': retry');
      right.click();
      if ($('mini-next').hidden || !right.classList.contains('right')) throw Error(book.id + ': answer');
      $('mini-next').click();
    }
    return document.querySelectorAll('[data-book] i').length;
  });
  assert.equal(booksRead, 12);
  await click('[data-game="pairs"]');
  const tiles = page.locator('#mini-choices button');
  const keys = await tiles.evaluateAll(bs => bs.map(b => b.dataset.shape));
  assert.equal(new Set(keys).size, 3);
  await tiles.first().click();
  await tiles.nth(keys.findIndex(k => k !== keys[0])).click();
  assert.equal(await page.locator('#mini-choices .covered').count(), 4);
  for (const k of new Set(keys)) {
    await tiles.nth(keys.indexOf(k)).click();
    await tiles.nth(keys.lastIndexOf(k)).click();
  }
  assert.equal(await page.locator('#mini-choices .right').count(), 6);
  await click('#mini-back');
  for (const [game, total] of [['colors',6],['shapes',6],['count',5]]) {
    await click('[data-game="' + game + '"]');
    assert.equal(await page.locator('#mini-choices canvas').count(), 1);
    const passed = await page.evaluate(n => {
      const seen = new Set();
      for (let i=0; i<n; i++) {
        const words = document.querySelector('.mini-question h2').textContent.split(/[ !?]/);
        const buttons = Array.from($('mini-choices').querySelectorAll('button'));
        const correct = buttons.find(b => words.includes(b.querySelector('b').textContent));
        if (!correct) throw Error('missing toy for ' + words.join(' '));
        seen.add(correct.innerText);
        buttons.find(b => b !== correct).click();
        if (!$('mini-next').hidden) throw Error('wrong toy advanced');
        correct.click();
        if ($('mini-next').hidden) throw Error('right toy did not advance');
        if (document.documentElement.scrollWidth > innerWidth) throw Error('phone overflow');
        $('mini-next').click();
      }
      return seen.size;
    }, total);
    assert.equal(passed, total);
    await click('#mini-back');
  }
  assert.equal(await page.evaluate(() => Store.profiles.length), 0);
  await page.reload();
  await click('#btn-mini');
  assert.equal(await page.locator('[data-book] i').count(), 12);
  await click('#mini-back');
  await click('#next-heroes');
  await click('[data-avatar="🦖"]');
  await click('#btn-start');
  assert.equal(await page.evaluate(() => Store.player.avatar), '🦖');
  await click('#hub-mini');
  await click('#mini-back');
  assert.equal(await page.evaluate(() => S.screen), 'worlds');
  // The new chapters must not lock a returning writer out of their draft.
  assert.equal(await page.evaluate(() => {
    Store.player.diplomas = { 'book:nachten': Date.now() };
    Store.player.chapterDraft = { nachten: { title: 'Noer', text: 'Mijn verhaal' } };
    Store.player.best['nachten-1'] = { stars: 0, correct: 0, total: 6 };
    renderWorlds();
    if (!$('featured-next').textContent.includes('De sultan die niet lachte')) return null;
    $('featured-book').click();
    return $('bw-text').value;
  }), 'Mijn verhaal');
  await page.close();

  const fallback = await open(true);
  await fallback.click('#btn-mini');
  await fallback.click('[data-game="shapes"]');
  assert.equal(await fallback.locator('#mini-choices canvas').count(), 0);
  assert.ok(await fallback.locator('.toy .symbol').first().isVisible());
  await fallback.locator('#mini-choices button').first().click();
  assert.ok(await fallback.locator('#mini-status').innerText());
  assert.deepEqual(issues, []);
  console.log('Passed offline: 12 stories, 4 games, WebGL and fallback, speech controls, profiles and saved stars.');
} finally {
  await browser.close();
}
