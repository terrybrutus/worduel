const { chromium } = require(process.env.WORDUEL_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const origin = process.env.WORDUEL_TEST_ORIGIN || 'http://localhost:43992';

(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.setProperty('--safe-top', '59px');
        document.documentElement.style.setProperty('--safe-bottom', '34px');
      });
    });
    await context.route('**/src/App.tsx*', async route => {
      const response = await route.fetch();
      const body = (await response.text())
        .replace('const router = createRouter(', 'export const router = createRouter(')
        .replace('export default function App() {', 'export default function App() { if(window.__qaCrash) throw new Error("Safe viewport crash fixture");');
      await route.fulfill({ response, body, contentType: 'application/javascript' });
    });
    await context.route('**/src/pages/Stats.tsx*', async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/(function Stats\([^)]*\)\s*\{)/, '$1 if(window.__qaRouteCrash) throw new Error("Route crash fixture");');
      assert(body.includes('Route crash fixture'));
      await route.fulfill({ response, body, contentType: 'application/javascript' });
    });
    await context.route('**/src/lib/localBackend.ts*', async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/(async function performLocalCall\([^)]*\)\s*\{)/,
        '$1 if(method === "wordMeaning") return {definition:"A test meaning.",example:"A test example.",source:"Test dictionary",sourceUrl:""}; if(method === "wordQuiz") return {status:"not-configured"};');
      assert(body.includes('Test dictionary'));
      await route.fulfill({ response, body, contentType: 'application/javascript' });
    });
    const page = await context.newPage();
    const navigate = to => page.evaluate(async to => (await import('/src/App.tsx')).router.navigate({ to }), to);
    const bounded = async selector => {
      const geometry = await page.locator(selector).first().evaluate(el => {
        const frame = document.getElementById('app-viewport').getBoundingClientRect();
        const rect = el.getBoundingClientRect();
        return { frame: frame.toJSON(), rect: rect.toJSON(), inside: !!el.closest('#app-viewport') };
      });
      const { frame, rect } = geometry;
      assert(geometry.inside && rect.y >= frame.y - 1 && rect.bottom <= frame.bottom + 1 && rect.x >= frame.x - 1 && rect.right <= frame.right + 1, selector + JSON.stringify(geometry));
    };
    const clipped = async () => {
      for (const fraction of [0, 0.5, 1]) {
        await page.locator('.app-shell').first().evaluate((shell, fraction) => { shell.scrollTop = shell.scrollHeight * fraction; }, fraction);
        assert(await page.evaluate(() => !document.elementFromPoint(195, 20)?.closest('#app-viewport') && !document.elementFromPoint(195, innerHeight - 10)?.closest('#app-viewport')));
      }
    };
    await page.goto(origin + '/lobby');
    await page.locator('[aria-label="Loading Worduel"]').waitFor();
    await bounded('[aria-label="Loading Worduel"]');
    await page.locator('[data-ocid="lobby.page"]').waitFor({ timeout: 45000 });
    await page.locator('[aria-label="Loading Worduel"]').waitFor({ state: 'hidden' });
    await page.locator('[data-ocid="lobby.theme_toggle"]').hover();
    await page.locator('[data-slot="tooltip-content"]').waitFor();
    await bounded('[data-slot="tooltip-content"]');
    await page.mouse.move(195, 400);
    await page.evaluate(async () => {
      const url = performance.getEntriesByType('resource').find(entry => /\/sonner\.js\?/.test(entry.name))?.name;
      if (!url) throw new Error('Expected the actual mounted Sonner module');
      const { toast } = await import(url);
      window.__qaDismissToast = () => toast.dismiss();
      toast('Safe viewport notification', { duration: Infinity });
    });
    await page.locator('[data-sonner-toast]').waitFor();
    await page.waitForTimeout(400);
    await bounded('[data-sonner-toast]');
    await page.evaluate(() => window.__qaDismissToast());
    await page.getByRole('button', { name: 'Challenge a Friend', exact: true }).click();
    await page.locator('[data-ocid="lobby.create_game_button"]').click();
    await page.locator('[data-ocid="invite.dialog"]').waitFor();
    await page.waitForTimeout(400);
    await bounded('[data-ocid="invite.dialog"]');
    await page.locator('[data-ocid="invite.qr_code"]').waitFor();
    await page.locator('[data-ocid="invite.close_button"]').click();
    await navigate('/practice');
    for (const length of [5, 6, 7]) {
      await page.getByRole('radio', { name: length + ' letters', exact: true }).check();
      await clipped();
    }
    await page.getByRole('radio', { name: '5 letters', exact: true }).check();
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.type('banks');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: /^Meaning and save options for banks$/i }).click();
    await page.waitForTimeout(400);
    await bounded('[data-slot="popover-content"]');
    assert(await page.locator('[data-slot="popover-content"]').evaluate(el => !!el.closest('#app-overlays')));
    await page.getByRole('button', { name: 'Close definition', exact: true }).click();
    await page.locator('[data-ocid="practice.mode.meaning"]').click();
    await page.locator('[data-ocid="practice.meaning_choice.correct"]').click();
    await clipped();
    await page.evaluate(async () => {
      const guest = JSON.parse(localStorage.getItem('__worduel_native_guest__'));
      const { addLocalSampleWords } = await import('/src/lib/localWordBankSamples.ts');
      addLocalSampleWords(guest.username);
    });
    await navigate('/word-bank');
    await page.getByRole('button', { name: 'Flashcards', exact: true }).click();
    await clipped();
    for (let i = 0; i < 5; i++) {
      await page.getByRole('button', { name: 'Reveal meaning', exact: true }).click();
      await clipped();
      await page.getByRole('button', { name: 'Remembered', exact: true }).click();
    }
    await page.getByText('Review complete', { exact: true }).waitFor();
    await clipped();
    await page.getByRole('button', { name: 'Back to saved words', exact: true }).click();
    await page.getByRole('button', { name: /^Quick quiz/ }).click();
    let questions = 0;
    while (await page.getByRole('group', { name: 'Answer choices', exact: true }).count()) {
      assert(++questions <= 10, 'quiz completes, including retries');
      await page.getByRole('group', { name: 'Answer choices', exact: true }).getByRole('button').first().click();
      await clipped();
      await page.getByRole('button', { name: /^(Next question|See results)$/ }).click();
    }
    await page.getByText('Round complete', { exact: true }).waitFor();
    await clipped();
    await page.screenshot({ path: path.resolve(__dirname, '../.worduel-native/qa/review-safe-iphone.png') });
    await page.evaluate(() => { window.__qaRouteCrash = true; });
    await navigate('/stats');
    await page.locator('[data-ocid="app.route_error"]').waitFor();
    await clipped();
    await bounded('[data-ocid="app.route_error"]');
    await context.addInitScript(() => { window.__qaCrash = true; });
    await page.reload();
    await page.locator('[data-ocid="app.crash"]').waitFor();
    await bounded('[data-ocid="app.crash"]');
    console.log('PASS: splash, tooltips, notifications, QR invitation dialog, practice 5/6/7, definition popover, meaning results, Word Bank flashcards/quiz/results, router error and global crash remain inside the safe frame. No paid AI calls.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
