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

## 2.0 developer preview

The tests use Chromium on Linux. Queued renders use isolated in-memory copies of the edit. The workflow suite exercises queued renders, the asset catalogue, caption ripple timing, mixer levels, adjustment layers, numeric keyframes and project exchange. WebRTC offer and answer creation worked. The test host supplied no ICE candidates. A Playwright relay exercised the data protocol and remote seek only. No relay is shipped.

For a repeatable local test, serve web/ over localhost and set EDITOR_URL to the server. Run `node tests/phases.cjs`, `node tests/benchmark.cjs` and `node tests/formats.cjs`. Run `bash tests/run.sh` for the combined media, model, phase and benchmark checks.

### Sample scene timings

A single headless Linux run rendered the sample background and title with one-pixel canvas readback. The benchmark discards five warmup frames and measures 30 draws. It excludes media decoding, encoding, presentation and disk writes. These numbers cannot predict device playback performance.

| Short edge in pixels | Median ms | 95th percentile ms |
|---|---:|---:|
| 270 | 1.20 | 1.80 |
| 540 | 2.90 | 4.50 |
| 1080 | 10.00 | 11.80 |

### Production gates

- Sign Windows binaries using the publisher certificate and windows/sign.ps1. On a trusted signed installation run windows/verify-update.ps1 with the candidate installer path to check both Authenticode signatures and certificate continuity. This helper does not install software or prevent rollback. No production certificate was available for this preview.
- Android requires a protected release key, an app bundle, store declarations covering microphone and local peer permissions and installation tests on supported API levels. Use a separate application ID or a clean device for a different signing identity. Back up edits before changing signatures.
- Pair two devices on a private network and verify transfer integrity, explicit remote permission, reconnect and disconnect. Test offline editing with networking disabled. Test low-storage recovery, long exports, portrait rotation, high DPI, screen-reader focus and keyboard navigation.
- Direct3D and Vulkan rendering, verified native hardware encode integration, neural object removal and stem separation, HDR mastering, live nested timelines, surround output, conflict resolution and a community marketplace remain outside the tested preview.

## 2.1 preview

The Linux Chromium suite passed tool filtering and keyboard launch, marker creation, snapping by pointer drag, save and reload, portable project round trip, transcript ripple, undo and mobile preset selection. The format test exercised all four presets using a 0.1-second scene. FFprobe confirmed 540 × 960 at 24 fps, 1080 × 1080 at 30 fps, 1080 × 1920 at 60 fps and 3840 × 2160 at 30 fps. These are short functional checks. They do not establish long-form stability or target-device performance.

## 2.2 preview

Linux Chromium checks covered manual caption creation, a mobile preview, batch styling without changing an ordinary title, undo and redo, Pack and reopen, SRT text export and editing one word start. The English Vosk fixture produced three captions with word timing data. The MP4 test set a word change at 0.75 seconds, rendered at 960 × 540 and decoded frames with FFmpeg. The green highlight moved from the left word at 0.625 seconds to the right word at 0.875 seconds. Recognition accuracy and physical device behaviour have not been measured.

## 2.3 preview

The Linux Chromium test in tests/packs.cjs exercises all 16 layouts in landscape, portrait and square canvases. It checks that the artwork changes between entrance and midpoint, that the 16 midpoints are distinct and that the phone gallery fits a 360-pixel viewport. It also checks text editing, undo, project packing and reopening, timeline insertion and separate starter projects. FFmpeg decoded the centre pixel of a portrait export before and during the Signal wipe.

The [showcase](Motion-Packs.mp4) was rendered in the editor at 960 × 540, 24 fps, for 28 seconds. Set EDITOR_URL to a local instance and run `node tests/showcase.cjs` to regenerate it. These tests do not establish performance on physical Windows or Android devices.

## 2.4 preview

In Linux Chromium, tests/colour.cjs checks neutral output, channel isolation, mask coverage, inversion, the 360-pixel layout, Cancel, Apply, undo, redo and reopening a packed project. A negative one-stop adjustment on an imported H.264 test pattern halved the sampled RGB sum within tolerance. The adjustment layer test checks the centre and edge of a uniform still.

The export test applies a positive one-stop correction under a feathered ellipse to a grey still with RGB values of 90. FFmpeg decoded a frame at 0.25 seconds from the 960 × 540 MP4. The red channel measured 86 at the edge and 190 at the centre. The test allows for video conversion and compression. It checks spatial coverage, not calibrated colour accuracy. Physical Windows and Android performance remains unverified.

## 2.5 preview

The Linux Chromium test in tests/match.cjs captures a graded still, reopens Match after Cancel, checks the 360-pixel layout, restores the draft and matches two imported stills. It checks strength, undo, redo, Pack, reopening and clearing the reference. FFmpeg samples each half of the exported MP4. On a uniform reference and grey target, decoded RGB averages were (145, 110, 97) and (145, 110, 95). This controlled check covers the preview-to-export path. It does not measure matching quality on real-world scenes or performance on physical devices.

## 2.6 preview

The Linux Chromium test in tests/tracking.cjs generates one second of H.264 footage with a small moving target. It checks low-confidence pausing on a plain area, Cancel, tracking across the shot, 360-pixel phone layout, confidence strip seeking, manual correction, invalid timestamps, undo, redo, Pack, reopening and reuse for title keys.

FFmpeg decodes the spotlight MP4 at 0.25 and 0.75 seconds. The test samples two background locations just below the motion path. It requires the brighter location to switch sides by more than 35 green-channel levels. This synthetic test does not measure tracking accuracy on real scenes or performance on physical devices.

## 2.7 preview

The Linux Chromium test in tests/privacy.cjs draws a synthetic plate and verifies automatic detection, mobile layout, background model loading, Cancel, Apply, tracked mask editing, undo, redo and project reopening. FFmpeg decodes an exported frame and checks that a solid mask covers the plate while a sample of sky stays bright. A second export uses a saved path on a uniform clip. The dark location must move between 0.25 and 0.75 seconds.

During development the detector placed an ellipse on the [MediaPipe portrait](https://storage.googleapis.com/mediapipe-assets/portrait.jpg). Plate boxes overlapped the labelled plate in images eu1 through eu6 from [OpenALPR benchmarks](https://github.com/openalpr/benchmarks/tree/master/endtoend/eu). These examples informed tuning and are not an independent accuracy benchmark. The fixtures are not bundled. Detection can miss targets and produce false positives. Always review the delivered video.

## 2.8 preview

The Linux Chromium test in tests/transitions.cjs checks 16 distinct thumbnails, category filtering, desktop drag-and-drop, the 360-pixel layout, preset reuse and deletion, removal, undo, redo and Pack reopening. It draws each style at three times in landscape, portrait and square projects.

The MP4 test trims two H.264 videos so green frames lie outside both trims. FFmpeg decodes all 24 frames of a one-second export. The red-to-blue dissolve must increase the blue channel through the blend, retain both colours at the cut and exclude the green frames. The test measures frame averages. It does not establish physical device performance.

The [showcase](Transitions.mp4) uses generated scenes and labels on a separate track at 960 × 540, 24 fps. Set EDITOR_URL to the local editor and run `node tests/transition-demo.cjs` to regenerate it.

## 2.9 preview

The Linux Chromium test in tests/speed.cjs checks all seven presets, curve editing by pointer and slider, split continuity, Cancel, preview playback and phone layout. A synthetic source contains red and blue sections with 440 Hz and 880 Hz tones, plus green frames outside the selected trim.

The test inserts and resizes a silent hold on a variable-speed clip, packs and reopens it, then exports at 960 × 540 and 24 fps. FFmpeg decodes all 36 frames and checks the colour boundary and silence inside the hold. A second export reverses the one-second trim with a mirrored speed curve. The test checks blue then red and compares the decoded tone frequencies early and late in the export. These tests do not measure playback smoothness on physical devices.

## 3.0 preview

The Linux Chromium test in `tests/workspace.cjs` checks cut navigation, 24 fps frame stepping, playback looping, focus view, named layout recall and deletion, filename search, type filtering and sorting. It opens the library at 820 × 1000, 320 × 700, 360 × 760 and 844 × 390, checks horizontal overflow and fits a 20-minute project into the timeline. These are simulated viewports.

With a playback loop from 0.20 to 0.45 seconds, the test exports a one-second scene. FFprobe counted all 24 frames at the requested 24 fps. This covers the offline MP4 exporter.

## 3.1 preview

The Linux Chromium test in `tests/precision.cjs` drags both trim handles, undoes the first trim, snaps the second to the playhead and checks the next magnetic clip's position. It changes easing with a preset and pointer, rejects a duplicate shortcut, uses a reassigned shortcut and checks the 1080 × 1920 Reels / TikTok preset after reframing.

The mixer test solos a separate track, checks stem isolation, then renders a two-second 440 Hz tone through the offline mixer with pan set fully right. The absolute 16-bit sample peaks were 0 left and 4274 right. It also checks the mixer for horizontal overflow at 360 pixels. Device audio latency and hardware encoding were not measured.

## 3.2 preview

The Linux Chromium workflow in `tests/production.cjs` stacks two video layers, marks two camera cuts and verifies source offsets. It checks the multicam viewer at a simulated width of 360 pixels, imports a 2 × 2 × 2 identity LUT and measures offline audio using a 440 Hz tone. The music stem peak after 12 dB of ducking was 0.251 of its original value.

The same project receives a Pop title and a compound clip. The test opens the nested timeline, returns to the main timeline and reopens a portable pack. It pauses the queue, prioritises a job, resumes, cancels and retries. FFprobe counted 60 frames in the two-second 30 fps MP4. This checks the render workflow and duration. It does not establish hardware performance or gapless audio on real devices.

## 3.3 preview

In Linux Chromium, tests/finish.cjs opens all four scopes, reloads a saved graphics template, restores a named version as a copy and simulates loss of the latest project record in a temporary profile. It checks foreground and background matte pixels and a 360-pixel-wide chroma key view.

The test packs and reopens a half-speed 12 fps clip with a moving red square against green. FFmpeg decoded 24 frames from the one-second MP4. The square's horizontal centre measured 37.50, 40.35 and 43.50 pixels at frames 0, 2 and 4 after scaling to 160 × 90. The midpoint checks motion between the original positions. This synthetic example does not cover occlusion, fast pans, variable frame rates or device-specific GPU drivers.

## 3.4 preview

The Linux Chromium test in `tests/rhythm.cjs` generates eight audio pulses, aligns footage to alternate pulses with a 50 ms offset and keeps a manually excluded gap. A separate speech run using the optional local test WAV protected 15 recognised words. The test checks both stabilisation transforms with synthetic positions, selective batch grading, a saved export profile after reload, and application of Film burn. The transition suite renders all 20 styles in three aspect ratios.

The touch test dispatches touch events in a 390 × 844 Chromium viewport and checks frame rounding and pinch zoom. Physical Android responsiveness, stabilisation quality on handheld footage and speech accuracy across languages still require device and footage testing.

## 3.5 preview

The Linux Chromium test in `tests/post.cjs` switches shortcut presets, exports Arabic cues to SRT, reopens the pack and restores the original word timing. It compares the offline mixer against a baseline at 1 kHz. A 6 dB boost measured within 0.1 dB of the target, and the gate reduced the quiet section to zero at the sampled 16-bit peak.

The tracker runs backwards on the moving target from `tests/tracking.cjs`. The test checks that face detection reports no face on this target, then uses the tracked path for a 9:16 crop. Face and person modes each located a subject on the optional local Matplotlib portrait sample. This does not measure accuracy across different footage.

With 500 scene clips at 80 pixels per second, the initial 1360 × 820 test viewport painted 24 thumbnail strips. Scrolling to the end loaded the last strip. Device frame rates remain unmeasured.

## 3.6 preview

Run `bash tests/run.sh` in the configured Linux test environment. The new `tests/media.cjs` uses Chromium, generated test video and isolated browser storage. It builds two 240p proxies, switches sources and clears proxies. It removes a stored source, checks rejection of an image replacement for a video, restores the original and checks both cuts after reopening. It exercises number keys and the camera transport, checks red desaturation against green and grey pixels, and pauses and resumes a queued MP4 while renaming the live project.

At 390 × 844 with low-memory mode enabled, seeking through 14 consecutive clips left four players and four thumbnail samples per video. The media dialog had zero pixels of horizontal overflow. Simulating the Android memory event cleared idle players. These are browser observations. They do not measure device RAM or validate the native callback.

### Physical device checks still pending

1. Record OS, device model, RAM, Edge or WebView version, build tag and power mode. Use a disposable project. Import two 30-second 1080p H.264 videos with audio. Stack them, align the starts and build 360p proxies. Compare playback, scrubbing and memory on originals and proxies.
2. Play angles for 20 seconds, switch ten times and apply. Grade one shot in Mixer. Queue a 540p MP4 and continue editing. Pause at a checkpoint, change the project name and resume. Check the saved video for accurate cuts, colour and uninterrupted audio.
3. On Android, record `adb shell dumpsys meminfo studio.omegamotion.editor` before and after five home/resume cycles while paused. Confirm the preview and sound resume. Repeat with a render active, noting any suspension. On Windows, record browser task manager memory and CPU for the editor tab.
4. Clear proxies, save a pack, close the app and reopen the pack. Check source resolution, grades and cut times. Repeat three times. Record peak memory, export duration, lost edits, crashes and any audible sync drift.

## 3.7 preview

Run `bash tests/run.sh` in the Linux test environment. The new `tests/finish37.cjs` creates two seconds of red and blue footage and a 1 kHz tone with a gap. Chromium found one cut at 1.00 seconds and one pause. The model loaded for this synthetic test. This checks the colour boundary and does not establish accuracy on faces or real footage.

The stereo mix measured −22.3 LUFS before normalisation. FFmpeg's ebur128 filter independently measured −16.006 LUFS on the normalised PCM for a −16 LUFS target. This test does not measure intersample peaks or AAC loudness.

The test reloads a cached proxy, checks the original URL in render mode, verifies interval easing against a linear neighbour, and round-trips transition motion, interval controls and output trim through a portable pack. At 390 × 844 the transition preview was visible and controls cleared the Apply bar. This is Chromium viewport coverage. Physical Android and Windows checks remain pending.

## 3.8 preview

Run `bash tests/run.sh` in the Linux test environment. The motion pack test draws all 24 layouts at three aspect ratios. The new `tests/studio38.cjs` toggles vectorscope guides, changes the warning level, reopens a packed Data ring and Marker caption, checks the master spectrum against a 440 Hz signal and verifies cutout settings. The spectrum's strongest bin was 441 Hz in Chromium. An optional local portrait fixture covered more pixels at +20 edge expansion than at −20. This measures control behaviour, not segmentation quality across scenes.

The recovery test creates a snapshot with a deliberately missing source, checks the warning, clears disposable proxies and restores a separate project with the original video. The snapping test queries 4,999 positions in a synthetic 5,000-clip timeline. This exercises the search logic without measuring interactive frame rates. The phone viewport test checks caption button widths and portrait settings at 390 × 844. Physical Windows and Android tests remain pending.

The 1080p draw and readback benchmark reported 12.2 ms median and 110.8 ms at the 29th of 30 sorted samples while additional tests ran concurrently. An isolated rerun reported 10.9 ms and 11.8 ms respectively. These figures describe this Linux host only.

## 3.9 preview

Run `bash tests/run.sh` in the Linux test environment. The new `tests/finish39.cjs` exercises tool search with keyboard navigation, recent tools and encoder capability reporting. It creates two sequence levels, edits an animated triangle, verifies the interpolated midpoint, reopens a portable project with its dynamics settings and unpacks the child into its parent. Horizontal stabilisation increased scale and preserved the vertical position in a synthetic lock-point test.

In Chromium the 440 Hz fixture peaked at 3,022 counts in 16-bit PCM without processing and 362 with the test compressor settings. Boosting the input to the limiter gave a sample peak of 8,230 counts at a −12 dBFS ceiling. This measures samples before final encoding and does not establish true peak compliance. The phone control layout was tested at 390 × 844.

Synthetic word timings exercise filler and repeat suggestions. The optional local speech fixture produced five unchecked suggestions. Selecting one and applying it shortened the clip. Review suggestions manually since repetitions may be intentional. This Linux host reported the default encoder path. Physical Windows and Android validation, including hardware acceleration, remains pending.

## 4.0 preview

Run tests/run.sh with the existing Chromium and FFmpeg setup. tests/studio40.cjs checks the workspace, Deliver dialog, six looks and mix setting, title insertion, footage reordering and connection IDs after Pack, simulated encoder preferences and recovery from invalid clip data. With the Vosk English sample at /tmp/test.wav, the phone viewport also exercises local transcription, caption assembly, a shorter timeline and preservation of the source project. This run included the sample.

These are Linux Chromium tests at desktop and phone viewport sizes. Windows installation, Android WebView behavior, GPU acceleration on target hardware and sustained long exports still need device testing.

## 4.1 preview

Run tests/run.sh. The new tests/studio41.cjs workflow uses a touch-enabled Chromium context at 390 × 844 for frame controls and checks trim timing with and without ripple. It checks magnetic attachment timing and redo preservation after a cancelled drag. A two-source project exercises selective proxy building and persistence of the original-media preference. The test reloads with a pending job and verifies a lighter 540p MP4 retry and removal from recovery storage.

Linux Chromium emulation does not establish native Windows or Android performance. Test long renders, memory pressure and shutdown during encoding on target hardware before relying on the queue for production.

## 4.2 preview

Run tests/run.sh. tests/studio42.cjs checks dragging and numeric motion edits, dB conversion, A/B recall, transition and mixer project exchange, named workspace reload, isolated mask noise removal, inverted portrait coverage and saved mask settings. It checks the graph, workspace, mixer and mask dialogs for horizontal overflow at 360 × 760. tests/transitions.cjs checks 24 distinct previews and exercises each style in landscape, portrait and square formats.

These tests use Linux Chromium. Check real touch input, graphics performance, audio output and installation on Windows and Android before production use.

## 4.3 preview

Run tests/run.sh. tests/studio43.cjs generates a two-scene video and checks selection, separate project creation, source offsets and preservation of the original edit. It also verifies track timing and undo, project exchange, four distinct caption renders and horizontal fit of the highlights and track dialogs at 360 × 760.

The 128 × 64 colour test compares WebGL 2 playback and CPU pixel output with wheel, curve and vibrance changes. The largest channel difference was 1 on a 0–255 scale in Linux Chromium. A simulated graphics failure exercised the CPU fallback. This checks output and does not measure graphics performance or verify hardware use on Windows or Android.

## 4.4 preview

Run tests/run.sh. tests/studio44.cjs checks the five desktop shortcut groups, persisted snap settings, beat and keyframe targets, frame rounding and bypass. Simulated frame intervals exercise quality reduction, recovery, pause and export exclusion. The test also saves and recalls a motion template, packs and reopens it, and exercises original and cleaned playback, WAV duration and undo at a 390 × 844 viewport.

Linux Chromium tests do not measure perceived speech quality or sustained native device performance. Check speech intelligibility, timing, touch input and memory pressure on Windows and Android before production use.

## 4.5 preview

Run tests/run.sh. tests/studio45.cjs checks smart filters and proxy updates, saved collections, speed integration, project exchange, lighting falloff and export preset dimensions. A two-second input with a variable ramp, optical flow and lighting produced the expected 70 frames in a 270p, 24 fps MP4. The test checks the group centre with two synthetic detection boxes and runs the group detector on the sample portrait when available.

The suite uses Linux Chromium with desktop and phone viewport sizes. Real group footage, sustained 4K encoding and native device behavior still need Windows and Android testing.

## 4.6 preview

- Linux Chromium drew and dragged linked tangents, interpolated a curve to a corner and reopened the mask from Pack. Shift assignment rejected a duplicate and launched the remapped tool.
- A two-second video and an audio copy overlapped by 500 ms. Equal-power gains squared summed to one at midpoint. The offline stereo mix contained signal during the overlap. Undo, redo, Pack, duration rejection and a 390-pixel viewport passed.
- Both bundled guidance models completed a one-second still portrait video. A simulated detection sequence exercised weak-match recovery and rejection of a large jump. This does not measure tracking accuracy on moving subjects.
- Scrolling through 500 clips and returning to the start kept fewer than 50 filmstrips attached at each sampled position. This measures DOM elements, not process memory or playback speed.
- Device installation, hardware playback and touch accuracy on physical Windows and Android devices remain unverified.

## 4.7 preview

Linux Chromium, synthetic media and the Playwright checks in `tests/studio47.cjs`.

| Check | Observed result |
|---|---|
| 5,002 clips with 4,999 dissolves and two long overlapping layers | All 600 queries returned the same ordered clips as a scan. One run took 338.4 ms for scans versus 20 ms to build the index and 2.4 ms to query it. This isolates layer selection and excludes decoding, drawing and encoding. |
| Indexed versus ordinary canvas rendering | Identical pixel output at 13 sample times including transition edges, a backward seek and the end of the edit. |
| Seeking through 16 video clips | Eight retained players in standard mode and four in 270p mode. Both transition inputs remained available. The first retired player had its source and seek listener removed. |
| Simulated hidden editor | The playhead stopped, players paused and manual resume rebuilt the index. |
| Offline export with 16 short clips, dissolves and a separate audio layer | 48 video frames at 24 fps with two seconds of audio. At most four players observed in 270p mode at five-frame sampling intervals. |

These measurements do not establish a whole-export speedup, peak RAM use or physical device performance. Windows and Android installation and sustained playback on hardware remain unverified.

## 4.8 preview

- Linux Chromium generated four distinct effect previews and four distinct animated title samples. Switching to Original and back restored the styled preview. Closing discarded the draft and the saved preset remained available.
- The 390 × 844 title editor fit without horizontal overflow. Project Pack restored both a kinetic title and a scene effect. Removing an effect and undoing the edit restored it.
- An offline export combining a video effect, Solar flare and a Bounce title produced 24 frames at 24 fps. The demonstration generated by `tests/creative-demo.cjs` contains all twelve new styles in 384 frames at 960 × 540.
- Physical Windows and Android validation remains outstanding. Browser performance with high-resolution blur and multiple effects depends on the device.

## 4.9 preview

- In Linux Chromium, forward and reverse feature matching completed an 11-point path on a moving synthetic target. Smoothing preserved a manual point and reduced an isolated position spike.
- Edge refinement separated uncertain pixels on a synthetic boundary without modifying the input scores. The portrait mask also changed on a photograph. This checks operation only. Tracking accuracy and segmentation quality across real footage remain unmeasured.
- A fixed transcript tested keyword matching, confidence ranking, an empty result, preview playback and a one-second selection limit. With the bundled offline model, searching an 8.30-second voice sample for “nine” selected a single 1.21-second passage. Its separate project retained the matching caption.
- A 390-pixel viewport fitted the passage selector. Focus, Flip and Trail produced distinct previews. Pack restored Trail with word timings. The nine-second caption demo exported 216 frames at 960 × 540 and 24 fps.
- Installation, sustained playback and model performance on physical Windows and Android devices remain unverified.

## 5.0 preview

Linux Chromium with synthetic media. C++17 native assertions and the Zig 0.13 WebAssembly build passed. In the browser, the compiled path matched the reference for all 8,294,400 RGBA pixels of a deterministic 4K test image. Masked and vibrance grades declined the compiled path. The tests also exercised a simulated encoder startup failure, a real three-frame 1080p encoder probe, opt-in WebGL export, compact memory settings, playback stats and a 390-pixel layout.

### Short 4K export benchmark

| Colour mode | First run | Second run | Mean |
|---|---:|---:|---:|
| Reference CPU | 3.256 s | 2.990 s | 3.123 s |
| Balanced | 1.768 s | 2.307 s | 2.038 s |

Run `tests/render50.cjs` with EDITOR_URL pointing to the served web directory. Each run rendered the same six-frame 3840 × 2160 scene at 24 fps with exposure, warmth and midtone adjustments. Timing runs from entry into offline export through MP4 creation, including encoder startup, excluding the download. The order was reference, balanced, balanced, reference. FFprobe verified H.264 dimensions and frame counts. The last output from each mode decoded to identical video frames.

These two runs per mode compare processing paths within 5.0. They do not establish a typical speedup for longer edits or a comparison with an earlier release. The format suite also passed short 4K exports at 30 and 60 fps. Sustained performance, physical GPU usage and Windows and Android device validation remain open.

## 5.1 preview

The Chromium workflow in `tests/studio51.cjs` checks original and draft previews, cancellation, undo and redo, phone dialog widths at 390 pixels, project Pack round trips and invalid settings. It samples mask boundaries and compares alpha, luma, inverted and partial-strength mattes against known pixels. It applies a masked adjustment, verifies a one-second MP4 contains 24 frames with FFprobe, then samples video and saves chroma cleanup settings.

These are Linux browser checks. Native Windows and Android testing, including sustained playback on mobile GPUs, remains outstanding.

## 5.2 preview

Run `tests/studio52.cjs` with EDITOR_URL set to the served web directory. The 1360 × 820 workflow changes the order of shortcuts, recalls a saved workspace, reloads preferences, moves ten frames in both directions and checks zoom anchoring within 10 ms. A middle-button drag pans 90 pixels without changing clip data or playhead time.

At 390 × 844, Chromium touch emulation checks the automatic tool order, Split and Undo, a single frame tap, the Next frame target size, repeat on hold and stopping after release or cancellation. These checks run in Linux. Native Windows mouse drivers and physical Android touch behavior still require device testing.

## 5.3 preview

Run `tests/studio53.cjs` with EDITOR_URL pointing to the served web directory. A two-second 48 kHz fixture mixes six equal-amplitude sine waves. The test compares the final second of offline audio before and after applying an 80 Hz low cut, 60 Hz hum removal and a 6 dB boost at 5.5 kHz, including a project Pack round trip.

| Frequency | Measured change in Chromium |
| --- | ---: |
| 30 Hz | −17.1 dB |
| 60 Hz | −76.7 dB |
| 120 Hz | −87.7 dB |
| 180 Hz | −103.5 dB |
| 1 kHz | +0.2 dB |
| 5.5 kHz | +6.0 dB |

These measurements apply to steady synthetic tones at the filter frequencies. Noise reduction on real recordings varies. The test also checks 50 Hz notch placement, legacy five-band mapping, invalid settings, source comparison and dialog overflow.

Chromium with a simulated microphone checks permission retry, live level updates, countdown cancellation, microphone release, take playback, retaking and clip placement at 0.65 seconds. Physical Android and Windows microphone quality, latency and device permissions remain unverified.

## 5.4 preview

Run `tests/studio54.cjs` with EDITOR_URL pointing to the served web directory. The Chromium workflow checks distinct paused frames for all four title effects, combining mark and emoji grouping, style reuse without overwriting text, and dialog widths at 390 pixels. It checks anticipation and overshoot numerically, applies a four-second motion preset to a one-second clip, undoes and redoes the change, reopens a Pack and verifies a 24-frame MP4 with FFprobe.

The [sample project](Ridge54.omotion) uses four procedural scenes and four animated titles. It was reopened in the editor and exported as [960 × 540 H.264](Ridge54.mp4) at 24 fps. FFprobe reported 240 frames and 10 seconds. Tests used Linux Chromium. Font rendering, performance and touch interaction on physical Windows and Android devices remain unverified.

## 5.5 preview

Run `tests/studio55.cjs` with EDITOR_URL pointing to the served web directory. Chromium identified PQ and HLG on two limited-range 10-bit I420 frames containing equal numbers of black and white samples. Both measured a peak of 100% and 50% of samples at or above 90%. The test also imports two FFmpeg-generated VP9 Profile 2 files tagged BT.2020 with PQ or HLG transfer characteristics and checks the decoded signal panel. These synthetic clips test signalling and level calculations. Physical HDR playback and display calibration remain unverified.

The workflow covers SDR threshold and master curve controls, centre sampling, luma and tonal RGB curves, reference restore, project favourites, library validation, LUT strength and .cube download. A white LUT at 50% on black decoded from the exported MP4 as RGB (128, 128, 128). The test checks dialog width at 390 pixels. Windows and Android device tests remain outstanding.
