import assert from 'node:assert/strict';
import { BASE, launch } from './pw.mjs';

const browser = await launch();
const route = '/rental-cash-flow/';
const store = 'cjRentalCashFlowV1';
const now = new Date('2026-12-08T12:00:00Z');
const errors = [];
const context = await browser.newContext({ timezoneId:'UTC', viewport:{width:1360,height:920} });

function watch(page) {
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
}
async function amount(page, id, expected) {
  assert.equal(await page.locator('#'+id).textContent(), expected, id);
}
async function open(page, path) {
  watch(page);
  await page.clock.setFixedTime(now);
  await page.goto(BASE+path);
}
async function setOpening(page, balance, date) {
  await page.locator('#opening-button').click();
  await page.locator('input[name="amount"]').fill(balance);
  await page.locator('input[name="date"]').fill(date);
  await page.getByRole('button',{name:'Save balance'}).click();
  await page.locator('dialog').waitFor({state:'hidden'});
}
async function add(page, title, kind, expected, due, actual, property) {
  await page.locator('#add-button').click();
  await page.getByLabel('Description').fill(title);
  await page.getByLabel('Type',{exact:true}).selectOption(kind);
  if (property) await page.getByLabel('Property',{exact:true}).selectOption({label:property});
  if (expected) await page.getByLabel('Expected amount ($)').fill(expected);
  await page.getByLabel('Due / expected date').fill(due);
  if (actual) await page.getByLabel('Actual amount ($)').fill(actual);
  await page.getByRole('button',{name:'Save transaction'}).click();
  await page.locator('dialog').waitFor({state:'hidden'});
}
async function month(page, value) {
  await page.locator('#month').fill(value);
  await page.locator('#month').dispatchEvent('change');
}
async function verifyWidth(page) {
  const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.ok(widths[0] <= widths[1], 'horizontal overflow: '+widths.join(' > '));
  const spills = await page.locator('main section, .metric, dialog[open]').evaluateAll(elements =>
    elements.filter(el => el.getBoundingClientRect().right > innerWidth+1).length
  );
  assert.equal(spills,0);
}

try {
  const page = await context.newPage();
  await open(page,route);
  assert.equal(await page.title(),'Rental Cash Flow | CJ Portal');
  await setOpening(page,'1000','2026-12-01');
  await page.getByRole('button',{name:'Manage',exact:true}).click();
  await page.getByLabel('New property name').fill('Oak Street');
  await page.getByRole('button',{name:'Add property'}).click();
  await page.getByRole('button',{name:'Edit',exact:true}).waitFor();
  await page.getByRole('button',{name:'Close',exact:true}).click();

  await add(page,'Monthly mortgage','mortgage','2000','2026-12-10',null,'Oak Street');
  await add(page,'Monthly rent','rent','2600','2026-12-15',null,'Oak Street');
  await amount(page,'actual-balance','$1,000.00');
  await amount(page,'projected-balance','$1,600.00');
  await amount(page,'needed-balance','$1,000.00');
  assert.match(await page.locator('#forecast-dates').innerText(), /-\$1,000\.00/);

  const rent = page.locator('.transaction').filter({hasText:'Monthly rent'});
  await rent.getByRole('button',{name:'Record receipt'}).click();
  await page.getByLabel('Actual amount ($)').fill('600');
  await page.getByRole('button',{name:'Save receipt'}).click();
  await page.locator('dialog').waitFor({state:'hidden'});
  await amount(page,'actual-balance','$1,600.00');
  await amount(page,'projected-balance','$1,600.00');
  await amount(page,'needed-balance','$400.00');
  assert.match(await rent.innerText(), /\$2,000\.00 open/);

  await add(page,'Repair','expense',null,'2026-12-08','100');
  await amount(page,'actual-balance','$1,500.00');
  await amount(page,'projected-balance','$1,500.00');
  await month(page,'2027-01');
  await page.getByRole('button',{name:'Copy prior rent & mortgages'}).click();
  await page.getByRole('button',{name:'Copy plan'}).click();
  await page.locator('dialog').waitFor({state:'hidden'});
  await amount(page,'actual-balance','$1,500.00');
  await amount(page,'projected-balance','$2,100.00');
  await page.getByRole('button',{name:'Copy prior rent & mortgages'}).click();
  await page.getByRole('button',{name:'Copy plan'}).click();
  await page.locator('dialog').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).rows.length,store),5);
  await month(page,'2026-12');

  const mortgage = page.locator('.transaction').filter({hasText:'Monthly mortgage'});
  await mortgage.getByRole('button',{name:'Details'}).click();
  await page.getByLabel('Expected amount ($)').fill('2100');
  await page.getByRole('button',{name:'Save changes'}).click();
  await page.locator('dialog').waitFor({state:'hidden'});
  await amount(page,'projected-balance','$1,400.00');
  await amount(page,'needed-balance','$600.00');

  await rent.getByRole('button',{name:'Details'}).click();
  await page.getByLabel('Close any remaining balance').check();
  await page.getByRole('button',{name:'Save changes'}).click();
  await page.locator('dialog').waitFor({state:'hidden'});
  await amount(page,'projected-balance','-$600.00');
  await page.reload();
  await amount(page,'actual-balance','$1,500.00');
  await amount(page,'projected-balance','-$600.00');

  await page.getByRole('combobox',{name:'Filter by property'}).selectOption({label:'Oak Street'});
  assert.equal(await page.locator('.transaction').count(),2);
  await amount(page,'actual-balance','$1,500.00');
  await page.getByRole('combobox',{name:'Filter by transaction status'}).selectOption('open');
  assert.equal(await page.locator('.transaction').count(),1);

  await page.getByRole('button',{name:'Backup',exact:true}).click();
  const pendingDownload = page.waitForEvent('download');
  await page.getByRole('button',{name:'Download backup'}).click();
  const download = await pendingDownload;
  assert.equal(download.suggestedFilename(),'rental-cash-flow-2026-12-08.json');
  const backupPath = await download.path();
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await page.evaluate(key => localStorage.removeItem(key),store);
  await page.reload();
  await amount(page,'actual-balance','–');
  await page.getByRole('button',{name:'Backup',exact:true}).click();
  await page.getByLabel('Backup file to restore').setInputFiles(backupPath);
  page.once('dialog',confirmation => confirmation.accept());
  await page.getByRole('button',{name:'Restore backup'}).click();
  await page.locator('dialog').waitFor({state:'hidden'});
  await month(page,'2026-12');
  await amount(page,'actual-balance','$1,500.00');

  await verifyWidth(page);
  for (const [width,height] of [[375,667],[393,760],[412,839]]) {
    await page.setViewportSize({width,height});
    await verifyWidth(page);
    await page.locator('#add-button').click();
    await verifyWidth(page);
    await page.getByRole('button',{name:'Close',exact:true}).click();
  }

  const portal = await context.newPage();
  await open(portal,'/');
  const frame = portal.frameLocator('#shellFrame');
  await frame.locator('#secretLogo').waitFor();
  const card = frame.locator('a[href="'+route+'"]');
  assert.equal(await card.isVisible(),false);
  await frame.locator('#secretLogo').click({clickCount:3});
  await frame.locator('.tab[data-page="1"]').click();
  await card.click();
  await frame.getByRole('heading',{name:'Rental Cash Flow',exact:true}).waitFor();
  await portal.waitForURL('**'+route);
  assert.deepEqual(errors,[]);
  console.log('Rental cash flow calculations, editing, backup, mobile widths, and portal verified.');
} finally {
  await browser.close();
}
