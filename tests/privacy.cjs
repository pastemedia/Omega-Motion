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
    p.setDefaultTimeout(30000);
    await p.evaluate(async () => {
      project = fresh();
      t = 0;
      refresh();
      const art = document.createElement("canvas");
      art.width = 800;
      art.height = 450;
      const g = art.getContext("2d");
      const sky = g.createLinearGradient(0, 0, 0, 450);
      ["#171333", "#774992", "#ffac80", "#272343", "#0e1025"].forEach((s, i) =>
        sky.addColorStop(i / 4, s),
      );
      g.fillStyle = sky;
      g.fillRect(0, 0, 800, 450);
      g.fillStyle = "#ffdab5";
      g.beginPath();
      g.arc(630, 160, 90, 0, 7);
      g.fill();
      g.fillStyle = "#302851";
      for (let x = 0; x < 800; x += 34)
        g.fillRect(x, 128 + 70 * Math.sin(x * 0.04), 32, 260);
      function box(x, y, w, h, r, col) {
        g.beginPath();
        g.roundRect(x, y, w, h, r);
        g.fillStyle = col;
        g.fill();
      }
      for (const x of [180, 687]) box(x, 325, 62, 80, 12, "#090a18");
      box(230, 96, 465, 218, 76, "#867ccd");
      box(246, 105, 433, 177, 70, "#151631");
      box(148, 210, 630, 166, 42, "#594fa4");
      box(149, 225, 628, 65, 20, "#171831");
      for (const x of [164, 593]) box(x, 238, 166, 20, 10, "#ff517a");
      box(334, 252, 256, 70, 9, "#13132a");
      box(342, 260, 240, 54, 4, "#f5f2db");
      g.fillStyle = "#0a0c20";
      g.font = "bold 44px monospace";
      g.fillText("WAVE 027", 356, 302);
      await importFiles([
        new File(
          [await new Promise((ok) => art.toBlob(ok))],
          "Night drive.png",
          { type: "image/png" },
        ),
      ]);
      current().len = 0.5;
      refresh();
    });
    const open = async () => {
      await p.keyboard.press("Control+k");
      await p.click('[aria-label="Privacy"]');
      await p.waitForFunction(() => !$("#applyPrivacy").disabled);
    };
    await open();
    await p.click("#privacy-plates");
    await p.waitForFunction(() => !$("#applyPrivacy").disabled);
    console.log(await p.innerText("#privacyStatus"));
    await p.click("#privacy-faces");
    await p.selectOption("#privacyEffect", "Mosaic");
    await p.fill('[aria-label="Intensity"]', "32");
    await p.waitForFunction(() => !$("#applyPrivacy").disabled);
    await p.screenshot({ path: "dist/Privacy.png" });
    await p.setViewportSize({ width: 360, height: 760 });
    await p.screenshot({ path: "dist/PrivacyPhone.png" });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth,
      ),
    );
    const count = await p.evaluate(
      () =>
        privacyRegions(
          { ...privacyDefaults(), faces: false, plates: true },
          current(),
          0,
          media(current()).el,
        ).filter((b) => Math.abs(b.x - 58) < 10 && Math.abs(b.y - 64) < 10)
          .length,
    );
    assert(count > 0);
    await p.click("#privacy-background");
    await p.waitForFunction(() => !$("#applyPrivacy").disabled);
    await p.selectOption("#privacyEffect", "Pixelate");
    await p.click("#cancelPrivacy");
    assert(await p.evaluate(() => !current().privacy));
    await p.setViewportSize({ width: 1280, height: 800 });
    await open();
    await p.click("#privacy-plates");
    await p.selectOption("#privacyEffect", "Solid");
    await p.fill('[aria-label="Feather"]', "0");
    await p.click("#applyPrivacy");
    const render = async () => {
      const download = p.waitForEvent("download", { timeout: 90000 });
      await p.evaluate(() => offlineExport(540, 24, 4000000));
      return (await download).path();
    };
    function sample(file, t) {
      const frame = execFileSync(
        "ffmpeg",
        [
          "-v",
          "error",
          "-ss",
          String(t),
          "-i",
          file,
          "-frames:v",
          "1",
          "-pix_fmt",
          "rgb24",
          "-f",
          "rawvideo",
          "-",
        ],
        { maxBuffer: 2e6 },
      );
      return (x, y) =>
        frame[(Math.floor(y * 540) * 960 + Math.floor(x * 960)) * 3 + 1];
    }
    const plate = sample(await render(), 0.25);
    console.log("Plate and sky", plate(0.58, 0.64), plate(0.81, 0.2));
    for (let x = 0.45; x < 0.71; x += 0.01) assert(plate(x, 0.64) < 30);
    assert(plate(0.81, 0.2) > 120);
    await p.evaluate(() => {
      project = fresh();
      t = 0;
      refresh();
    });
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x88aaff:s=320x180:r=24:d=1",
      "-c:v",
      "libx264",
      "-y",
      "/tmp/privacy27.mp4",
    ]);
    await p.setInputFiles("#files", "/tmp/privacy27.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    await p.evaluate(() => {
      current().subject = {
        follow: false,
        points: [
          { time: 0, x: 20, y: 50, score: 100, manual: true },
          { time: 1, x: 80, y: 50, score: 100, manual: true },
        ],
      };
    });
    await open();
    await p.click("#privacy-faces");
    await p.click("#addBox");
    await p.click("#privacy-track");
    await p.selectOption("#privacyEffect", "Solid");
    await p.fill('[aria-label="Feather"]', "0");
    await p.click("#applyPrivacy");
    await p.evaluate(async () => {
      if (validPrivacy({ ...current().privacy, strength: Infinity }, current()))
        throw Error("Invalid settings");
      historyStep(undo, redo);
      if (project.clips[0].privacy) throw Error("Undo");
      historyStep(redo, undo);
      await unpack(new Blob([await packBytes()]));
      if (!project.clips[0].privacy.regions[0].track) throw Error("Reopen");
    });
    const file = await render();
    for (const t of [0.25, 0.75]) {
      const read = sample(file, t);
      console.log("Tracked", t, read(0.35, 0.5), read(0.65, 0.5));
      assert(read(0.2 + 0.6 * t, 0.5) < 30 && read(0.8 - 0.6 * t, 0.5) > 120);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
