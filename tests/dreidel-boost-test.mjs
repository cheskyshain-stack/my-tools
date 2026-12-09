import assert from 'node:assert/strict';
import { BASE, launch } from './pw.mjs';

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 393, height: 760 }, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => {
  if (message.type() === 'error') errors.push(message.text());
});

try {
  const time = new Date('2026-12-09T00:00:00Z');
  await page.clock.install({ time });
  await page.clock.pauseAt(new Date(time.valueOf() + 1000));
  await page.addInitScript(() => {
    window.draws = 0;
    crypto.getRandomValues = buffer => {
      window.draws += 1;
      buffer[0] = 3; // Shin puts one piece in the pot.
      return buffer;
    };
  });
  await page.goto(BASE + '/dreidel/');
  const spin = page.locator('#spin');
  const stage = page.locator('.stage');
  const label = page.locator('#spin-label');
  const pot = page.locator('#pot');
  const draws = () => page.evaluate(() => window.draws);
  const angle = () => stage.locator('.rotor').evaluate(el => Number(el.style.transform.match(/-?[\d.]+/)?.[0] ?? -23));
  const tap = async () => {
    const box = await spin.boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const measureSpeed = async () => {
    await page.clock.runFor(32);
    const from = await angle();
    await page.clock.runFor(80);
    return (await angle() - from) / 80;
  };

  await page.getByRole('button', { name: 'Play together' }).tap();
  assert.equal(await label.textContent(), 'Start game & spin');
  await tap();
  assert.equal(await label.textContent(), 'Spin faster');
  const first = await measureSpeed();
  await tap();
  const second = await measureSpeed();
  await tap();
  const third = await measureSpeed();
  assert.ok(first > 0 && second > first + .15 && third > second + .15);
  assert.equal(await pot.textContent(), '2');
  assert.equal(await draws(), 1);

  // Holding Spin before the roll lands must never start the next player's turn.
  const box = await spin.boundingBox();
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }]
  });
  await page.clock.runFor(3500);
  await page.locator('.stage.fallen:not(.spinning)').waitFor();
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.clock.runFor(40);
  assert.equal(await draws(), 1);
  assert.equal(await pot.textContent(), '3');
  assert.equal(await label.textContent(), 'Spin for Player 2');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (let turn = 0; turn < 16; turn += 1) await tap();
  assert.equal(await draws(), 17);
  assert.match(await page.locator('#detail').textContent(), /Player 2 wins!/);
  assert.equal(await label.textContent(), 'New game & spin');
  await tap();
  assert.equal(await draws(), 18);
  assert.equal(await pot.textContent(), '3');
  assert.equal(await label.textContent(), 'Spin for Player 2');

  for (const width of [320, 375, 393, 412, 1240]) {
    await page.setViewportSize({ width, height: 760 });
    assert.ok(await spin.isVisible());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 375, height: 667 });
  const readPose = () => stage.evaluate(el => ({
    x: parseFloat(el.style.getPropertyValue('--body-x')),
    tilt: parseFloat(el.style.getPropertyValue('--tilt')),
    falling: el.classList.contains('fallen')
  }));
  const fallSides = [];
  const lateTilts = [];
  for (const phase of [.07, .57]) {
    await page.goto(BASE + '/dreidel/');
    await page.evaluate(seed => { Math.random = () => seed; }, phase);
    await tap();
    const positions = [];
    for (let sample = 0; sample < 20; sample += 1) {
      await page.clock.runFor(70);
      positions.push(await readPose());
      if (positions.at(-1).falling) break;
    }
    const beforeFall = positions.at(-2);
    assert.ok(positions.at(-1).falling);
    const fastTilt = Math.max(...positions.slice(0, 5).map(point => Math.abs(point.tilt)));
    assert.ok(fastTilt < 3, 'A fast spin should stay nearly upright');
    assert.ok(Math.abs(beforeFall.tilt) > fastTilt + 5, 'The wobble should grow as the spin slows');
    assert.ok(Math.max(...positions.map(point => point.x)) - Math.min(...positions.map(point => point.x)) > 15);
    await page.clock.runFor(450);
    const landed = await readPose();
    const side = Math.sign(beforeFall.tilt);
    assert.equal(landed.tilt, 86 * side);
    assert.equal(Math.sign(landed.x - positions.at(-1).x), side);
    assert.equal(await page.locator('#result').textContent(), 'Shin');
    fallSides.push(side);
    lateTilts.push(Math.abs(positions.at(-1).tilt));
  }
  assert.equal(new Set(fallSides).size, 2);
  assert.ok(Math.abs(lateTilts[0] - lateTilts[1]) > 2, 'Different spins should have different wobble');

  // Repeat the same tap, starting angle, letter, and animation random input.
  const spinTimes = [];
  for (let turn = 0; turn < 2; turn += 1) {
    await tap();
    let elapsed = 0;
    while (elapsed < 2000 && !(await readPose()).falling) {
      await page.clock.runFor(40);
      elapsed += 40;
    }
    assert.ok((await readPose()).falling);
    await page.clock.runFor(450);
    assert.equal(await page.locator('#result').textContent(), 'Shin');
    spinTimes.push(elapsed);
  }
  assert.ok(Math.abs(spinTimes[0] - spinTimes[1]) >= 100, 'Repeated letters should take different amounts of time');
  assert.deepEqual(errors, []);
  console.log('Verified spin boosts, scoring, reduced motion, and varied wobble and timing for spins that land on the same letter.');
} finally {
  await browser.close();
}
