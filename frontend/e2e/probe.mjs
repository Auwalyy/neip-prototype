import { chromium } from '@playwright/test';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://localhost:3000/', { waitUntil: 'load', timeout: 60000 });
await p.waitForSelector('.leaflet-overlay-pane svg path', { timeout: 60000 }); await p.waitForTimeout(1500);
console.log(await p.evaluate(() => { const c = document.querySelector('.leaflet-container').getBoundingClientRect(); const g = document.querySelector('.leaflet-overlay-pane svg g').getBoundingClientRect(); return { container: [c.width, c.height], shapes: [Math.round(g.width), Math.round(g.height)] }; }));
await b.close();
