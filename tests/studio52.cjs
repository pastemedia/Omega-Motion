const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1360, height: 820 } });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    await p.goto(process.env.EDITOR_URL);
    await p.click(".welcome button");
    await p.evaluate(() => seek(0));
    await p.click("#next", { modifiers: ["Shift"] });
    assert.equal(await p.evaluate(() => t), 10 / 30);
    await p.keyboard.press("Shift+ArrowLeft");
    assert.equal(await p.evaluate(() => t), 0);
    await p.click("#layout");
    await p.click("#toolbarSettings summary");
    await p.getByRole("button", { name: "Assembly", exact: true }).click();
    await p.selectOption("#toolSlots label:first-child select", "Snap");
    await p.fill("#deskName", "Dialogue");
    await p.click("#saveDesk");
    await p
      .locator("#toolbarSettings")
      .evaluate((el) => el.scrollIntoView({ block: "center" }));
    await p.screenshot({ path: "dist/Shortcuts52.png" });
    await p.click(".toolPresets button:first-child");
    await p.click("#deskList .grow");
    const pinned = () =>
      p
        .locator("#tools .pinnedTool")
        .evaluateAll((bs) => bs.map((b) => b.title));
    assert.deepEqual(await pinned(), [
      "Snap",
      "Ripple delete",
      "Duplicate",
      "Split",
    ]);
    await p.evaluate(() => {
      zoom = 120;
      timeline();
      area.scrollLeft = 80;
    });
    const rect = await p.locator("#scroll").boundingBox();
    const x = rect.x + 320,
      y = rect.y + 58;
    const anchor = () => p.evaluate(() => (area.scrollLeft + 320 - 85) / zoom);
    const before = await anchor();
    const snapshot = () => p.evaluate(() => JSON.stringify([project.clips, t]));
    const original = await snapshot();
    await p.mouse.move(x, y);
    await p.keyboard.down("Control");
    await p.mouse.wheel(0, -140);
    await p.keyboard.up("Control");
    await p.waitForFunction(() => zoom > 120);
    assert(Math.abs(before - (await anchor())) < 0.01);
    const prior = await p.evaluate(() => area.scrollLeft);
    await p.mouse.down({ button: "middle" });
    await p.mouse.move(x - 90, y, { steps: 5 });
    await p.mouse.up({ button: "middle" });
    assert.equal(await p.evaluate(() => area.scrollLeft), prior + 90);
    assert.equal(await snapshot(), original);
    await p.reload();
    await p.waitForFunction(
      () =>
        document.querySelector("#tools .pinnedTool") ||
        document.querySelector(".welcome button"),
    );
    if (await p.locator(".welcome button").isVisible())
      await p.click(".welcome button");
    assert.deepEqual(await pinned(), [
      "Snap",
      "Ripple delete",
      "Duplicate",
      "Split",
    ]);
    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    mobile.setDefaultTimeout(8000);
    mobile.on("pageerror", (e) => errors.push(e.message));
    await mobile.goto(process.env.EDITOR_URL);
    await mobile.tap(".welcome button");
    await mobile.evaluate(() => seek(0));
    await mobile.evaluate(() => seek(1.2));
    await mobile.screenshot({ path: "dist/Touch52.png" });
    const count = () => mobile.evaluate(() => project.clips.length);
    const initial = await count();
    await mobile.tap("#tools [title=Split]");
    assert.equal(await count(), initial + 1);
    await mobile.tap("#tools [title=Undo]");
    assert.equal(await count(), initial);
    await mobile.evaluate(() => seek(0));
    assert.deepEqual(
      await mobile
        .locator("#tools .pinnedTool")
        .evaluateAll((bs) => bs.map((b) => b.title)),
      ["Undo", "Split", "Trim left", "Trim right"],
    );
    const next = mobile.locator("#next");
    await next.tap();
    assert.equal(await mobile.evaluate(() => t), 1 / 30);
    const r = await next.boundingBox();
    assert(r.width >= 44 && r.height >= 44);
    const cdp = await mobile.context().newCDPSession(mobile);
    const touch = (type) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          type === "touchStart"
            ? [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }]
            : [],
      });
    await touch("touchStart");
    await mobile.waitForFunction(() => t >= 4 / 30);
    await touch("touchEnd");
    const released = await mobile.evaluate(() => t);
    await mobile.waitForTimeout(300);
    assert.equal(await mobile.evaluate(() => t), released);
    await touch("touchStart");
    await touch("touchCancel");
    await mobile.waitForTimeout(450);
    assert.equal(await mobile.evaluate(() => t), released);
    assert.deepEqual(errors, []);
    console.log(
      "Workspace shortcuts, anchored wheel zoom, pan, frame tap, repeat and cancellation passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
