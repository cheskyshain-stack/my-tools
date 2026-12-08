import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { launch, BASE } from './pw.mjs';

const pages = execFileSync('git',['ls-files','*.html'],{
  cwd:new URL('../',import.meta.url),encoding:'utf8'
}).trim().split('\n');
const browser = await launch();
const queue = [...pages];
const errors = [];
const failures = [];

function bodyLightness(body) {
  const colors = node => {
    const style = getComputedStyle(node);
    const parse = value => (value.match(/[0-9.]+/g) || []).map(Number);
    return [parse(style.backgroundColor),...(style.backgroundImage.match(/rgba?\([^)]*\)/g) || []).map(parse)]
      .filter(color => color.length >= 3 && (color[3] ?? 1) >= .25);
  };
  const layers = [...colors(body), ...colors(document.documentElement)];
  const lightness = color => (Math.min(...color.slice(0,3))+Math.max(...color.slice(0,3)))/510;
  return layers.length ? Math.min(...layers.map(lightness)) : 1;
}
function cleanPath(file) {
  return file === 'index.html' ? '/' : '/'+file.replace(/\/index\.html$/,'/');
}

async function verifyRoutes() {
  const page = await browser.newPage({colorScheme:'dark',reducedMotion:'reduce'});
  page.on('pageerror',error => errors.push(page.url()+' '+error.message));
  page.on('response',response => {
    if (response.url().startsWith(BASE+'/') && response.status() >= 400) errors.push(response.status()+' '+response.url());
  });
  try {
    while (queue.length) {
      const file = queue.shift();
      try {
        await page.setViewportSize({width:375,height:667});
        await page.goto(BASE+cleanPath(file),{waitUntil:'domcontentloaded'});
        const body = file === 'index.html' ? page.frameLocator('#shellFrame').locator('body') : page.locator('body');
        await body.waitFor();
        assert.ok(await body.evaluate(bodyLightness) > .66,'Uses a light canvas with the device set to dark');
        for (const width of [375,393,412,1280]) {
          if (width !== 375) await page.setViewportSize({width,height:width === 1280 ? 900 : 839});
          const metrics = await body.evaluate(body => ({
            scroll:body.ownerDocument.documentElement.scrollWidth,
            viewport:innerWidth
          }));
          assert.equal(metrics.scroll,metrics.viewport,'Fits the '+width+'px screen');
        }
      } catch (error) {
        failures.push(file+' '+error.message);
      }
    }
  } finally {
    await page.close();
  }
}

try {
  await Promise.all(Array.from({length:4},verifyRoutes));
  const page = await browser.newPage({colorScheme:'dark',viewport:{width:412,height:839}});
  await page.addInitScript(() => {
    if (!localStorage.getItem('chess_settings_v1')) {
      localStorage.setItem('chess_settings_v1',JSON.stringify({appTheme:'dark',coords:false,boardTheme:'emerald'}));
    }
  });
  await page.goto(BASE+'/chess/');
  assert.equal(await page.locator('body').getAttribute('data-app-theme'),'light');
  assert.equal(await page.locator('body').getAttribute('data-board-theme'),'emerald');
  await page.goto(BASE+'/braille/');
  assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).colorScheme),'light');
  await page.locator('#darkBtn').click();
  assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).colorScheme),'dark');
  await page.locator('#darkBtn').click();
  assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).colorScheme),'light');
  assert.deepEqual(failures,[]);
  assert.deepEqual(errors,[]);
  console.log('Verified light surfaces and responsive layouts on '+pages.length+' CJ Portal pages.');
} finally {
  await browser.close();
}
