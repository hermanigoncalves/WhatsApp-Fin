import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(new URL('../../package.json', import.meta.url));
const { chromium } = require('playwright');

const svgPath = resolve(__dirname, '../public/og-finalzap.svg');
const pngPath = resolve(__dirname, '../public/og-finalzap.png');
const svgContent = readFileSync(svgPath, 'utf8');

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  await page.setContent(
    `<!doctype html><html><body style="margin:0;padding:0;overflow:hidden;background:#07291F;">${svgContent}</body></html>`,
    { waitUntil: 'load' }
  );
  await page.screenshot({ path: pngPath, type: 'png' });
} finally {
  await browser.close();
}

console.log('Generated:', pngPath);
