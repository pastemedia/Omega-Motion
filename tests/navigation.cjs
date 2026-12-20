const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1360, height: 790 } });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(process.env.EDITOR_URL);
    await p.click(".welcome button");
    await p.keyboard.press("Control+k");
    assert.equal(await p.locator("#actions button").count(), 43);
    await p.screenshot({ path: "dist/Tools.png" });
    await p.fill("#toolSearch", "subtitles");
    await p.selectOption("#toolGroup", "Text");
    assert.equal(await p.locator("#actions button").count(), 3);
    await p.fill("#toolSearch", "none-here");
    assert.equal(await p.locator("#actions button").count(), 0);
    await p.click("#close");
    await p.keyboard.press("m");
    await p.fill("#cueName", "Intro <test>");
    await p.fill("#cueTime", "3");
    await p.click("#saveCue");
    await p.waitForFunction(() => project.markers?.length === 1);
    await p.reload();
    await p.click(".cue");
    assert.equal(await p.evaluate(() => t), 3);
    await p.evaluate(async () => {
      await unpack(new Blob([await packBytes()]));
      seek(0);
    });
    const box = await p.locator(".clip.scene").first().boundingBox();
    const delta = await p.evaluate(() => zoom * 3 - 4);
    await p.mouse.move(box.x + 20, box.y + 16);
    await p.mouse.down();
    await p.mouse.move(box.x + 20 + delta, box.y + 16, { steps: 8 });
    await p.mouse.up();
    assert.equal(await p.evaluate(() => project.clips[0].at), 3);
    await p.keyboard.press("Control+z");
    await p.keyboard.press("]");
    assert.equal(await p.evaluate(() => t), 3);
    await p.evaluate(() => rippleSegment(1, 2));
    assert.equal(await p.evaluate(() => project.markers[0].time), 2);
    await p.keyboard.press("Control+z");
    assert.equal(await p.evaluate(() => project.markers[0].time), 3);
    await p.setViewportSize({ width: 360, height: 740 });
    await p.click('[aria-label="Timeline markers"]');
    await p.click("#cueList button:last-child");
    await p.fill("#cueTime", "999");
    await p.click("#saveCue");
    assert(await p.textContent("#cueWarning"));
    await p.click("#close");
    await p.selectOption("#ratio", "9:16");
    await p.click("#export");
    await p.selectOption("#delivery", "Fast motion");
    assert.match(await p.textContent("#estimate"), /1080 × 1920 · 60 fps/);
    await p.fill("#rate", "12");
    assert.equal(await p.inputValue("#delivery"), "Custom");
    await p.selectOption("#delivery", "Review copy");
    assert.match(await p.textContent("#estimate"), /540 × 960 · 24 fps/);
    await p.screenshot({ path: "dist/Delivery.png" });
    await p.click("#close");
    await p.click('[aria-label="Creator tools"]');
    await p.fill("#toolSearch", "background export");
    await p.press("#toolSearch", "Enter");
    await p.waitForSelector("#jobs");
    assert.deepEqual(errors, []);
    console.log(
      "Tool search, markers, project round trip, ripple, undo and delivery settings passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
