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
    const snap = (name) => p.screenshot({ path: "dist/" + name + "51.png" });
    await p.evaluate(() => {
      project = fresh();
      project.clips = [0, 1].map((scene, i) => ({
        ...baseClip("scene", 0, i, 1),
        scene,
      }));
      selected = project.clips[1].id;
      t = 0.25;
      refresh();
    });
    await p.click("#layerStudio");
    await p.selectOption("#layerMask", "Circle");
    await p.fill("#layer-expand", "-46");
    await p.fill("#layer-feather", "14");
    await p.fill("#layer-shadow", "90");
    await p.fill("#layer-y", "28");
    const preview = () => p.evaluate(() => $("#layerView").toDataURL());
    const styled = await preview();
    await p.click("#compareLayer");
    assert.notEqual(await preview(), styled);
    await p.click("#compareLayer");
    assert.equal(await preview(), styled);
    await snap("Layers");
    await p.click("#close");
    assert(
      await p.evaluate(() => current().mask === "None" && !current().finish),
    );
    await p.click("#layerStudio");
    await p.selectOption("#layerBlend", "soft-light");
    await p.selectOption("#layerMask", "Circle");
    await p.fill("#layer-expand", "-30");
    await p.fill("#layer-feather", "10");
    await p.check("#layerInvert");
    await p.setViewportSize({ width: 390, height: 844 });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await snap("LayersPhone");
    await p.click("#saveLayer");
    assert(
      await p.evaluate(
        () => current().finish.invert && current().blend === "soft-light",
      ),
    );
    await p.evaluate(() => historyStep(undo, redo));
    assert(await p.evaluate(() => !project.clips[1].finish));
    await p.evaluate(() => {
      historyStep(redo, undo);
      nodeStudio();
    });
    await p.click("#more");
    await p.selectOption('[aria-label="Node 0 mode"]', "Luma inverted");
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.setViewportSize({ width: 1360, height: 820 });
    await p.fill('[aria-label="Node 0 opacity"]', "85");
    await snap("Compositor");
    await p.click("#connect");
    assert(
      await p.evaluate(async () => {
        await unpack(new Blob([await packBytes()]));
        return (
          project.graph[0].mode === "Luma inverted" &&
          project.clips[1].finish.feather === 10 &&
          validFinish(project.clips[1].finish) &&
          !validFinish({ ...project.clips[1].finish, expand: 900 })
        );
      }),
    );
    const pixels = await p.evaluate(() => {
      const pad = () =>
        Object.assign(document.createElement("canvas"), {
          width: 3,
          height: 1,
        }).getContext("2d");
      const input = pad();
      input.fillStyle = "black";
      input.fillRect(0, 0, 1, 1);
      input.fillStyle = "white";
      input.fillRect(1, 0, 1, 1);
      function check(mode, alpha) {
        const g = pad();
        g.fillRect(0, 0, 3, 1);
        luminanceMatte(g, input.canvas, mode, alpha);
        return [...g.getImageData(0, 0, 3, 1).data].filter(
          (_, i) => i % 4 === 3,
        );
      }
      const edges = [];
      for (const [expand, feather] of [
        [0, 0],
        [40, 0],
        [-40, 0],
        [0, 20],
      ]) {
        const src = compositePad(0, 540, 540);
        src.fillRect(0, 0, 540, 540);
        const dest = compositePad(3, 540, 540);
        const c = {
          mask: "Circle",
          blend: "source-over",
          finish: { expand, feather, shadow: 0 },
        };
        compositeLayer(
          dest,
          src,
          c,
          540,
          540,
          0,
          new DOMMatrix().translate(270, 270).scale(0.6),
          1,
        );
        edges.push(
          [425, 431, 445].map((x) => dest.getImageData(x, 270, 1, 1).data[3]),
        );
      }
      return {
        edges,
        alpha: check("Alpha matte", 1),
        luma: check("Luma matte", 1),
        inv: check("Luma inverted", 1),
        half: check("Luma matte", 0.5),
      };
    });
    console.log(pixels);
    assert.deepEqual(pixels.alpha, [255, 255, 0]);
    assert.deepEqual(pixels.luma, [0, 255, 0]);
    assert.deepEqual(pixels.inv, [255, 0, 255]);
    assert(Math.abs(pixels.half[0] - 128) <= 1);
    assert.equal(pixels.edges[1][2], 255);
    assert.equal(pixels.edges[2][0], 0);
    assert(pixels.edges[3][1] > 80 && pixels.edges[3][1] < 180);
    await p.evaluate(() => {
      project.graph = [];
      t = 0;
      adjustment();
    });
    await p.click("#layerStudio");
    await p.selectOption("#layerMask", "Letterbox");
    await p.fill("#layer-feather", "23");
    await p.fill("#layer-opacity", "72");
    await p.click("#saveLayer");
    assert(
      await p.evaluate(() => current().adjustment && current().opacity === 72),
    );
    const ready = p.waitForEvent("download", { timeout: 60000 });
    await p.evaluate(() => offlineExport(270, 24, 2000000));
    await (await ready).saveAs("/tmp/layers51.mp4");
    assert.equal(
      Number(
        execFileSync("ffprobe", [
          "-v",
          "error",
          "-select_streams",
          "v:0",
          "-show_entries",
          "stream=nb_frames",
          "-of",
          "csv=p=0",
          "/tmp/layers51.mp4",
        ]),
      ),
      24,
    );
    await p.evaluate(() => activate(fresh()));
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(
      () => current()?.kind === "video" && media(current()).el.readyState >= 2,
    );
    await p.evaluate(() => keyStudio());
    await p.selectOption("#keyArea", "7");
    await p.locator("#keySource").click({ position: { x: 8, y: 8 } });
    await p.selectOption("#keyMode", "Matte");
    await p.fill('[aria-label="Clip black"]', "16");
    await p.fill('[aria-label="Clip white"]', "21");
    await p.fill('[aria-label="Smooth edges"]', "60");
    await snap("Key");
    await p.click("#applyKey");
    assert(
      await p.evaluate(
        () =>
          current().chroma.black === 0.16 &&
          current().chroma.white === 0.21 &&
          current().chroma.smooth === 0.6 &&
          !validKey({ ...current().chroma, white: 0.9 }),
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Layer previews, masks, mattes, adjustment, key, Pack and MP4 passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
