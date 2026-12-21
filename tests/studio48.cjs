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
    const snap = (name) => p.screenshot({ path: "dist/" + name + "48.png" });
    await p.click("#modeColour");
    const open = () => p.click('#workActions button:text("Effects")');
    await open();
    await p.click("#labPlay");
    await p.fill("#labTime", "0.5");
    const frame = () => p.evaluate(() => $("#labPad").toDataURL());
    const previews = new Set();
    for (const style of ["Soft bloom", "Zoom echo", "Analogue", "Light leak"]) {
      await p.selectOption("#labStyle", style);
      previews.add(await frame());
    }
    assert.equal(previews.size, 4);
    const styled = await frame();
    await p.click("#labBefore");
    assert.notEqual(styled, await frame());
    await p.click("#labBefore");
    assert.equal(styled, await frame());
    await p.fill("#labstrength", "83");
    await p.fill("#labName", "Golden hour");
    await p.click("#labSave");
    await p.click("#close");
    assert(await p.evaluate(() => !current().motionStyle));
    await open();
    await p.selectOption("#labPresets", "0");
    assert.equal(await p.inputValue("#labstrength"), "83");
    await p.fill("#labTime", "0.48");
    await snap("Effects");
    await p.click("#labApply");
    assert.equal(
      await p.evaluate(() => current().motionStyle.style),
      "Light leak",
    );
    await p.click("#modeTitles");
    await p.click('#workActions button:text("Kinetic type")');
    await p.fill("#labText", "Into the blue");
    await p.selectOption("#labStyle", "Spotlight");
    await p.fill("#labTime", "0.66");
    await snap("Type");
    await p.setViewportSize({ width: 390, height: 844 });
    await snap("TypePhone");
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.click("#labApply");
    await p.setViewportSize({ width: 1360, height: 820 });
    assert(
      await p.evaluate(async () => {
        const c = current();
        if (
          !c ||
          c.motionStyle.style !== "Spotlight" ||
          validMotionStyle({ ...c.motionStyle, seconds: 0 }, true)
        )
          return false;
        const samples = new Set();
        for (const name of kineticStyles) {
          c.motionStyle.style = name;
          seek(c.at + 0.23);
          samples.add(canvas.toDataURL());
        }
        if (samples.size !== 4) return false;
        seek(0.5);
        await unpack(new Blob([await packBytes()]));
        return (
          project.clips.some((c) => c.motionStyle?.style === "Spotlight") &&
          project.clips.some((c) => c.motionStyle?.style === "Light leak")
        );
      }),
    );
    await p.evaluate(() => {
      project = fresh();
      t = 0;
      selected = null;
      refresh();
    });
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    await p.evaluate(() => {
      motionStudio(false);
    });
    await p.selectOption("#labStyle", "Analogue");
    await p.click("#labApply");
    await p.evaluate(() => motionStudio(false));
    await p.click("#labRemove");
    assert(await p.evaluate(() => !current().motionStyle));
    await p.evaluate(() => historyStep(undo, redo));
    const ready = p.waitForEvent("download", { timeout: 60000 });
    await p.evaluate(async () => {
      const c = project.clips[0];
      c.len = 0.5;
      const b = {
        ...c,
        id: uid(),
        at: 0.5,
        offset: 0.5,
        join: { style: "Solar flare", duration: 0.4, ease: "Smooth" },
      };
      project.clips.push(b, {
        ...baseClip("text", 0, 2, 1),
        text: "Rise and shine",
        motionStyle: {
          style: "Bounce",
          tint: "#ffffff",
          strength: 75,
          seconds: 0.6,
        },
      });
      refresh();
      await offlineExport(270, 24, 2000000);
    });
    await (await ready).saveAs("/tmp/creative48.mp4");
    const count = require("node:child_process").execFileSync("ffprobe", [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=nb_frames",
      "-of",
      "csv=p=0",
      "/tmp/creative48.mp4",
    ]);
    assert.equal(Number(count), 24);
    assert.deepEqual(errors, []);
    console.log(
      "Motion presets, effect comparison, mobile type, Pack, undo and 24-frame MP4 passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
