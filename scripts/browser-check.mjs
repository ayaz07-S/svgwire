import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5500);
  const errors = [];
  page.on('pageerror', (e) => errors.push(page.url() + ' ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'https://api.github.com')
      return route.fulfill({
        json: {
          sha: 'abc123',
          content: Buffer.from('# Hello\n```sh\nhello --quick\n```').toString('base64'),
        },
      });
    if (url.origin !== 'https://svgwire.test') throw Error(url.origin);
    const path = url.pathname.slice(1);
    await route.fulfill({ path: resolve('apps/web/dist', path, ...(path.includes('.') ? [] : ['index.html'])) });
  });
  await mkdir('.taste-skill', { recursive: true });
  const go = async (slug) => {
    console.log('Checking', slug);
    await page.goto('https://svgwire.test/' + slug);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(240);
  };
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 940 });
    await go('');
    await page.screenshot({ path: '.taste-skill/home' + width + '.png' });
    if (width === 1440 && process.argv.includes('--social')) {
      await page.setViewportSize({ width: 1200, height: 630 });
      await page.addStyleTag({
        content:
          '.repo,.pitch .actions,.readout,.sequence,.bar nav,.tools{display:none!important}.hero{min-height:554px;padding-block:44px!important}.plate{color:var(--accent)!important}',
      });
      await page.screenshot({ path: 'apps/web/public/og-image.png' });
      if (process.argv.includes('--only-social')) break;
      await page.setViewportSize({ width, height: 940 });
      await go('');
    }
    for (const slug of [
      '',
      'studio',
      'check',
      'quickstart',
      'playground',
      'autopilot',
      'svg-to-react',
      'batch',
      'sprite',
    ]) {
      if (slug) await go(slug);
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1))
        errors.push('overflow ' + slug + ' ' + width);
      if (slug === 'quickstart') {
        if (width === 390) await click('Preview tutorial');
        const preview = page.frameLocator('iframe[title="Quickstart preview"]');
        const press = name => preview.getByRole('button', { name, exact: true }).press('Enter');
        for (const path of ['Vue', 'React']) {
          await press(path);
          await press('Run simulation');
          await press('Continue →');
          await preview.getByText('Explore the ' + path + ' starter').waitFor();
          await press('Run simulation');
          await preview.getByText('Simulation complete').waitFor();
          await press('Replay');
        }
        await click('Share & export');
        const link = await page.getByLabel('Player link').inputValue();
        await page.goto(link);
        await page.frameLocator('iframe').getByRole('button', { name: 'Run simulation' }).waitFor();
      }
      if (slug === 'studio') await page.screenshot({ path: '.taste-skill/studio' + width + '.png' });
    }
  }
  if (!process.argv.includes('--only-social')) {
    await go('');
    await click('Pause animation');
    await click('Verify');
    await click('Replay animation');
    await click('Switch to light mode');
    await page.waitForTimeout(400);
    await page.screenshot({ path: '.taste-skill/light.png' });
    await click('Menu');
    await page.getByRole('link', { name: 'Playground', exact: true }).first().click();
    for (const option of ['Read a record', 'List all IDs']) {
      await click(option);
      await click('Run simulation');
      await click('Reset');
    }
    await go('check');
    await page.locator('input[type="file"]').setInputFiles('apps/cli/src/example.yaml');
    const readme = await (await import('node:fs/promises')).readFile('README.md', 'utf8');
    const input = page.getByLabel('Paste README or terminal text');
    await input.fill(readme);
    await page.getByText('Commands match at line', { exact: false }).waitFor();
    await input.fill(readme.replace('exampledb get sample-001', 'exampledb old'));
    await page.getByText('Commands differ at line', { exact: false }).waitFor();
    await go('autopilot');
    const upload = page.getByLabel('Open CLI report');
    await upload.setInputFiles('apps/cli/runtime.json');
    await page.getByRole('alert').waitFor();
    const sampleRun = {
      project:'runtime',source:'sample',status:'passed',
      evidence:{version:1,owner:'svgwire',environment:'node',runner:'node-version',artifact:'sample',approval:'sample'},
      steps:[{id:'version',elapsedMs:12,status:'passed',exit:0}]
    };
    await upload.setInputFiles({name:'report.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sampleRun))});
    await page.getByText('Imported report · runtime · passed').waitFor();
    await click('Close report');
    await click('New output');
    await page.getByText('Previous output:', { exact: false }).waitFor();
    await go('');
    await page.getByLabel('Public GitHub repository').fill('owner/repo');
    await click('Import README');
    await click('Use example');
    await page.locator('dialog').waitFor({ state: 'hidden' });
    assert.equal(await page.getByLabel('Step 1', { exact: true }).inputValue(), 'hello --quick');
    const first = page.getByLabel('Step 1', { exact: true });
    await first.fill('hello --local');
    await click('Step options 1');
    await click('Duplicate');
    assert.equal(await page.locator('.line').count(), 2);
    await click('Undo');
    assert.equal(await page.locator('.line').count(), 1);
    await click('Redo');
    assert.equal(await page.locator('.line').count(), 2);
    await click('Appearance');
    await page.getByRole('button', { name: /paper/i }).click();
    await click('Script');
    await page.reload();
    await page.waitForSelector('astro-island[component-url*="Editor"]:not([ssr])');
    await page.waitForFunction(() => document.querySelector('#line-0')?.value === 'hello --local');
    await page.context().setOffline(true);
    await click('Replay');
    await click('Pause');
    await click('Full screen');
    await page.keyboard.press('Escape');
    await click('Export');
    const [file] = await Promise.all([page.waitForEvent('download'), click('Download Animated SVG')]);
    assert.equal(file.suggestedFilename(), 'demo.svg');
    await page.context().setOffline(false);
    await page.keyboard.press('Escape');
    await click('Import');
    await page.locator('dialog input[type="file"]').setInputFiles('apps/cli/src/example.yaml');
    await page.locator('dialog').waitFor({state:'hidden'});
    assert.equal(await first.inputValue(),'exampledb init --sample');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await go('studio');
    await page.getByRole('button', { name: 'Play', exact: true }).waitFor();
  }
  assert.deepEqual(errors, []);
  console.log('Browser checks passed');
} finally {
  await browser.close();
}
