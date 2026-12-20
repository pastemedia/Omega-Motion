// SPDX-License-Identifier: GPL-3.0-or-later
importScripts("vendor/ffmpeg-core.js");
onmessage = async ({ data: { bytes, args, audio, fps, direct } }) => {
  try {
    const wasmURL = new URL("vendor/ffmpeg-core.wasm", location.href).href;
    const engine = await createFFmpegCore({
      mainScriptUrlOrBlob: "core.js#" + btoa(JSON.stringify({ wasmURL })),
    });
    let log = "";
    engine.setLogger(
      ({ message }) => (log = (log + message + "\n").slice(-700)),
    );
    engine.FS.writeFile("input", bytes);
    if (audio) {
      engine.FS.writeFile("audio.pcm", audio);
      engine.exec(
        ...(direct ? ["-r", String(fps), "-f", "h264"] : ["-f", "ivf"]),
        "-i",
        "input",
        "-f",
        "s16le",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-i",
        "audio.pcm",
        ...args,
        "output.mp4",
      );
    } else engine.exec("-i", "input", ...args, "output.mp4");
    if (engine.ret !== 0) throw Error(log);
    const out = engine.FS.readFile("output.mp4");
    postMessage({ out }, [out.buffer]);
  } catch (e) {
    postMessage({ error: e.message });
  }
};
