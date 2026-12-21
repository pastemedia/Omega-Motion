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
    const snap = (name) => p.screenshot({ path: "dist/" + name + "40.png" });
    await p.waitForSelector("#modeEdit");
    assert.equal(await p.locator("#workModes button").count(), 5);
    await snap("Workspace");
    await p.click("#modeDeliver");
    await p.click('#workActions button:text("Export")');
    await p.click("#close");
    await p.click("#modeColour");
    await p.click('#workActions button:text("Film looks")');
    await p.waitForSelector("#filmLooks button");
    assert.equal(await p.locator("#filmLooks button").count(), 6);
    await p.click('#filmLooks button:text("Amber dusk")');
    await p.fill("#filmMix", "60");
    await snap("Film");
    await p.click("#commitGrade");
    assert.equal(await p.evaluate(() => current().colour.mix), 60);
    await p.click("#modeTitles");
    await p.click('#workActions button:text("Design title")');
    await p.fill("#headline", "After the rain");
    await p.fill("#titleDetail", "Chapter one");
    await p.selectOption("#animation", "Reveal");
    await p.check("#titlePlate");
    await p.waitForTimeout(700);
    await snap("Title");
    await p.click("#makeTitle");
    await p.evaluate(() => {
      selected = project.clips.find((x) => x.kind === "scene").id;
      connections();
    });
    await p.locator("#linkedLayers input").first().check();
    await p.click("#connectClips");
    const moved = await p.evaluate(() => {
      const c = current();
      checkpoint();
      c.at = 10;
      compactFootage(c);
      refresh();
      return [c.at, project.clips.find((x) => x.anchor).at];
    });
    assert.deepEqual(moved, [8, 8.3]);
    await p.evaluate(async () => await unpack(new Blob([await packBytes()])));
    assert.equal(
      await p.evaluate(() => {
        const child = project.clips.find((c) => c.anchor);
        return project.clips.find((c) => c.id === child.anchor.id).at;
      }),
      8,
    );
    assert.deepEqual(
      await p.evaluate(async () => {
        const probe = (key) =>
          exportCodec(960, 540, 30, 2000000, async (config) => ({
            supported:
              config.hardwareAcceleration === key || config.codec === "vp8",
          }));
        return [
          (await probe("no-preference")).hardwareAcceleration,
          (await probe("none")).codec,
        ];
      }),
      ["no-preference", "vp8"],
    );
    await p.evaluate(async () => {
      await activate(fresh(true));
      edit(() => (project.name = "Changed"));
      const id = project.id;
      const prev = await request(
        store("projects").get("backup-" + id + "-previous"),
      );
      if (!prev || prev.name === "Changed")
        throw Error("missing previous edit");
      await request(
        store("projects", true).put({ ...project, clips: [null] }, id),
      );
      const candidate = await recoverLast(id);
      if (!candidate?.id.startsWith("backup-")) throw Error("missing recovery");
      await activate(candidate);
    });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click("#modeEdit");
    await p.waitForFunction(() => !$("#toast").textContent);
    await snap("WorkspacePhone");
    if (require("fs").existsSync("/tmp/test.wav")) {
      await p.evaluate(() => activate(fresh()));
      await p.setInputFiles("#files", "/tmp/test.wav");
      await p.waitForFunction(() => current()?.kind === "audio");
      const original = await p.evaluate(() => project.id);
      await p.click('#workActions button:text("Auto edit")');
      await p.waitForSelector("#assemble:enabled", { timeout: 90000 });
      await snap("Speech");
      await p.click("#assemble");
      await p.waitForFunction(
        (id) => project.id !== id && !$("#modal").open,
        original,
      );
      assert.ok(
        await p.evaluate(async (id) => {
          const old = await request(store("projects").get(id));
          return (
            old.clips.length === 1 &&
            project.magnetic &&
            project.clips.some((c) => c.caption && c.anchor) &&
            end() < old.clips[0].len
          );
        }, original),
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "Workspace, looks, titles, connections, encoder selection and recovery passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
