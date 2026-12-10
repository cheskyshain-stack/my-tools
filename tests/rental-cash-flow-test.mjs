import assert from 'node:assert/strict';
import { BASE, launch } from './pw.mjs';

const browser = await launch();
const route = '/rental-cash-flow/';
const store = 'cjRentalCashFlowV1';
const now = new Date('2026-12-08T12:00:00Z');
const errors = [];
const context = await browser.newContext({ timezoneId:'UTC', viewport:{width:1360,height:920} });

async function open(page, path) {
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.clock.setFixedTime(now);
  await page.goto(BASE+path);
}
async function amount(page, id, expected) {
  assert.equal(await page.locator('#'+id).textContent(),expected,id);
}
async function navigate(page, section) {
  await page.getByRole('navigation',{name:'Rental Cash Flow'}).getByRole('link',{name:section,exact:true}).click();
  await page.locator('#view-'+section.toLowerCase()).waitFor();
  // These regression checks inspect the detailed bank forecast as well.
  if(section==='Dashboard') await page.locator('#bank-details, #property-details').evaluateAll(nodes=>nodes.forEach(node=>node.open=true));
}
async function finish(page, name) {
  await page.getByRole('button',{name,exact:true}).click();
  await page.locator('dialog').waitFor({state:'hidden'});
}
async function month(page, value) {
  await page.locator('#month').fill(value);
  await page.locator('#month').dispatchEvent('change');
}
async function setPlan(page, button, payment, due, deadline) {
  await page.getByRole('button',{name:button,exact:true}).click();
  await page.getByLabel('Monthly amount ($)').fill(payment);
  await page.locator('input[name=day]').fill(due);
  if (deadline) await page.getByLabel('Pay by day (optional)').fill(deadline);
  await finish(page,'Save monthly plan');
}
async function verifyWidth(page) {
  const widths = await page.evaluate(() => [document.documentElement.scrollWidth,innerWidth]);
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
  await navigate(page,'Setup');
  await page.locator('#opening-button').click();
  await page.getByLabel('Opening balance ($)').fill('1000');
  await page.getByLabel('Starting date').fill('2026-12-01');
  await finish(page,'Save balance');
  await page.getByRole('button',{name:'Add property',exact:true}).click();
  await page.getByLabel('Property name').fill('Oak Street');
  await page.getByLabel('Mortgage servicer (optional)').fill('Example Bank');
  await finish(page,'Save property');
  await setPlan(page,'Set rent','2600','10');
  await page.getByRole('button',{name:'Set mortgage',exact:true}).click();
  assert.equal(await page.getByLabel('Due day of month').inputValue(),'1');
  await page.getByLabel('Monthly amount ($)').fill('2000');
  await page.getByLabel('Pay by day (optional)').fill('15');
  await finish(page,'Save monthly plan');

  await navigate(page,'Dashboard');
  await amount(page,'actual-balance','$1,000.00');
  await amount(page,'projected-balance','$1,600.00');
  await amount(page,'needed-balance','$0.00');
  assert.match(await page.locator('#needed-actual').textContent(),/\$1,000\.00/);
  assert.match(await page.locator('#expected-list').innerText(),/Due Dec 1, 2026 · Pay by Dec 15, 2026/);
  assert.match(await page.locator('#forecast-dates').innerText(),/Dec 15, 2026[\s\S]*\$2,000\.00/);

  const rent = page.locator('#expected-list .transaction').filter({hasText:'Rent'});
  await rent.getByRole('button',{name:'Record receipt'}).click();
  await page.locator('#view-transactions').waitFor();
  assert.match(await page.getByLabel('Apply to planned item').inputValue(),/^monthly:/);
  assert.equal(Number(await page.getByLabel('Actual amount ($)').inputValue()),2600);
  await page.getByLabel('Actual amount ($)').fill('600');
  await finish(page,'Save transaction');
  assert.match(await page.locator('#actual-list').innerText(),/Dec 8, 2026[\s\S]*\$600\.00/);
  assert.equal(await page.locator('#actual-list .actual-row').count(),1);

  await page.getByRole('button',{name:'Other transaction',exact:true}).click();
  const planSelector = page.getByLabel('Apply to planned item');
  const rentOption = await planSelector.locator('option').filter({hasText:'December 2026 · Oak Street · Rent'}).getAttribute('value');
  await planSelector.selectOption(rentOption);
  assert.equal(Number(await page.getByLabel('Actual amount ($)').inputValue()),2000);
  const mortgageOption = await planSelector.locator('option').filter({hasText:'December 2026 · Oak Street · Mortgage'}).getAttribute('value');
  await planSelector.selectOption(mortgageOption);
  assert.equal(Number(await page.getByLabel('Actual amount ($)').inputValue()),2000);
  await planSelector.selectOption('');
  assert.equal(await page.getByLabel('Actual amount ($)').inputValue(),'');
  await finish(page,'Cancel');

  await page.getByRole('button',{name:'Other transaction',exact:true}).click();
  await page.getByLabel('Description').fill('Repair');
  await page.getByLabel('Actual amount ($)').fill('100');
  await finish(page,'Save transaction');
  await navigate(page,'Dashboard');
  await amount(page,'actual-balance','$1,500.00');
  await amount(page,'projected-balance','$1,500.00');
  assert.match(await rent.innerText(),/\$2,000\.00 open/);

  await month(page,'2027-01');
  const januaryMortgage = page.locator('#expected-list .transaction').filter({hasText:'Due Jan 1, 2027'});
  assert.match(await januaryMortgage.innerText(),/Pay by Jan 15, 2027/);
  await amount(page,'projected-balance','$2,100.00');
  await navigate(page,'Transactions');
  assert.equal(await page.locator('#actual-list .actual-row').count(),0);

  await navigate(page,'Setup');
  await setPlan(page,'Edit mortgage','2100','1','15');
  await navigate(page,'Dashboard');
  assert.match(await januaryMortgage.innerText(),/\$2,100\.00/);
  await amount(page,'projected-balance','$2,000.00');
  await month(page,'2026-12');
  assert.match(await page.locator('#expected-list .transaction').filter({hasText:'Mortgage'}).innerText(),/\$2,000\.00/);
  await amount(page,'projected-balance','$1,500.00');

  await navigate(page,'Transactions');
  const actualRent = page.locator('#actual-list .actual-row').filter({hasText:'Rent'});
  await actualRent.getByRole('button',{name:'Edit transaction'}).click();
  assert.equal(Number(await page.getByLabel('Actual amount ($)').inputValue()),600);
  await page.getByLabel('Actual amount ($)').fill('700');
  await finish(page,'Save transaction');
  await navigate(page,'Dashboard');
  await amount(page,'actual-balance','$1,600.00');
  assert.match(await rent.innerText(),/\$1,900\.00 open/);
  page.once('dialog',confirmation => confirmation.accept());
  await rent.getByRole('button',{name:'Close remainder'}).click();
  await rent.getByRole('button',{name:'Reopen'}).waitFor();
  await amount(page,'projected-balance','-$400.00');
  await page.locator('#bank-details').evaluate(node=>node.open=true);
  await page.locator('#outlook-deposit').click();
  await page.getByRole('heading',{name:'Add personal deposit'}).waitFor();
  assert.equal(await page.getByLabel('Type',{exact:true}).inputValue(),'deposit');
  assert.equal(await page.getByLabel('Apply to planned item').isVisible(),false);
  assert.equal(await page.getByLabel('Property',{exact:true}).isVisible(),false);
  await page.getByLabel('Actual amount ($)').fill('250');
  await finish(page,'Save transaction');
  const deposit = page.locator('#actual-list .actual-row').filter({hasText:'Personal deposit'});
  assert.match(await deposit.innerText(),/Dec 8, 2026[\s\S]*\+\$250\.00/);
  assert.match(await page.locator('#actual-summary').innerText(),/Income received\s+\$700\.00[\s\S]*Personal deposits\s+\$250\.00/);
  await navigate(page,'Dashboard');
  await amount(page,'actual-balance','$1,850.00');
  await amount(page,'projected-balance','-$150.00');
  await amount(page,'needed-balance','$150.00');
  await navigate(page,'Transactions');
  await deposit.getByRole('button',{name:'Edit transaction'}).click();
  await page.getByLabel('Actual amount ($)').fill('300');
  await finish(page,'Save transaction');
  await page.getByRole('button',{name:'Other transaction',exact:true}).click();
  await page.getByLabel('Type',{exact:true}).selectOption('deposit');
  assert.equal(await page.getByLabel('Apply to planned item').isVisible(),false);
  assert.equal(await page.getByLabel('Description').inputValue(),'Personal deposit');
  await finish(page,'Cancel');
  await navigate(page,'Dashboard');
  await amount(page,'actual-balance','$1,900.00');
  await rent.getByRole('button',{name:'Reopen'}).click();
  await rent.getByRole('button',{name:'Close remainder'}).waitFor();
  await amount(page,'projected-balance','$1,800.00');

  await navigate(page,'Setup');
  await page.getByRole('button',{name:'Add planned item'}).click();
  await page.getByLabel('Description').fill('Property tax');
  await page.getByLabel('Expected amount ($)').fill('300');
  await page.getByLabel('Due / expected date').fill('2026-12-22');
  await finish(page,'Save plan');
  await navigate(page,'Dashboard');
  await amount(page,'projected-balance','$1,500.00');

  await month(page,'2027-02');
  await navigate(page,'Setup');
  await setPlan(page,'Edit mortgage','2100','31','31');
  await navigate(page,'Dashboard');
  assert.match(await page.locator('#expected-list').innerText(),/Due Feb 28, 2027 · Pay by Feb 28, 2027/);
  await month(page,'2026-12');
  await page.reload();
  await amount(page,'actual-balance','$1,900.00');
  await amount(page,'projected-balance','$1,500.00');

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
  await finish(page,'Restore backup');
  await month(page,'2026-12');
  await amount(page,'actual-balance','$1,900.00');
  await amount(page,'projected-balance','$1,500.00');

  await navigate(page,'Transactions');
  assert.match(await page.locator('#actual-summary').innerText(),/Personal deposits\s+\$300\.00/);
  await deposit.getByRole('button',{name:'Edit transaction'}).click();
  page.once('dialog',confirmation => confirmation.accept());
  await finish(page,'Delete transaction');
  await navigate(page,'Dashboard');
  await amount(page,'actual-balance','$1,600.00');
  await amount(page,'projected-balance','$1,200.00');
  await verifyWidth(page);
  for (const [width,height] of [[375,667],[393,760],[412,839]]) {
    await page.setViewportSize({width,height});
    for (const section of ['Setup','Dashboard','Transactions']) {
      await navigate(page,section);
      await verifyWidth(page);
    }
    await page.locator('#add-button').click();
    await verifyWidth(page);
    await page.getByRole('button',{name:'Close',exact:true}).click();
    await page.locator('#actual-deposit').click();
    await verifyWidth(page);
    await page.getByRole('button',{name:'Close',exact:true}).click();
    await navigate(page,'Setup');
    await page.getByRole('button',{name:'Edit mortgage',exact:true}).click();
    await verifyWidth(page);
    await page.getByRole('button',{name:'Close',exact:true}).click();
  }

  const legacy = {version:1,opening:{date:'2026-12-01',amount:100000},properties:[{id:'birch',name:'Birch Street'}],rows:[
    {id:'legacy-rent',property:'birch',kind:'rent',name:'Birch rent',due:'2026-12-13',expected:180000,note:'',closed:null,source:null,
      payments:[{id:'receipt',date:'2026-12-05',amount:120000,note:''}]},
    {id:'legacy-mortgage',property:'birch',kind:'mortgage',name:'Birch mortgage',due:'2026-12-13',expected:160000,note:'',closed:null,source:null,payments:[]}
  ]};
  await page.evaluate(({key,data}) => localStorage.setItem(key,JSON.stringify(data)),{key:store,data:legacy});
  await page.goto(BASE+route);
  await page.locator('#bank-details, #property-details').evaluateAll(nodes=>nodes.forEach(node=>node.open=true));
  await amount(page,'actual-balance','$2,200.00');
  assert.match(await page.locator('#expected-list').innerText(),/Due Dec 13, 2026/);
  await month(page,'2027-01');
  assert.match(await page.locator('#expected-list').innerText(),/Due Jan 1, 2027/);
  assert.equal(await page.locator('#expected-list .transaction').count(),4);
  await month(page,'2026-12');
  await navigate(page,'Transactions');
  assert.equal(await page.locator('#actual-list .actual-row').count(),1);
  assert.match(await page.locator('#actual-list').innerText(),/Dec 5, 2026[\s\S]*\$1,200\.00/);
  await navigate(page,'Setup');
  await page.getByRole('button',{name:'Edit mortgage',exact:true}).click();
  await page.getByLabel('Applies from').fill('2026-12');
  await page.getByLabel('Pay by day (optional)').fill('15');
  await finish(page,'Save monthly plan');
  await navigate(page,'Dashboard');
  assert.equal(await page.locator('#expected-list .transaction').count(),2);
  assert.match(await page.locator('#expected-list').innerText(),/Due Dec 1, 2026 · Pay by Dec 15, 2026/);

  const portal = await context.newPage();
  await open(portal,'/');
  const frame = portal.frameLocator('#shellFrame');
  await frame.locator('#secretLogo').waitFor();
  const card = frame.locator('a[href="'+route+'"]');
  assert.equal(await card.isVisible(),false);
  await frame.locator('#secretLogo').click({clickCount:3});
  await frame.locator('.category[href="#money"]').click();
  await card.click();
  await frame.getByRole('heading',{name:'Rental Cash Flow',exact:true}).waitFor();
  await portal.waitForURL('**'+route);
  await frame.getByRole('link',{name:'Setup',exact:true}).click();
  await frame.getByRole('heading',{name:'Properties and monthly plans'}).waitFor();
  await portal.evaluate(() => history.back());
  await frame.getByRole('heading',{name:'Money in the account',exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('Recurring schedules, deadlines, personal deposits, actual ledger, legacy data, backups, and mobile navigation verified.');
} finally {
  await browser.close();
}
