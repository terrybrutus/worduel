const { chromium } = require(process.env.WORDUEL_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const origin = process.env.WORDUEL_TEST_ORIGIN || 'http://localhost:43992';

(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  try {
    const hostContext = await browser.newContext();
    const host = await hostContext.newPage();
    await host.goto(origin + '/lobby');
    await host.locator('[data-ocid="lobby.page"]').waitFor({ timeout: 45000 });
    await host.locator('[aria-label="Loading Worduel"]').waitFor({ state: 'hidden' });
    await host.getByRole('button', { name: 'Challenge a Friend', exact: true }).click();
    await host.locator('[data-ocid="lobby.create_game_button"]').click();
    await host.locator('[data-ocid="invite.qr_code"] svg').waitFor();
    const text = await host.locator('[data-ocid="invite.dialog"]').innerText();
    const link = text.match(/https?:\/\/[^\s]+\/game\/join\/[a-f0-9]+\?gameId=[^\s]+/)?.[0];
    assert(link, 'The actual QR dialog exposes a complete shareable invitation');
    const url = new URL(link);
    const gameId = url.searchParams.get('gameId');
    assert.equal(url.pathname.split('/').at(-1).length, 64);
    // A local QR may advertise a LAN IP. Use the same local server via loopback
    // for browser automation; the path/token remain exactly as shown in the UI.
    const destination = origin + url.pathname + url.search;
    const freshContext = await browser.newContext();
    const fresh = await freshContext.newPage();
    const errors = [];
    fresh.on('pageerror', error => errors.push(error.message));
    await fresh.goto(destination);
    await fresh.waitForURL('**/game/' + gameId, { timeout: 45000 });
    await fresh.locator('[data-ocid="game.keyboard"]').waitFor();
    await fresh.locator('[aria-label="Loading Worduel"]').waitFor({ state: 'hidden' });
    const guest = await fresh.evaluate(() => JSON.parse(localStorage.getItem('__worduel_native_guest__')));
    const owner = await host.evaluate(() => JSON.parse(localStorage.getItem('__worduel_native_guest__')));
    assert(guest?.token && guest.token !== owner.token, 'Friend has a separate new session');
    await fresh.keyboard.type('banks');
    await fresh.keyboard.press('Enter');
    await fresh.getByRole('button', { name: /^Meaning and save options for banks$/i }).waitFor();
    await fresh.reload();
    await fresh.locator('[data-ocid="game.keyboard"]').waitFor();
    assert.equal((await fresh.evaluate(() => JSON.parse(localStorage.getItem('__worduel_native_guest__')))).token, guest.token);
    await fresh.goto(destination);
    await fresh.waitForURL('**/game/' + gameId, { timeout: 45000 });
    assert.deepEqual(errors, []);
    console.log('PASS: real QR-dialog invitation opens directly in a brand-new browser, creates a separate guest, joins the correct game, accepts a guess, survives reload and reopens idempotently. Origin: ' + origin);
    if (process.env.WORDUEL_TEST_LIVE === '1') return;
    const next = await host.evaluate(async () => {
      const { localCall, localGuest } = await import('/src/lib/localBackend.ts');
      return (await localCall('createPrivateGame', [localGuest().token, 'versus', 6])).ok;
    });
    const staleContext = await browser.newContext();
    await staleContext.route('**/src/lib/localBackend.ts*', async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/(export async function localCall\([^)]*\)\s*\{)/,
        '$1 if(method === "joinByToken" && !window.__qaRevoked) { window.__qaRevoked=true; const before=localGuest(); localStorage.setItem("__qaOldName",before.username); const {saveWord}=await import("/src/lib/wordBank.ts"); saveWord(before.username,"banks","Land beside a river.","unknown"); await localCall("logout"); }');
      assert(body.includes('__qaRevoked'));
      await route.fulfill({ response, body, contentType: 'application/javascript' });
    });
    const stale = await staleContext.newPage();
    await stale.goto(origin + '/game/join/' + next.joinToken + '?gameId=' + next.gameId);
    await stale.getByRole('heading', { name: 'Your session needs refreshing', exact: true }).waitFor({ timeout: 45000 });
    await stale.locator('[aria-label="Loading Worduel"]').waitFor({ state: 'hidden' });
    assert.equal(await stale.getByRole('button', { name: /^(Try again|Reconnect and join)$/ }).innerText(), 'Reconnect and join', 'Expired sessions need renewal, not the same rejected request');
    await stale.getByRole('button', { name: 'Reconnect and join', exact: true }).click();
    await stale.waitForURL('**/game/' + next.gameId, { timeout: 45000 });
    assert(await stale.evaluate(async () => {
      const {localGuest} = await import('/src/lib/localBackend.ts');
      const {loadWordBank} = await import('/src/lib/wordBank.ts');
      const guest=localGuest();
      return guest.username !== localStorage.getItem('__qaOldName') && loadWordBank(guest.username).some(entry => entry.word === 'banks');
    }), 'Renewed guest retains locally saved words');
    console.log('PASS: a genuinely revoked backend session reconnects, preserves the invitation and saved words, and joins the intended game.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
