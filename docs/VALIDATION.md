# 1.0 preview validation

All checks below were run on Linux. The Windows launcher was cross-compiled. There were no Windows or Android devices attached.

| Check | Observed result |
|---|---|
| C++ timeline harness | Native timing, rate and easing assertions passed. WebAssembly module loaded in Chromium. |
| Browser workflow | New project, import, filmstrips and peaks, theme, floating panels, gap closure, edit, undo, keyframes, pack, reload and export passed. |
| Audio and compositing | Tested synthetic audio offset, a two-input blend, and H.264/AAC output. A 2-second 30 fps example produced 60 frames and 2.000 s on each stream. |
| Formats | Six-frame synthetic scenes exported at 60 fps for 540×960, 1920×1080 and 3840×2160. This checks format support only. |
| Models | Vosk transcribed a test sample. MediaPipe inference, RNNoise processing and ONNX 3× image dimensions checked. Accuracy, creative quality and device speed remain unmeasured. |
| Packaging | APK signature and byte-level asset comparisons passed. The APK uses the same development certificate as 0.2. |

## Repeating checks

Run the build and browser checks in the README. To repeat the format smoke test, serve web on port 8778, then run `node tests/formats.cjs`. It writes the three clips under /tmp. Run tests with a disposable browser profile.

## Before production

Test upgrade and uninstall on Windows x64 and Android 10 through current Android versions. Verify device file pickers, microphone, portrait and landscape rotation, external media access, recovery after interruption, long project A/V synchronization, thermal limits, accessibility, high DPI, weak GPUs and low memory. Sign with trusted publisher credentials and verify release notices before distributing a stable build.
