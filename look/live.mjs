import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
const OUT = process.env.OUT, U = 'https://bell-kevin.github.io/verse/';
const b = await chromium.launch(); const say = (...x) => console.log(...x);
for (const [n, colorScheme] of [['dark', 'dark'], ['light', 'light']]) {
  const c = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, colorScheme, timezoneId: 'America/Denver', locale: 'en-US' });
  const p = await c.newPage(); p.on('pageerror', (e) => say('ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && say('console', m.text())); p.on('request', (q) => !q.url().startsWith(U) && say('outside', q.url()));
  await p.goto(U); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/today-${n}.png` }); say(await p.locator('#today-date').innerText(), await p.locator('body').getAttribute('data-kept-from'));
  const day = async (i) => { await p.locator('.days').nth(i).locator('[data-go=back]').tap(); await p.waitForTimeout(900); };
  await day(0); say(await p.locator('#today-date').innerText(), '|', await p.locator('.days__note').first().innerText(), '|', await p.locator('#quote-speaker').innerText());
  await p.screenshot({ path: `${OUT}/past-top-${n}.png` }); await p.locator('#card-quote').scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollTo(0, document.getElementById('card-quote').getBoundingClientRect().top + scrollY - 24)); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/past-quote-${n}.png` });
  let i = 1; while (await p.locator('.days').nth(1).locator('[data-go=back]').getAttribute('aria-disabled') !== 'true' && i < 40) { await p.locator('.days').nth(1).locator('[data-go=back]').evaluate((e) => e.click()); await p.waitForTimeout(60); i++; }
  say(i, 'back', await p.locator('#today-date').innerText(), '|', await p.locator('.days__note').first().innerText(), '|', await p.locator('#quote-speaker').innerText());
  await p.locator('.days').nth(1).locator('[data-go=today]').tap(); await p.waitForTimeout(500); say(await p.locator('#today-date').innerText(), '|', await p.locator('#quote-speaker').innerText()); await c.close();
}
await b.close();
