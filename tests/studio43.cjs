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
    const snap = (name) => p.screenshot({ path: "dist/" + name + "43.png" });
    await p.click('#tools [aria-label="Edit multiple tracks"]');
    await p.click("#allTracks");
    await p.fill('[aria-label="Track 1 name"]', "Interview");
    await p.fill("#trackShift", "-30");
    assert.ok(await p.isDisabled("#shiftApply"));
    await p.fill("#trackShift", "15");
    await snap("Tracks");
    await p.setViewportSize({ width: 360, height: 760 });
    await snap("TracksPhone");
    assert.ok(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.setViewportSize({ width: 1360, height: 820 });
    await p.click("#shiftApply");
    assert.deepEqual(
      await p.evaluate(() => [
        project.tracks[0],
        project.clips[0].at,
        project.clips[3].at,
      ]),
      ["Interview", 0.5, 0.8],
    );
    await p.evaluate(() => {
      historyStep(undo, redo);
      selected = project.clips[0].id;
      colourStudio();
    });
    await p.fill('[aria-label="Midtone pivot"]', "68");
    await p.fill('[aria-label="Tone isolation"]', "50");
    await p.fill('[aria-label="Midtones light"]', "25");
    await p.locator(".chroma").first().press("ArrowRight");
    await p.waitForTimeout(220);
    await snap("Grade");
    await p.click("#commitGrade");
    const diff = await p.evaluate(() => {
      const s = structuredClone(current().colour);
      s.vibrance = 27;
      s.exposure = 0.3;
      s.mix = 81;
      s.curves[1][2] = 146;
      const src = document.createElement("canvas");
      src.width = 128;
      src.height = 64;
      const g = src.getContext("2d"),
        pixels = g.createImageData(128, 64);
      for (let i = 0; i < pixels.data.length; i += 4)
        pixels.data.set(
          [
            ((i / 4) % 128) * 2,
            Math.floor(i / 512) * 4,
            ((i / 4) % 27) * 9,
            255,
          ],
          i,
        );
      g.putImageData(pixels, 0, 0);
      const ref = colourPixels(pixels, s).data;
      const gpuPad = acceleratedGrade(src, s);
      if (!gpuPad) return null;
      g.drawImage(gpuPad, 0, 0);
      const got = g.getImageData(0, 0, 128, 64).data;
      let max = 0;
      for (let i = 0; i < got.length; i++)
        max = Math.max(max, Math.abs(ref[i] - got[i]));
      return max;
    });
    console.log("Maximum GPU channel difference", diff);
    assert.ok(diff !== null && diff <= 3);
    assert.ok(
      await p.evaluate(() => {
        const saved = previewGrade;
        try {
          playing = true;
          const fast = colourPass(null, current(), 160, 90);
          previewGrade = () => {
            throw Error("simulated unavailable context");
          };
          const fallback = colourPass(null, current(), 160, 90);
          return (
            fast !== colourPad &&
            fallback === colourPad &&
            previewGrade === null
          );
        } finally {
          playing = false;
          previewGrade = saved;
        }
      }),
    );
    await p.evaluate(() => captionStudio(true));
    await p.fill('[aria-label="New caption"]', "Meet me after sunset");
    for (const preset of ["Neon", "Stamp", "Signal", "Drift"]) {
      await p.click('#styleShelf button:text("' + preset + '")');
      assert.ok(
        await p.evaluate(
          (name) => validCaption({ subtitle: captionPresets[name] }),
          preset,
        ),
      );
    }
    assert.equal(
      await p.evaluate(() => {
        const pad = document.createElement("canvas");
        pad.width = 400;
        pad.height = 200;
        const g = pad.getContext("2d");
        return new Set(
          ["Neon", "Stamp", "Signal", "Drift"].map((name) => {
            g.clearRect(0, 0, 400, 200);
            g.save();
            g.translate(200, 100);
            paintCaption(
              g,
              {
                ...baseClip("text", 0, 2, 2),
                font: 9,
                text: "Test every word",
                subtitle: captionPresets[name],
              },
              400,
              200,
              0.1,
            );
            g.restore();
            return pad.toDataURL();
          }),
        ).size;
      }),
      4,
    );
    await p.click('#styleShelf button:text("Neon")');
    await p.waitForTimeout(240);
    await snap("Kinetic");
    await p.click("#applyCaption");
    await p.evaluate(async () => await unpack(new Blob([await packBytes()])));
    assert.ok(
      await p.evaluate(
        () =>
          project.clips.some((c) => c.subtitle?.animation === "Glow") &&
          project.clips[0].colour.pivot === 68 &&
          project.clips[0].colour.isolation === 50,
      ),
    );
    const { execFileSync } = require("node:child_process");
    const file = "/tmp/scene43.mp4";
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=red:s=320x180:d=1:r=25",
      "-f",
      "lavfi",
      "-i",
      "color=blue:s=320x180:d=1:r=25",
      "-f",
      "lavfi",
      "-i",
      "sine=f=1000:d=2:r=48000",
      "-filter_complex",
      "[0:v][1:v]concat=n=2:v=1:a=0[v];[2:a]volume=0:enable='between(t,0.5,1.3)'[a]",
      "-map",
      "[v]",
      "-map",
      "[a]",
      "-c:v",
      "libx264",
      "-c:a",
      "aac",
      file,
    ]);
    await p.evaluate(() => activate(fresh()));
    await p.setInputFiles("#files", file);
    await p.waitForFunction(() => current()?.kind === "video");
    const id = await p.evaluate(() => project.id);
    await p.evaluate(() => scenes());
    await p.click("#highlightPanel summary");
    await p.fill("#shotLength", "0.5");
    await p.fill("#shotCount", "1");
    assert.match(await p.innerText("#reelInfo"), /^1 shot/);
    await p.fill("#shotCount", "2");
    const picks = p.locator("#reelChoices input");
    await picks.first().uncheck();
    await picks.last().uncheck();
    assert.ok(await p.isDisabled("#makeReel"));
    await picks.first().check();
    await picks.last().check();
    await snap("Highlights");
    await p.setViewportSize({ width: 360, height: 760 });
    await snap("HighlightsPhone");
    assert.ok(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.click("#makeReel");
    await p.waitForFunction((id) => project.id !== id && !$("#modal").open, id);
    assert.deepEqual(
      await p.evaluate(
        async (id) => [
          (await request(store("projects").get(id))).clips.length,
          project.clips.length,
          end(),
          project.clips[1].offset,
        ],
        id,
      ),
      [1, 2, 1, 1],
    );
    assert.deepEqual(errors, []);
    console.log(
      "Track shifts, wheel ranges, captions, highlights and original preservation passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
