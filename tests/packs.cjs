const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { execFileSync } = require("node:child_process");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1360, height: 840 },
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    p.setDefaultTimeout(12000);
    await p.goto(process.env.EDITOR_URL);
    await p.click(".welcome button");
    await p.click('[aria-label="Creator tools"]');
    await p.fill("#toolSearch", "intro");
    await p.click("#actions button");
    await p.waitForSelector("#packPanel");
    await p.waitForTimeout(100);
    await p.screenshot({ path: "dist/MotionPacks.png" });
    await p.click('[data-pack="Signal"]');
    await p.selectOption("#packKind", "Lower third");
    await p.fill("#packTitle", "Maya Torres");
    await p.fill("#packLine", "Guest producer");
    await p.fill("#packDuration", "2.5");
    await p.click("#packApply");
    assert(
      await p.evaluate(
        () =>
          current().text === "Maya Torres" &&
          current().track === 4 &&
          current().len === 2.5 &&
          current().byline === "Guest producer",
      ),
    );
    await p.click("#reopenPack");
    await p.fill("#packLine", "Host");
    await p.click("#packApply");
    assert(
      await p.evaluate(
        () => current().byline === "Host" && project.clips.length === 6,
      ),
    );
    await p.evaluate(() => historyStep(undo, redo));
    assert(
      await p.evaluate(() => project.clips.at(-1).byline === "Guest producer"),
    );
    await p.evaluate(async () => {
      await unpack(new Blob([await packBytes()]));
      seek(4);
      motionPacks();
    });
    assert(await p.evaluate(() => project.clips.at(-1).text === "Maya Torres"));
    await p.click('[data-pack="Velocity"]');
    await p.selectOption("#packKind", "Transition");
    await p.click("#packApply");
    assert(
      await p.evaluate(
        () => Math.abs(current().at - 3.6) < 1e-6 && current().track === 5,
      ),
    );
    const previous = await p.evaluate(() => project.id);
    await p.setViewportSize({ width: 360, height: 760 });
    await p.evaluate(() => motionPacks());
    await p.click('[data-pack="Folio"]');
    await p.selectOption("#packKind", "Lower third");
    await p.waitForTimeout(100);
    await p.screenshot({ path: "dist/MotionPhone.png" });
    assert(
      await p.evaluate(
        () =>
          document.querySelector("#modal").scrollWidth <=
          document.querySelector("#modal").clientWidth,
      ),
    );
    await p.click("#packStarter");
    await p.waitForFunction((id) => project.id !== id, previous);
    assert(
      await p.evaluate(
        async (id) =>
          project.clips.filter((c) => c.pack === "Folio").length === 4 &&
          (await request(store("projects").get(id))).clips.length === 7,
        previous,
      ),
    );
    await p.evaluate(() => {
      const pad = document.createElement("canvas");
      const g = pad.getContext("2d");
      for (const [w, h] of [
        [320, 180],
        [180, 320],
        [240, 240],
      ]) {
        pad.width = w;
        pad.height = h;
        const images = new Set();
        for (const name of Object.keys(designPacks))
          for (const kind of Object.keys(packLengths)) {
            const clip = packClip(name, kind, 0);
            function frameAt(position) {
              g.clearRect(0, 0, w, h);
              g.save();
              g.translate(w / 2, h / 2);
              paintPack(g, clip, w, h, clip.len * position);
              g.restore();
              return pad.toDataURL();
            }
            const mid = frameAt(0.5);
            if (mid === frameAt(0.05))
              throw Error("No animation " + name + " " + kind);
            images.add(mid);
          }
        if (images.size !== 24) throw Error("Duplicate designs");
      }
      project.ratio = "9:16";
      project.clips = [
        { ...baseClip("scene", 0, 0, 1), scene: 0 },
        packClip("Signal", "Transition", 0),
      ];
      project.clips[1].len = 1;
      refresh();
    });
    const event = p.waitForEvent("download", { timeout: 90000 });
    await p.evaluate(() => offlineExport(540, 24, 4500000));
    const file = await (await event).path();
    const pixel = (at) =>
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-ss",
        at,
        "-i",
        file,
        "-frames:v",
        "1",
        "-vf",
        "crop=2:2:270:480",
        "-pix_fmt",
        "rgb24",
        "-f",
        "rawvideo",
        "-",
      ]);
    const mid = pixel("0.5"),
      start = pixel("0");
    console.log(
      "Transition centre RGB",
      ...start.slice(0, 3),
      "→",
      ...mid.slice(0, 3),
    );
    assert(start[0] > 120 && mid[0] < 30 && mid[2] > 30 && mid[2] < 75);
    assert.deepEqual(errors, []);
    console.log(
      "24 motion designs, three ratios, editing, starter project, portable file and portrait MP4 passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
