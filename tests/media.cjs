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
    await p.evaluate(async () => await activate(fresh()));
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(() => project.clips.length === 1);
    await p.evaluate(async () => {
      const source = assets.get(current().asset),
        key = uid(),
        file = new File([source.file], "Camera B.mp4", { type: "video/mp4" });
      await loadAsset(file, key);
      await request(store("media", true).put(file, key));
      project.assets.push(key);
      refresh();
    });
    await p.click("#manageMedia");
    await p.selectOption("#proxyHeight", "240");
    await p.click("#batchProxy");
    await p.waitForFunction(() =>
      project.assets.every((id) => assets.get(id).preview?.height === 240),
    );
    await p.click('#sources button:text("Use original")');
    assert(!(await p.evaluate(() => assets.get(project.assets[0]).proxy)));
    await p.click('#sources button:text("Use proxy")');
    await p.screenshot({ path: "dist/MediaManager.png" });
    await p.click("#freeProxy");
    await p.waitForFunction(() =>
      project.assets.every((id) => !assets.get(id).preview),
    );
    assert(!(await p.evaluate(() => assets.get(project.assets[0]).preview)));
    await p.click("#close");
    await p.evaluate(async () => {
      const a = current();
      project.clips.push({ ...structuredClone(a), track: 1, id: uid() });
      save();
      await request(store("media", true).delete(a.asset));
      await activate(structuredClone(project));
      exportMenu();
    });
    await p.waitForSelector("#sources input", { state: "attached" });
    assert.match(await p.textContent("#sources"), /clip.mp4/);
    await p.setInputFiles("#sources input", "web/mark.png");
    await p.waitForFunction(() =>
      $("#mediaStatus").textContent.includes("Choose a video"),
    );
    await p.setInputFiles("#sources input", "/tmp/clip.mp4");
    await p.waitForFunction(() => !missingSources().length);
    await p.click("#close");
    await p.evaluate(async () => {
      await activate(structuredClone(project));
      if (project.clips.some((c) => !assets.has(c.asset)))
        throw Error("Relink did not survive reopen");
      seek(0);
      multicam();
    });
    await p.keyboard.press("1");
    await p.click("#rollAngles");
    await p.waitForFunction(() => +$("#angleTime").value > 0.18);
    await p.keyboard.press("Space");
    await p.keyboard.press("2");
    assert.equal(await p.locator("#switches button").count(), 2);
    await p.click("#applyAngles");
    assert(await p.evaluate(() => project.clips.some((c) => c.angleHidden)));
    await p.evaluate(() => colourStudio());
    await p.click('#colourTabs button:text("Mixer")');
    await p.fill('#colourDesk input[aria-label="Saturation"]', "-100");
    await p.waitForTimeout(250);
    await p.screenshot({ path: "dist/HueMixer.png" });
    await p.click("#commitGrade");
    assert.deepEqual(
      await p.evaluate(() => {
        const s = current().colour;
        if (!validColour(s)) throw Error("Mixer validation");
        const d = new ImageData(3, 1);
        d.data.set([255, 0, 0, 255, 0, 255, 0, 255, 110, 110, 110, 255]);
        const out = Array.from(colourPixels(d, s).data);
        const invalid = structuredClone(s);
        invalid.mixer[0].light = 120;
        if (validColour(invalid)) throw Error("Invalid mixer accepted");
        return out;
      }),
      [54, 54, 54, 255, 0, 255, 0, 255, 110, 110, 110, 255],
    );
    await p.evaluate(() => {
      enqueue([270, 24, 1000000]);
      $("#holdRender").click();
    });
    await p.waitForFunction(() => !!activeJob?.resume);
    await p.click("#background");
    await p.evaluate(() =>
      edit(() => (project.name = "Changed during render")),
    );
    await p.click("#renderBadge");
    await p.click("#holdRender");
    await p.waitForFunction(() => !activeJob, null, { timeout: 40000 });
    assert(
      await p.evaluate(
        () =>
          jobs[0].output?.size > 0 && jobs[0].snapshot.name !== project.name,
      ),
      await p.textContent("#jobs"),
    );
    await p.click("#close");
    await p.setViewportSize({ width: 390, height: 844 });
    const metrics = await p.evaluate(async () => {
      localStorage.previewHeight = "270";
      const base = project.clips[0];
      project.clips = Array.from({ length: 14 }, (_, i) => ({
        ...base,
        id: uid(),
        at: i,
        len: 1,
        angleHidden: false,
      }));
      await activate(structuredClone(project));
      for (const c of project.clips) seek(c.at + 0.2);
      await previewQueue;
      mediaManager();
      return [
        players.size,
        assets.get(base.asset).frames.length,
        $("#modal").scrollWidth - $("#modal").clientWidth,
      ];
    });
    console.log("Low memory players, samples, dialog overflow", metrics);
    assert(metrics[0] <= 4 && metrics[1] === 4 && metrics[2] <= 1);
    await p.screenshot({ path: "dist/MediaPhone.png" });
    assert.equal(
      await p.evaluate(() => {
        window.dispatchEvent(new Event("omega-memory-pressure"));
        return players.size;
      }),
      0,
    );
    assert.deepEqual(errors, []);
    console.log(
      "Media, multicam, mixer, background render and memory checks passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
