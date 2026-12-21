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
    await p.evaluate(async () => await activate(fresh()));
    const hdr = await p.evaluate(async () => {
      const results = [];
      for (const transfer of ["pq", "hlg"]) {
        const f = new VideoFrame(
          new Uint16Array([64, 940, 64, 940, 512, 512]),
          {
            format: "I420P10",
            codedWidth: 2,
            codedHeight: 2,
            timestamp: 0,
            colorSpace: {
              primaries: "bt2020",
              transfer,
              matrix: "bt2020-ncl",
              fullRange: false,
            },
          },
        );
        try {
          const { label, peak, high, format } = await decodedLevels(f);
          results.push([label, peak, high, format]);
        } finally {
          f.close();
        }
      }
      return results;
    });
    console.log(hdr);
    assert.deepEqual(hdr, [
      ["PQ · HDR", 100, 50, "I420P10"],
      ["HLG · HDR", 100, 50, "I420P10"],
    ]);
    for (const [tag, expected] of [
      ["smpte2084", "PQ"],
      ["arib-std-b67", "HLG"],
    ]) {
      const path = "/tmp/" + expected + "55.webm";
      execFileSync("ffmpeg", [
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        "testsrc2=size=320x180:duration=1,format=yuv420p10le,setparams=colorspace=bt2020nc:color_primaries=bt2020:color_trc=" +
          tag,
        "-pix_fmt",
        "yuv420p10le",
        "-c:v",
        "libvpx-vp9",
        "-profile:v",
        "2",
        "-deadline",
        "realtime",
        "-cpu-used",
        "8",
        "-threads",
        "2",
        "-color_primaries",
        "bt2020",
        "-color_trc",
        tag,
        "-colorspace",
        "bt2020nc",
        "-y",
        path,
      ]);
      await p.setInputFiles("#files", path);
      await p.waitForFunction(
        () =>
          current()?.kind === "video" && media(current()).el.readyState >= 2,
      );
      await p.evaluate(() => colourStudio("Signal"));
      await p.waitForFunction(() =>
        /peak|unavailable/.test($("#sourceSignal").textContent),
      );
      const stats = await p.textContent("#sourceSignal");
      console.log("VP9", expected, stats);
      assert(stats.includes(expected) && stats.includes("peak"));
      if (expected === "PQ") await p.screenshot({ path: "dist/HDR55.png" });
      await p.click("#cancelGrade");
      await p.evaluate(() => activate(fresh()));
    }
    await p.setInputFiles("#files", "docs/Ridge54.mp4");
    await p.waitForFunction(
      () => current()?.kind === "video" && media(current()).el.readyState >= 2,
    );
    await p.evaluate(() => colourStudio("Signal"));
    await p.selectOption("#zebraMode", "Both");
    await p.fill('[aria-label="Bright %"]', "82");
    await p.fill('[aria-label="Dark %"]', "14");
    await p.fill('#tonePoints [aria-label="Midtones"]', "149");
    await p.waitForFunction(
      () =>
        $("#sdrLevels").textContent.includes("Bright") &&
        $("#sourceSignal").textContent.includes("peak"),
    );
    await p.screenshot({ path: "dist/Signal55.png" });
    const fits = () =>
      p.evaluate(() => $("#modal").scrollWidth <= $("#modal").clientWidth + 1);
    await p.setViewportSize({ width: 390, height: 844 });
    assert(await fits());
    await p.click("#commitGrade");
    assert.equal(await p.evaluate(() => current().colour.curves[0][2]), 149);
    await p.evaluate(() => lutBrowser());
    await p.waitForSelector("#cubeGrid canvas");
    await p.fill("#lutStrength", "65");
    await p.click('[aria-label="Favourite Coastal teal"]');
    await p.waitForSelector('#cubeGrid [aria-pressed="true"]');
    assert(await fits());
    await p.screenshot({ path: "dist/LUTPhone55.png" });
    await p.selectOption("#lutFilter", "Favourites");
    await p.waitForFunction(() => $("#cubeGrid").children.length === 1);
    await p.click("#cubeGrid button:has-text('Coastal teal')");
    assert.equal(await p.evaluate(() => current().lutMix), 65);
    await p.setViewportSize({ width: 1360, height: 820 });
    await p.evaluate(() => lutBrowser());
    await p.waitForSelector("#cubeGrid .active");
    await p.screenshot({ path: "dist/LUT55.png" });
    const saved = p.waitForEvent("download");
    await p.click('[aria-label="Export Coastal teal at selected strength"]');
    const file = await saved;
    assert.equal(file.suggestedFilename(), "Coastal teal-65.cube");
    const text = require("node:fs").readFileSync(await file.path(), "utf8");
    assert(
      await p.evaluate((text) => {
        const parsed = parseCube(text);
        const c = filmCubes().film55_1;
        return (
          parsed.n === 17 &&
          parsed.data !== c.data &&
          parseCube(cubeText(c, 100)).data === c.data &&
          !validCubeLibrary({ luts: { broken: { n: 2, data: "bad" } } })
        );
      }, text),
    );
    await p.fill("#lutFind", "amber");
    await p.waitForFunction(() => $("#cubeGrid").children.length === 1);
    await p.click("#close");
    await p.evaluate(async () => {
      await unpack(new Blob([await packBytes()]));
    });
    assert(
      await p.evaluate(
        () =>
          project.clips[0].lutMix === 65 &&
          project.luts[project.clips[0].lut].n === 17 &&
          project.lutFavourites.length === 1,
      ),
    );
    await p.evaluate(() => {
      selected = project.clips[0].id;
      seek(0.3);
      colourStudio();
    });
    await p.click('#colourTabs button:text("Match")');
    await p.click("#pinShot");
    await p.selectOption("#matchMethod", "Luma");
    await p.check("#centreMatch");
    await p.click("#matchShot");
    assert.equal(await p.inputValue("#matchMethod"), "Luma");
    await p.click("#restoreShot");
    await p.click("#cancelGrade");
    const curves = await p.evaluate(() => {
      function patch(n) {
        const el = document.createElement("canvas");
        el.width = el.height = 100;
        const g = el.getContext("2d");
        g.fillStyle = "rgb(" + [n, n, n] + ")";
        g.fillRect(20, 20, 60, 60);
        return sampleShot(el);
      }
      const a = patch(95),
        b = patch(132);
      return [tonalMatch(a, b, "Tonal", true), tonalMatch(a, b, "Luma", true)];
    });
    assert.equal(curves[0][0][2], 165);
    assert.equal(curves[1].length, 1);
    assert.equal(curves[1][0][2], 165);
    await p.evaluate(async () => activate(fresh()));
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=black:size=320x180:d=1:r=24",
      "-y",
      "/tmp/black55.mp4",
    ]);
    await p.setInputFiles("#files", "/tmp/black55.mp4");
    await p.waitForFunction(
      () => current()?.kind === "video" && media(current()).el.readyState >= 2,
    );
    await p.evaluate(() => lutBrowser());
    await p.setInputFiles("#cubeFiles", {
      name: "White.cube",
      mimeType: "text/plain",
      buffer: Buffer.from("LUT_3D_SIZE 2\n" + "1 1 1\n".repeat(8)),
    });
    await p.fill("#lutStrength", "50");
    await p.click("#cubeGrid button:has-text('White.cube')");
    await p.evaluate(() => lutBrowser());
    await p.waitForSelector("#cubeGrid .active");
    assert(await p.isDisabled("#cubeGrid button:has-text('Remove')"));
    await p.click("#close");
    const ready = p.waitForEvent("download", { timeout: 60000 });
    await p.evaluate(() => offlineExport(270, 24, 2000000));
    await (await ready).saveAs("/tmp/lut55.mp4");
    const rgb = execFileSync("ffmpeg", [
      "-v",
      "error",
      "-i",
      "/tmp/lut55.mp4",
      "-frames:v",
      "1",
      "-vf",
      "scale=1:1",
      "-pix_fmt",
      "rgb24",
      "-f",
      "rawvideo",
      "-",
    ]);
    console.log("LUT 50% RGB", [...rgb]);
    assert(rgb.length === 3 && rgb.every((v) => Math.abs(v - 128) < 5));
    assert.deepEqual(errors, []);
    console.log(
      "Decoded HDR, SDR signal, tonal matching, LUT browser, Pack and MP4 passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
