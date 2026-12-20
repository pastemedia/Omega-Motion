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
    await p.evaluate(() => scopeStudio());
    assert.equal(await p.locator("#charts canvas").count(), 4);
    await p.fill("#scopeSeek", "2");
    await p.screenshot({ path: "dist/Scopes.png" });
    await p.click("#close");
    await p.evaluate(() => motionPacks());
    await p.click("#templateEditor summary");
    await p.fill("#packTitle", "City lights");
    await p.fill("#packScale", "83");
    await p.selectOption("#packMotion", "Gentle");
    await p.fill("#templateName", "City");
    await p.click("#storeTemplate");
    await p.reload();
    await p.waitForSelector(".clip");
    await p.evaluate(() => motionPacks());
    await p.click("#templateEditor summary");
    await p.click("#templates .grow");
    assert.equal(await p.inputValue("#packTitle"), "City lights");
    assert.equal(await p.inputValue("#packScale"), "83");
    await p.screenshot({ path: "dist/Templates.png" });
    await p.click("#packApply");
    assert(await p.evaluate(() => current().graphicMotion === "Gentle"));
    await p.evaluate(() => historyStudio());
    await p.fill("#versionName", "First cut");
    await p.click("#snapshot");
    await p.waitForSelector("#versions button:has-text('First cut')");
    await p.screenshot({ path: "dist/Versions.png" });
    const original = await p.evaluate(() => project.id);
    await p.click("#versions button:has-text('First cut')");
    await p.waitForFunction((id) => project.id !== id, original);
    await p.waitForFunction(() => localStorage.last === project.id);
    await p.evaluate(async (id) => {
      await request(store("projects", true).delete(id));
      localStorage.last = id;
    }, original);
    await p.reload();
    await p.waitForSelector(".clip");
    assert(
      await p.evaluate(
        (id) => project.id !== id && project.name.startsWith("First cut"),
        original,
      ),
    );
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=0x00ff00:s=160x90:r=12:d=0.5",
      "-f",
      "lavfi",
      "-i",
      "color=red:s=16x16:r=12:d=0.5",
      "-filter_complex",
      "overlay=x='30+72*t':y=36",
      "-c:v",
      "libx264",
      "-y",
      "/tmp/move33.mp4",
    ]);
    await p.evaluate(() => activate(fresh()));
    await p.setInputFiles("#files", "/tmp/move33.mp4");
    await p.waitForFunction(
      () => current()?.kind === "video" && media(current()).el.readyState >= 2,
    );
    await p.evaluate(() => keyStudio());
    await p.selectOption("#keyMode", "Matte");
    assert(
      await p.evaluate(() => {
        const g = $("#keyResult").getContext("2d");
        return (
          g.getImageData(15, 15, 1, 1).data[0] < 10 &&
          g.getImageData(114, 132, 1, 1).data[0] > 245
        );
      }),
    );
    await p.selectOption("#keyMode", "Cutout");
    await p.screenshot({ path: "dist/Chroma.png" });
    await p.setViewportSize({ width: 360, height: 760 });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.screenshot({ path: "dist/ChromaPhone.png" });
    await p.setViewportSize({ width: 1360, height: 820 });
    await p.click("#applyKey");
    await p.evaluate(() => flowPanel());
    await p.fill("#sourceFPS", "12");
    await p.selectOption("#flowRate", ".5");
    await p.click("#enableFlow");
    assert(
      await p.evaluate(() => current().len === 1 && current().flowFPS === 12),
    );
    await p.evaluate(async () => unpack(new Blob([await packBytes()])));
    const download = p.waitForEvent("download", { timeout: 90000 });
    await p.evaluate(() => offlineExport(540, 24, 3000000));
    const file = await (await download).path();
    const raw = execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-i",
        file,
        "-vf",
        "scale=160:90",
        "-pix_fmt",
        "rgb24",
        "-f",
        "rawvideo",
        "-",
      ],
      { maxBuffer: 3000000 },
    );
    assert.equal(raw.length, 24 * 160 * 90 * 3);
    const positions = [0, 2, 4].map((i) => {
      const start = i * 160 * 90 * 3;
      assert(raw[start + 1] < 40);
      let x = 0,
        total = 0;
      for (let j = 0; j < 160 * 90; j++) {
        const r = raw[start + j * 3];
        if (r > 50) {
          x += r * (j % 160);
          total += r;
        }
      }
      return x / total;
    });
    console.log("Motion centres", positions);
    assert(positions[1] > positions[0] + 1 && positions[1] < positions[2] - 1);
    assert.deepEqual(errors, []);
    console.log("Scopes, templates, recovery, key and optical flow passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
