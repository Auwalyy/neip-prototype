// Ad-hoc screenshot helper: node e2e/screens.mjs <outDir> [path...]
import { chromium } from '@playwright/test';
const [out, ...paths] = process.argv.slice(2);
const browser = await chromium.launch();
for (const [w, h, tag] of [[1440, 900, 'desktop'], [390, 844, 'mobile']]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('console', (m) => m.type() === 'error' && console.log(`[console ${tag}]`, m.text()));
  page.on('pageerror', (e) => console.log(`[pageerror ${tag}]`, e.message));
  for (const p of paths) {
    await page.goto(`http://localhost:3000/${p.replace(/^\//, "")}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 0) console.log(`[overflow ${tag}] ${p}: ${overflow}px`);
    await page.screenshot({ path: `${out}/${tag}_${p.replace(/[/?=&]/g, "_") || "home"}.png`, fullPage: true });
  }
  await page.close();
}
await browser.close();
