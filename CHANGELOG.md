# Release notes

## 0.2 • Workspace

- Switch between light and dark with the split circle in the header.
- Drag a panel edge or timeline divider to resize. Double-click to reset. Float a panel using its corner arrow and move it by the dotted handle inside the editor.
- Toggle Magnetic to close gaps on Footage. Drag clips into a new order. Other tracks retain their timing.
- Pinch the timeline to zoom and double-tap either side of the monitor to skip five seconds.
- Sampled filmstrips and audio peak displays load asynchronously. Waveforms are limited to decodable media under ten minutes and 120 MB.

## 0.3 • Rendering

- Choose frame-by-frame MP4 on WebCodecs devices. The engine samples every timeline frame, waits for seeks, mixes stereo offline and uses an H.264 hardware preference with VP8 and FFmpeg fallback. System video decoders still control source seeking. Frame mode buffers media, skips video sound if the browser cannot decode it, shifts pitch at changed speeds and supports up to 15 minutes. Keep projects short on mobile.
- Run the C++ timing tests and regenerate the bundled WebAssembly module using Zig 0.13 and a C++17 compiler with `bash native/build.sh`.
- Recovery copies appear in Projects on edits about 30 seconds apart. Opening one makes an independent project. Browser data deletion also deletes recovery copies.

## 0.4 • Motion tools

- Studio → Motion & timing adds linear speed ramps, Bézier interpolation controls, polygon masks, corner picture-in-picture and transform trails for keyframed footage.
- New wipe, iris, spin and typewriter entrances have adjustable duration. Select a video, choose Tools → Stabilize, then tap a distinct feature to apply inverse tracking keyframes. This replaces the current transform animation and crops 12 percent. Undo to revert.
