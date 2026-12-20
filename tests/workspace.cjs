const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { execFileSync } = require("node:child_process");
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
    await p.click("#laterEdit");
    assert.equal(await p.evaluate(() => t), 0.3);
    await p.click("#earlierEdit");
    await p.selectOption("#reviewFPS", "24");
    await p.click("#next");
    assert.equal(await p.evaluate(() => t), 1 / 24);
    await p.fill("#reviewSeek", "1");
    await p.click("#reviewIn");
    await p.fill("#reviewSeek", "1.4");
    await p.click("#reviewOut");
    await p.click("#play");
    await p.waitForTimeout(650);
    assert(await p.evaluate(() => playing && t >= 1 && t < 1.4));
    await p.click("#play");
    await p.click("#resetRange");
    assert.equal(await p.evaluate(() => review.loop), false);
    const width = () => p.locator("#viewer").evaluate((el) => el.clientWidth);
    const before = await width();
    await p.click("#focusView");
    assert((await width()) > before);
    await p.keyboard.press("Escape");
    assert.equal(await width(), before);
    await p.click("#binlistView");
    await p.click("#layout");
    await p.selectOption("#quality", "270");
    await p.selectOption("#laneSize", "Compact");
    await p.selectOption("#followHead", "Off");
    await p.fill("#deskName", "Rough cut");
    await p.click("#saveDesk");
    await p.keyboard.press("Escape");
    await p.click("#bingridView");
    await p.selectOption("#reviewFPS", "60");
    await p.click("#layout");
    await p.selectOption("#quality", "540");
    await p.selectOption("#laneSize", "Large");
    await p.selectOption("#followHead", "On");
    await p.click("#deskList .grow");
    assert.deepEqual(
      await p.evaluate(() => [
        deskPrefs.density,
        deskPrefs.follow,
        deskPrefs.thumbs,
        deskPrefs.fps,
        localStorage.previewHeight,
      ]),
      ["Compact", false, "listView", 24, "270"],
    );
    await p.click("#layout");
    await p.click('#deskList [title="Delete Rough cut"]');
    assert.equal(await p.locator("#deskList button").count(), 0);
    await p.keyboard.press("Escape");
    await p.setInputFiles("#files", ["docs/Transitions.mp4", "web/mark.png"]);
    await p.waitForFunction(() => assets.size === 2);
    await p.selectOption("#mediaKind", "Image");
    assert.equal(await p.locator("#bin .tile").count(), 1);
    await p.fill("#filterMedia", "transition");
    await p.click("#dropHint");
    await p.selectOption("#mediaOrder", "Name");
    assert.equal(
      await p.locator("#bin .tile").first().getAttribute("data-kind"),
      "image",
    );
    await p.selectOption("#mediaOrder", "Duration");
    assert.equal(
      await p.locator("#bin .tile").first().getAttribute("data-kind"),
      "video",
    );
    await p.click("#binbigView");
    await p.waitForTimeout(450);
    await p.screenshot({ path: "dist/Media.png" });
    for (const [width, height] of [
      [820, 1000],
      [320, 700],
      [360, 760],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      await p.click('[data-open="library"]');
      await p.waitForSelector("#library.open");
      if (width === 820) await p.screenshot({ path: "dist/Tablet.png" });
      await p.evaluate(() => closePanels());
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.click("#tools [aria-label='Fit timeline']");
    }
    await p.evaluate(() => {
      project.clips[0].len = 1200;
      fitTimeline();
    });
    assert(
      await p.evaluate(() => zoom > 0 && zoom * end() + 85 <= area.clientWidth),
    );
    await p.evaluate(() => {
      project = fresh();
      project.clips = [{ ...baseClip("scene", 0, 0, 1), scene: 0 }];
      t = 0.2;
      refresh();
      markReview(true);
      seek(0.45);
      markReview(false);
    });
    const output = p.waitForEvent("download", { timeout: 90000 });
    await p.evaluate(() => offlineExport(540, 24, 4000000));
    const path = await (await output).path();
    assert.equal(
      +execFileSync("ffprobe", [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=nb_frames",
        "-of",
        "csv=p=0",
        path,
      ]),
      24,
    );
    assert.deepEqual(errors, []);
    console.log(
      "Workspace, playback, media filters and full-length export passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
