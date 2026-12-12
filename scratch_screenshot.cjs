const { chromium } = require('./client/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--no-sandbox']
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const routes = [
    ['home', 'http://127.0.0.1:3000/'],
    ['about', 'http://127.0.0.1:3000/about'],
    ['catalogue', 'http://127.0.0.1:3000/catalogue'],
    ['contact', 'http://127.0.0.1:3000/contact'],
    ['notfound', 'http://127.0.0.1:3000/non-existent-page'],
  ];

  for (const [name, url] of routes) {
    console.log(`Navigating to ${name}: ${url}...`);
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `screenshot_${name}.png` });
    console.log(`Saved screenshot_${name}.png`);
  }

  await browser.close();
  console.log('All screenshots captured!');
})().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
