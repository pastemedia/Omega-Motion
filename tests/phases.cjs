const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
  });
  try {
    const p = await browser.newPage();
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    await p.goto(process.env.EDITOR_URL);
    await p.click(".welcome button");
    await p.evaluate(() => {
      project.clips = project.clips.slice(0, 1);
      project.clips[0].len = 0.2;
      refresh();
      enqueue([540, 30, 2000000]);
      enqueue([540, 30, 2000000]);
      project.name = "Changed";
    });
    await p.waitForFunction(() => !activeJob, null, { timeout: 90000 });
    console.log(await p.evaluate(() => jobs.map((j) => j.state)));
    assert(
      await p.evaluate(() =>
        jobs.every(
          (j) => j.output?.size > 100 && j.snapshot.name !== project.name,
        ),
      ),
    );
    await p.click("#close");
    assert(
      await p.evaluate(() => {
        collection();
        return (
          marks.length === 50 &&
          Object.values(collectionCounts).reduce((a, b) => a + b) === 1550 &&
          Object.keys(collectionCounts).every((k) =>
            ["Music", "Sounds"].includes(k)
              ? audioRecipe(k, 0).size > 44
              : new Set(
                  Array.from({ length: collectionCounts[k] }, (_, i) =>
                    JSON.stringify(recipe(k, i)),
                  ),
                ).size === collectionCounts[k],
          )
        );
      }),
    );
    await p.selectOption("#category", "Stickers");
    await p.click("#choices button");
    assert(await p.evaluate(() => current().text === marks[0]));
    await p.evaluate(() => {
      project.clips = [{...baseClip("scene", 0, 0, 5),scene:0}];
      captions([[1, 2, "sample line"]]);
      transcript();
    });
    await p.click("#lines button:last-child");
    assert(
      await p.evaluate(() => end() === 4 && project.clips[1].offset === 2),
    );
    await p.click("#close");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
