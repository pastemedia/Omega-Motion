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
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
