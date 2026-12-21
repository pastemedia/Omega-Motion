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
    await p.evaluate(async () => {
      if (!(await gradeReady)) throw Error("Missing C++ module");
      project = fresh();
      project.ratio = "16:9";
      const colour = neutralColour();
      colour.bands[1] = [0.1, 0.15, 0.04];
      colour.warmth = 15;
      colour.exposure = 0.25;
      project.clips = [{ ...baseClip("scene", 0, 0, 0.25), scene: 0, colour }];
      refresh();
    });
    for (const mode of ["reference", "balanced", "balanced", "reference"]) {
      const pending = p.waitForEvent("download", { timeout: 120000 });
      const ms = await p.evaluate(async (mode) => {
        renderPrefs.grade = mode;
        const start = performance.now();
        const blob = await offlineExport(2160, 24, 40000000, () => {});
        const elapsed = performance.now() - start;
        if (!blob?.size) throw Error("No output");
        download(blob, mode + ".mp4");
        return elapsed;
      }, mode);
      const file = "/tmp/render50-" + mode + ".mp4";
      await (await pending).saveAs(file);
      const info = JSON.parse(
        execFileSync("ffprobe", [
          "-v",
          "error",
          "-select_streams",
          "v:0",
          "-show_entries",
          "stream=width,height,nb_frames,codec_name",
          "-of",
          "json",
          file,
        ]),
      ).streams[0];
      assert.deepEqual(
        [info.width, info.height, Number(info.nb_frames)],
        [3840, 2160, 6],
      );
      console.log(mode, Math.round(ms), info.codec_name, info.nb_frames);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
