const { chromium } = require("playwright"),
  assert = require("node:assert"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--enable-unsafe-swiftshader",
      "--no-sandbox",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1380, height: 840 } });
    p.setDefaultTimeout(30000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message, e.stack);
    });
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    await p.goto(process.env.EDITOR_URL || "http://127.0.0.1:8778");
    await p.waitForSelector(".clip");
    await p.screenshot({ path: "dist/Studio.png" });
    await p.click("#theme");
    await p.waitForTimeout(220);
    await p.screenshot({ path: "dist/Light.png" });
    await p.click("#theme");
    await p.waitForTimeout(220);
    await p.click(".dock.left .undock");
    assert.equal(await p.locator(".floating").count(), 1);
    await p.click(".dock.left .undock");
    await p.evaluate(() => {
      project.magnetic = true;
      const c = project.clips[0];
      c.at = 10;
      compactFootage(c);
      if (c.at !== 8) throw Error("Magnetic reorder");
    });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.screenshot({ path: "dist/Phone.png" });
    await p.click("[data-open=library]");
    await p.waitForSelector("#import");
    await p.click("#stage", { position: { x: 365, y: 100 } });
    await p.setViewportSize({ width: 1380, height: 840 });
    await p.click("#projects");
    await p.click("#about");
    await p.click("#starter");
    await p.waitForFunction(() => localStorage.effectPacks?.includes("Coast"));
    await p.click("#projects");
    await p.click("#new");
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForSelector(".clip.video");
    await p.waitForSelector(".clip.video .frames canvas");
    await p.waitForFunction(
      () => assets.values().next().value.frames.length === 10,
    );
    await p.evaluate(() => {
      const c = current(),
        saved = structuredClone(c);
      changeRate(c, 0.5, 1.5);
      if (sourceTime(c, c.len) !== 2) throw Error("Ramp lost media");
      seek(1);
      split();
      if (current().offset !== 0.75 || current().speed !== 1)
        throw Error("Discontinuous ramp");
      historyStep(undo, redo);
      Object.assign(project.clips[0], saved, { ramp: 0 });
      selected = project.clips[0].id;
      refresh();
      const sample = { curve: [0, 1] };
      if (bezier(sample, 0.5) !== 0.5) throw Error("Curve");
    });
    await p.evaluate(() => seek(1));
    await p.click("[title=Split]");
    assert.equal(await p.locator(".clip").count(), 2);
    await p.click("[title=Undo]");
    assert.equal(await p.locator(".clip").count(), 1);
    await p.click(".clip.video");
    await p.click("#key");
    await p.evaluate(() => {
      current().lift = [0.01, 0.02, 0.03];
      draw();
    });
    console.log("WebGL grade", await p.evaluate(() => !!gpu));
    await p.evaluate(async () => {
      await cutout();
      draw();
      await cutout();
    });
    console.log("Portrait model OK");
    await p.evaluate(() => processClip("proxy"));
    assert(await p.evaluate(() => !!assets.get(current().asset).proxy));
    await p.evaluate(() => {
      extract();
      seek(0.2);
      undo.length && historyStep(undo, redo);
      selected = project.clips[0].id;
      refresh();
    });
    await p.evaluate(() => seek(1.3));
    await p.fill('[aria-label="Scale"]', "145");
    await p.click("#key");
    assert.equal(await p.evaluate(() => current().keyframes.length), 2);
    await p.evaluate(() =>
      addSRT("1\n00:00:00,100 --> 00:00:01,500\nTest captions"),
    );
    await p.click("#bundle", { trial: true });
    let file = p.waitForEvent("download");
    await p.click("#bundle");
    await (await file).saveAs("/tmp/demo.omotion");
    await p.click("#projects");
    await p.click("#new");
    await p.setInputFiles("#files", "/tmp/demo.omotion");
    await p.waitForSelector(".clip.video");
    await p.reload();
    await p.waitForSelector(".clip.video");
    assert.equal(await p.locator(".clip.text").count(), 1);
    await p.evaluate(() => {
      const a = Float32Array.from({ length: 400 }, (_, i) =>
        Math.sin(0.071 * i * i),
      );
      if (matchAudio(a, a.slice(18)) !== 0.18) throw Error("Audio sync");
      project.mastering = "Dialogue";
      project.graph = [{ a: "T0", b: "T2", mode: "source-over", opacity: 1 }];
      draw();
      if (!validGraph(project.graph, 4) || surfaces.size < 3)
        throw Error("Graph");
    });
    await p.setInputFiles("#files", "community/coast.json");
    await p.waitForFunction(() => localStorage.effectPacks?.includes("Coast"));
    await p.click("#export");
    await p.selectOption("#codec", "offline");
    await p.selectOption("#resolution", "540");
    file = p.waitForEvent("download");
    await p.click("#start");
    const out = await file;
    await out.saveAs("/tmp/export." + out.suggestedFilename().split(".").pop());
    console.log("Rendered", out.suggestedFilename());
    if (fs.existsSync("/tmp/test.wav")) {
      await p.setInputFiles("#files", "/tmp/test.wav");
      await p.waitForSelector(".clip.audio");
      await p.evaluate(() => transcribe());
      console.log(
        "speech",
        await p.evaluate(() => [
          document.querySelector("#toast").textContent,
          project.clips.map((c) => c.text).slice(3),
        ]),
      );
    }
    await p.evaluate(() => {
      selected = project.clips[0].id;
      refresh();
      effects();
    });
    await p.click("#newNode");
    await p.click("#close");
    await p.evaluate(() => {
      if (current().nodes.length !== 1) throw Error("Node test failed");
      tab = "Audio";
      library();
    });
    await p.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 160;
      canvas.height = 90;
      const out = await upscale(canvas);
      if (out.width !== 480 || out.height !== 270) throw Error("Scale");
      await denoise(true);
      if (current().kind !== "audio") throw Error("Denoise");
    });
    console.log("3x inference and speech isolation passed");
    await p.click("#voice");
    await p.waitForSelector("#stopMic");
    await p.waitForTimeout(1000);
    await p.click("#stopMic");
    await p.waitForFunction(
      () =>
        current()?.kind === "audio" &&
        assets.get(current().asset)?.file.name.startsWith("Narration"),
    );
    console.log("Voice recording and effects OK");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
