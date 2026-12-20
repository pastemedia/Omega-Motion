// SPDX-License-Identifier: GPL-3.0-or-later
importScripts("vendor/ffmpeg-core.js");
onmessage = async ({ data: { bytes, args } }) => {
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
    engine.exec("-i", "input", ...args, "output.mp4");
    if (engine.ret !== 0) throw Error(log);
    const out = engine.FS.readFile("output.mp4");
    postMessage({ out }, [out.buffer]);
  } catch (e) {
    postMessage({ error: e.message });
  }
};
