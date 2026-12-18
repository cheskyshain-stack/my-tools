import assert from 'node:assert/strict';
import { BASE, launch } from './pw.mjs';

const browser = await launch();
const errors = [];
const expected = {
  everyday:['/groceries/','/qr-code/','/stopwatch/','/braille/'],
  money:['/rental-cash-flow/','https://caretrace-ownership.cheskyshain.chatgpt.site/','/finances/','/budget/','/prospr/','/market-edge/'],
  family:['/shain-family/','/birthday/','/school/','/rewards/','/care-log/','/qwikpen/'],
  work:['/hours/','/label-cropper/','/simcha-king/','/catering/'],
  jewish:['/learning/','/horizon/','/sunset-weather/','/torah-codes/'],
  play:['/music/','https://suno.com/@cjaffa','/chess/','/sudoku/','/tic-tac-toe/','/dreidel/','/mad-libs/']
};
const totalApps=Object.values(expected).flat().length;

function watch(page) {
  page.setDefaultTimeout(10000);
  page.on('pageerror',error => errors.push(error.message));
  page.on('console',message => {if (message.type() === 'error') errors.push(message.text());});
}
async function noOverflow(view) {
  const [width,viewport] = await view.locator('body').evaluate(() => [document.documentElement.scrollWidth,innerWidth]);
  assert.equal(width,viewport);
  const outside = await view.locator('.category:visible, .pin:visible, .app-row:visible').evaluateAll(nodes =>
    nodes.filter(node => node.getBoundingClientRect().right > innerWidth || node.getBoundingClientRect().left < 0).length
  );
  assert.equal(outside,0);
}
const category = (view,key) => view.locator('.category[href="#'+key+'"]');
const search = view => view.getByRole('searchbox',{name:'Search apps'});
const appLinks = view => view.locator('#result-apps a.tool').evaluateAll(links => links.map(link => link.getAttribute('href')));

try {
  const page = await browser.newPage({viewport:{width:1240,height:860}});
  watch(page);
  await page.goto(BASE+'/home/');
  assert.equal(await page.title(),'CJ Portal');
  assert.equal(await page.locator('.category').count(),6);
  assert.equal(await page.locator('.pin').count(),4);
  await noOverflow(page);

  await category(page,'money').click();
  await page.getByRole('heading',{name:'Money & Property',exact:true}).waitFor();
  assert.deepEqual(await appLinks(page),['/prospr/','/market-edge/']);
  await page.locator('#secretLogo').click({clickCount:3});
  assert.deepEqual(await appLinks(page),expected.money);
  const careTrace = page.locator('#result-apps a.tool').filter({hasText:'CareTrace'});
  assert.equal(await careTrace.getAttribute('target'),'_blank');
  assert.match(await careTrace.getAttribute('rel'),/noopener/);
  await careTrace.locator('img').evaluate(img => img.decode());
  assert.equal(await page.evaluate(() => localStorage.getItem('cjAppsHiddenToolsVisible')),'yes');
  await page.getByRole('link',{name:'Home',exact:true}).click();

  for (const [key,links] of Object.entries(expected)) {
    await category(page,key).click();
    await page.locator('#results').waitFor();
    assert.deepEqual(await appLinks(page),links);
    await page.getByRole('link',{name:'Home',exact:true}).click();
  }
  assert.equal(new Set(Object.values(expected).flat()).size,totalApps);

  for (const [width,height] of [[375,667],[393,760],[412,839]]) {
    await page.setViewportSize({width,height});
    await noOverflow(page);
    await category(page,'money').click();
    await careTrace.waitFor();
    await noOverflow(page);
    await page.getByRole('link',{name:'Home',exact:true}).click();
    await category(page,'family').click();
    await page.getByRole('heading',{name:'Family & Health',exact:true}).waitFor();
    await noOverflow(page);
    await page.getByRole('link',{name:'Home',exact:true}).click();
  }

  await search(page).fill('rent mortgage');
  assert.deepEqual(await appLinks(page),['/rental-cash-flow/']);
  await page.locator('#secretLogo').click({clickCount:3});
  assert.deepEqual(await appLinks(page),[]);
  await search(page).fill('CareTrace');
  assert.deepEqual(await appLinks(page),[]);
  await page.getByRole('button',{name:'Clear search'}).click();
  await page.getByRole('button',{name:'Edit pins'}).click();
  const editor = page.getByRole('dialog');
  await editor.getByRole('button',{name:'Pin Stopwatch',exact:true}).click();
  assert.equal(await editor.locator('#pin-count').textContent(),'5 pinned');
  await editor.getByRole('button',{name:'Done',exact:true}).click();
  await page.reload();
  assert.equal(await page.locator('.pin').count(),5);
  assert.equal(await page.locator('.pin[href="/stopwatch/"]').count(),1);
  assert.equal(await page.locator('.pin[href="/qr-code/"]').count(),1);

  await page.locator('#secretLogo').click({clickCount:3});
  await page.getByRole('button',{name:'Edit pins'}).click();
  const qrPin = editor.getByRole('button',{name:'Pin QR Code Creator',exact:true});
  await qrPin.click();
  assert.equal(await qrPin.getAttribute('aria-pressed'),'false');
  const unpinned = editor.locator('button[data-pin][aria-pressed="false"]');
  const names = await unpinned.evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')));
  for (const name of names) await editor.getByRole('button',{name,exact:true}).click();
  assert.equal(await editor.locator('#pin-count').textContent(),totalApps+' pinned');
  await editor.getByRole('button',{name:'Done',exact:true}).click();
  await page.reload();
  assert.equal(await page.locator('.pin').count(),totalApps);
  await page.setViewportSize({width:375,height:667});
  await noOverflow(page);
  await page.getByRole('button',{name:'Share',exact:true}).click();
  await page.locator('.cj-share.open .cj-share-qr').waitFor();
  await noOverflow(page);

  const shell = await browser.newPage({viewport:{width:375,height:667}});
  watch(shell);
  await shell.goto(BASE+'/');
  const home = shell.frameLocator('#shellFrame');
  await category(home,'play').click();
  assert.equal(await home.locator('a.tool[href="https://suno.com/@cjaffa"]').getAttribute('target'),'_blank');
  await home.locator('a.tool[href="/sudoku/"]').click();
  await shell.waitForURL(BASE+'/sudoku/');
  assert.equal(await shell.locator('#shellFrame').count(),1);
  await shell.goBack();
  await shell.waitForURL(BASE+'/');
  await home.getByRole('heading',{name:'Music & Games',exact:true}).waitFor();
  await shell.goForward();
  await shell.waitForURL(BASE+'/sudoku/');
  assert.deepEqual(errors,[]);
  console.log('Portal categories, hidden apps, pins, search, mobile layout, sharing, and app navigation verified.');
} finally {
  await browser.close();
}
