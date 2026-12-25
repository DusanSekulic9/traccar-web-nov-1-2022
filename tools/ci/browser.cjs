const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const strings = require('../../web/l10n/sr.json');

const origin = 'http://127.0.0.1:18082';

async function check(browser, path) {
    const page = await browser.newPage({ locale: 'sr-RS' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // The map can render without contacting external tile providers.
    await page.route('**/*', route => {
        if (new URL(route.request().url()).origin === origin) return route.continue();
        return route.abort();
    });
    await page.goto(origin + path);
    const email = page.locator('input[name="email"]');
    await email.fill('admin');
    await page.locator('input[name="password"]').fill('admin');
    const session = method => page.waitForResponse(response =>
        response.url().split('?')[0] === origin + '/api/session' && response.request().method() === method);
    const login = session('POST');
    await page.getByRole('button', { name: strings.loginLogin, exact: true }).click();
    assert.equal((await login).status(), 200);
    await page.locator('.ol-viewport canvas').first().waitFor({ state: 'visible' });
    await page.locator('.ol-zoom-in').click();
    await page.locator('[id^="settingsMenu-"][role="button"]').click();
    const logout = session('DELETE');
    await page.getByText(strings.loginLogout, { exact: true }).click();
    assert.ok((await logout).ok());
    await email.waitFor({ state: 'visible' });
    assert.deepEqual(errors, []);
    console.log(path + ' login, map and logout OK');
    await page.close();
}

async function main() {
    const browser = await chromium.launch();
    try {
        for (const path of ['/debug.html', '/release.html']) await check(browser, path);
    } finally {
        await browser.close();
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
