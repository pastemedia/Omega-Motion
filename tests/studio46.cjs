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
    await p.evaluate(() => {
      selected = project.clips[0].id;
      seek(0.5);
    });
    await p.keyboard.press("Shift+b");
    const pad = p.locator("#maskPad");
    await pad.waitFor();
    let box = await pad.boundingBox();
    const pos = (x, y) => [box.x + box.width * x, box.y + box.height * y];
    for (const [x, y] of [
      [0.22, 0.3],
      [0.78, 0.3],
      [0.5, 0.8],
    ])
      await p.mouse.click(...pos(x, y));
    await p.click("#curvePoint");
    box = await pad.boundingBox();
    await p.mouse.move(...pos(0.5 + 0.56 / 6, 0.8));
    await p.mouse.down();
    await p.mouse.move(...pos(0.72, 0.76), { steps: 5 });
    await p.mouse.up();
    await p.click("#storeShape");
    await p.screenshot({ path: "dist/Mask46.png" });
    await p.fill("#maskClock", "2");
    await p.click("#curvePoint");
    await p.click("#finishMask");
    assert(
      await p.evaluate(() => {
        const a = current().polygon[2],
          m = polygonAt(current(), 1.25)[2];
        return (
          a[2] > 0.19 &&
          Math.abs(a[2] + a[4]) < 1e-6 &&
          Math.abs(m[2] - a[2] / 2) < 1e-5
        );
      }),
    );
    await p.evaluate(async () => {
      await unpack(new Blob([await packBytes()]));
    });
    assert.equal(await p.evaluate(() => project.clips[0].polygon[2].length), 6);
    await p.evaluate(() => {
      project = fresh();
      selected = null;
      t = 0;
      refresh();
    });
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    await p.evaluate(() => {
      const c = current();
      project.clips.push({
        ...structuredClone(c),
        kind: "audio",
        id: uid(),
        track: 1,
        at: c.len,
      });
      refresh();
      shortcutMenu();
    });
    await p.click('[id="bindShift+KeyA"]');
    await p.keyboard.press("Shift+b");
    assert.match(await p.innerText("#keyStatus"), /Already used/);
    await p.keyboard.press("Shift+r");
    await p.click("#close");
    await p.keyboard.press("Shift+r");
    await p.waitForSelector("#fadeGraph");
    await p.screenshot({ path: "dist/Audio46.png" });
    await p.setViewportSize({ width: 390, height: 844 });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.fill("#fadeSeconds", "5");
    assert(await p.isDisabled("#applyAudio"));
    await p.fill("#fadeSeconds", "0.5");
    await p.click("#applyAudio");
    await p.setViewportSize({ width: 1360, height: 820 });
    const result = await p.evaluate(async () => {
      const old = faceModel;
      // Simulate a small translation followed by a jump to a different face.
      const positions = [100, 124, 360];
      faceModel = {
        detect: () => ({
          detections: [
            {
              boundingBox: {
                originX: positions.shift(),
                originY: 100,
                width: 80,
                height: 80,
              },
            },
          ],
        }),
      };
      try {
        const frame = Object.assign(document.createElement("canvas"), {
          videoWidth: 480,
          videoHeight: 360,
        });
        const correct = await subjectGuide(frame, "Face", { x: 25, y: 42 });
        const weak = { x: 24, y: 41, manual: false, score: 20 };
        const recovered = correct(weak);
        return [
          Math.round(recovered.x),
          recovered.y,
          recovered.guided,
          correct(weak) === weak,
        ];
      } finally {
        faceModel = old;
      }
    });
    assert.deepEqual(result, [30, 42, true, true]);
    const mix = await p.evaluate(async () => {
      const [a, b] = project.clips;
      const buffer = await offlineSound(end(), undefined, true);
      const samples = buffer.getChannelData(0);
      return [
        a.len - b.at,
        audioEnvelope(a, a.len),
        audioEnvelope(b, 0),
        Math.round(
          100 *
            (audioEnvelope(a, a.len - 0.25) ** 2 + audioEnvelope(b, 0.25) ** 2),
        ),
        samples.slice(78000, 80000).some((s) => Math.abs(s) > 0.001),
      ];
    });
    assert.deepEqual(mix, [0.5, 0, 0, 100, true]);
    await p.evaluate(() => historyStep(undo, redo));
    assert(await p.evaluate(() => !project.clips[0].audioFade));
    await p.evaluate(async () => {
      historyStep(redo, undo);
      await unpack(new Blob([await packBytes()]));
    });
    assert.equal(await p.evaluate(() => project.clips[1].audioFade.in), 0.5);
    await p.evaluate(() => {
      project = fresh();
      project.clips = Array.from({ length: 500 }, (_, i) => ({
        ...baseClip("scene", i, 0, 1),
        scene: i % 3,
      }));
      selected = null;
      zoom = 80;
      t = 0;
      refresh();
      area.scrollLeft = 0;
    });
    for (const i of [0, 100, 200, 300, 400, 499, 0]) {
      await p.evaluate((i) => (area.scrollLeft = i * 80), i);
      await p.waitForFunction(
        (i) => !!all(".clip")[i].querySelector(".frames"),
        i,
      );
      assert((await p.locator(".clip .frames").count()) < 50);
    }
    assert.deepEqual(errors, []);
    console.log(
      "Guided tracking, Bézier masks, remapping, offline crossfades, Pack and strip recycling passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
