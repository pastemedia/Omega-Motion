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
    await p.evaluate(() => {
      const s = neutralColour();
      if (
        !validColour(s) ||
        validColour({ ...s, curves: [[1]] }) ||
        validColour({ ...s, mask: { ...s.mask, width: 0 } })
      )
        throw Error("Grade validation");
      const d = new ImageData(256, 1);
      for (let i = 0; i < 256; i++) d.data.set([i, 255 - i, 128, 255], i * 4);
      const initial = d.data.slice();
      colourPixels(d, s);
      if (initial.some((v, i) => d.data[i] !== v))
        throw Error("Neutral grade drift");
      s.curves[1][2] = 220;
      colourPixels(d, s);
      if (d.data[512] !== 220 || d.data[513] !== 127 || d.data[514] !== 128)
        throw Error("RGB curve");
      for (const shape of ["Ellipse", "Box", "Gradient"]) {
        const mask = { ...s.mask, shape, soft: 50 },
          fn = maskSampler(mask, 100, 100);
        if (
          shape !== "Gradient" &&
          (fn(50, 50) !== 1 || Math.abs(fn(82, 50) - 0.5) > 0.01)
        )
          throw Error("Feather");
        if (shape === "Gradient" && fn(50, 50) !== 0.5) throw Error("Gradient");
        const inv = maskSampler({ ...mask, invert: true }, 100, 100);
        if (Math.abs(fn(75, 30) + inv(75, 30) - 1) > 0.001)
          throw Error("Invert");
      }
    });
    await p.click("#colourStudio");
    await p.fill('[aria-label="Exposure"]', "0.7");
    await p.click("#cancelGrade");
    assert(await p.evaluate(() => !current().colour && undo.length === 0));
    await p.click("#colourStudio");
    await p.fill('[aria-label="Warmth"]', "-42");
    await p.fill('[aria-label="Vibrance"]', "31");
    await p.selectOption("#compareMode", "Split");
    const wheel = p.locator(".chroma").first();
    const bounds = await wheel.boundingBox();
    await wheel.click({
      position: { x: bounds.width * 0.3, y: bounds.height * 0.26 },
    });
    await p.locator(".chroma").nth(2).press("ArrowRight");
    await p.waitForTimeout(200);
    await p.screenshot({ path: "dist/ColourStudio.png" });
    await p.click('#colourTabs button:text("Curves")');
    await p.selectOption('[aria-label="Curve channel"]', "Red");
    await p.fill('[aria-label="Mid"]', "172");
    await p.click("#copyGrade");
    await p.click("#clearGrade");
    await p.click("#pasteGrade");
    await p.setViewportSize({ width: 360, height: 760 });
    await p.waitForTimeout(150);
    await p.screenshot({ path: "dist/ColourPhone.png" });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth,
      ),
    );
    await p.click('#colourTabs button:text("Mask")');
    await p.selectOption("#gradeShape", "Ellipse");
    await p.fill('[aria-label="Feather"]', "45");
    await p.selectOption("#compareMode", "Mask");
    await p.waitForTimeout(120);
    await p.click("#commitGrade");
    assert(
      await p.evaluate(
        () =>
          current().colour.mask.soft === 45 &&
          current().colour.bands[0][0] < 0 &&
          current().colour.curves[1][2] === 172 &&
          undo.length === 1,
      ),
    );
    await p.evaluate(async () => {
      historyStep(undo, redo);
      if (project.clips[0].colour) throw Error("Undo");
      historyStep(redo, undo);
      await unpack(new Blob([await packBytes()]));
      if (project.clips[0].colour.curves[1][2] !== 172)
        throw Error("Round trip");
    });
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.evaluate(async () => {
      const pad = document.createElement("canvas");
      pad.width = 320;
      pad.height = 180;
      const g = pad.getContext("2d");
      g.fillStyle = "rgb(90,90,90)";
      g.fillRect(0, 0, 320, 180);
      project = fresh();
      t = 0;
      refresh();
      await importFiles([
        new File(
          [await new Promise((resolve) => pad.toBlob(resolve))],
          "grey.png",
          { type: "image/png" },
        ),
      ]);
      const c = current();
      c.len = 0.5;
      c.colour = neutralColour();
      c.colour.exposure = 1;
      c.colour.mask.shape = "Ellipse";
      c.colour.mask.soft = 10;
      refresh();
    });
    const output = p.waitForEvent("download", { timeout: 90000 });
    await p.evaluate(() => offlineExport(540, 24, 4000000));
    const file = await (await output).path();
    const frame = execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-ss",
        "0.25",
        "-i",
        file,
        "-frames:v",
        "1",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-",
      ],
      { maxBuffer: 2e6 },
    );
    const at = (x) => frame[(270 * 960 + x) * 3];
    console.log("Masked MP4, edge / centre", at(20), at(480));
    assert(Math.abs(at(20) - 90) < 25 && Math.abs(at(480) - 180) < 25);
    await p.evaluate(() => {
      const clip = project.clips[0];
      const style = clip.colour;
      delete clip.colour;
      t = 0;
      adjustment();
      current().contrast = 100;
      current().colour = style;
      draw();
      const at = (x) => ctx.getImageData(x, canvas.height / 2, 1, 1).data[0];
      if (Math.abs(at(canvas.width / 2) - 180) > 3 || Math.abs(at(5) - 90) > 3)
        throw Error("Adjustment layer mask");
    });
    await p.evaluate(() => {
      project = fresh();
      t = 0;
      refresh();
    });
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(
      () => current()?.kind === "video" && media(current()).el.readyState >= 2,
    );
    await p.evaluate(() => {
      const sample = () => {
        draw();
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let sum = 0;
        for (let i = 0; i < data.length; i += 16)
          sum += data[i] + data[i + 1] + data[i + 2];
        return sum;
      };
      const before = sample();
      const c = current();
      c.colour = neutralColour();
      c.colour.exposure = -1;
      const after = sample();
      if (!before || Math.abs(after / before - 0.5) > 0.04)
        throw Error("Video exposure");
    });
    assert.deepEqual(errors, []);
    console.log("Colour studio, curves, masks, undo, Pack and export passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
