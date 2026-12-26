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

## 0.5 • Local assistance

- Clean speech uses RNNoise. Isolate speech also attenuates low voice probability sections. Both create a new mono audio clip and mute the original. Music stem separation remains outside this preview.
- Import a trusted Vosk browser model archive named *.tar.gz through Media to switch language until restart. The archive must contain the model/ directory.
- AI upscale uses the ONNX sub-pixel CNN on each frame during offline export. Intended for small clips up to 720p input. This is CPU intensive. Preview continues to use the original.
- Smart reframe follows the portrait centre after choosing an output ratio. Patch object fills a fixed rectangle from adjacent pixels. Highlight reel appends up to three four-second sections ranked by audio energy.

## 0.6 • Finishing

- Three colour wheels for lift, gamma and gain. Click the histogram to cycle to a waveform or vectorscope. Audio mastering includes dialogue, music and limiter presets.
- Tools → Sync cameras compares the first 45 seconds of camera audio across offsets up to 15 seconds. It mutes non-reference angles. Align each camera on a separate track first.
- Layer graph combines pairs of tracks or earlier blend outputs, up to ten nodes. The final node is the picture. Remove all nodes to restore standard layering.
- Countdown and Ribbon graphics are available under Titles. Import a declarative effect plug-in from the community directory to use it via Tools → Extensions.

## 1.0.0-preview.1 • Distribution and onboarding

- Adds an optional Windows installer with Start Menu shortcut and uninstall entry. The Windows application still runs in an Edge app window.
- Projects → About & updates can install the included Coast pack. Import other community JSON packs using Media.
- The desktop editor can check GitHub releases once a day at startup when enabled. Installation is manual. Android opens the release page in the system browser.
- The packages are development builds. Production signing and physical device validation are outstanding.

## 1.1.0-preview.1 • Projects and workspace

- The first launch opens a project dashboard. Resume the most recently modified project, create a project with a chosen aspect ratio, open a portable project or browse recent edits, favourites and recovery copies.
- Pin a frame as a project cover, rename projects and save custom panel sizes from Workspace. Presets include Balanced, Cut, Colour and Monitor.
- Refreshed toolbar artwork, animated tile previews, hover scrubbing for video thumbnails and one-finger seeking on the monitor. Full-screen mode depends on host support.
- Choose a 270p preview to reduce the canvas memory footprint. Export quality remains independently selectable.

## 1.2 • Rendering preview

Use Export → Queue MP4 to render up to five snapshots sequentially while editing. Save completed files from Tools → Render queue before closing. Active jobs need the app open. Low memory mode limits pending frames. Recovery rotates three snapshots per project.

For optional desktop finishing with an installed FFmpeg, compile `c++ -std=c++17 native/finish.cpp -o finish` and run `./finish libx264 input.mp4 output.mp4` or `./finish preview input.mp4`. An appropriate FFmpeg build and hardware are required for h264_nvenc, h264_amf, h264_qsv or h264_mediacodec. This separate command operates on rendered files. The application still uses WebCodecs. Native timeline playback, Direct3D, Vulkan and device-specific acceleration remain unverified or outstanding.

## 1.3 • Studio collection

Choose Tools → Studio collection for 1,550 procedural variations across nine categories. These combine 100 entrance timings, 100 title designs, 100 colour grades, 150 effects, 100 ribbons, 300 synthesized sounds, 100 short music loops, 500 symbol and colour combinations and 100 sample-based templates. These are parameter combinations, not individually recorded or hand-drawn assets. Symbol rendering varies by device. Listen before adding audio. Templates create separate editable projects.

## 1.4 • Local speech and editing

Tools → Transcript edits captions, cuts their time ranges across all layers and suggests overlays from matching local filenames. Local models persists a Vosk language archive and can restore bundled English. Stereo centre and sides produces two mono library assets from a stereo source. This is mid-side processing. It cannot isolate arbitrary instruments. Existing portrait cutout, patch fill and restoration remain available. Generative inpainting, general rotoscoping and neural music separation are outstanding.

## 1.5 • Finishing preview

Tools → Track mixer sets independent gain and exports 48 kHz stereo WAV stems including muted tracks. Keyframe editor supports numeric transform and timing edits. Adjustment layer creates a timed colour filter above the current stack. Use brightness, contrast, saturation, hue, blur and opacity with the default compositor. Layer graphs bypass adjustments. Insert a completed queue render as a flattened clip in another project. Re-render for changes to its source. Live nesting, HDR mastering, optical flow, surround mixing and linked compound clips remain outstanding.

## 1.6 • Device link preview

Tools → Device link pairs two trusted devices with WebRTC host candidates. Exchange private offer and answer codes by paste or an external QR reader. No relay or discovery service is configured. Both devices must support direct connections. Android now requests network permission. Send a project up to 64 MiB, optionally auto-send later saves and explicitly open received copies. Enable remote playback controls on the editor, then close its dialog. Disconnect after use. Project library reuses local media and saves dated versions. Template commerce and conflict merging remain outstanding. The included community extension format accepts declarative data only.

## 2.0 • Developer preview

This cumulative preview includes the 1.2–1.6 releases. Choose Projects → Guide for a four-step walkthrough or Tools → Accessibility for contrast, reduced interface motion and larger toolbar targets. Tools → Link at playhead links overlapping clips for horizontal movement with magnetic mode off. Select a linked clip and use the same command to unlink. Podcast mix sets voice gain and EQ and enables dialogue compression.

The separate native finishing tool supports `./finish flow60 input.mp4 output.mp4` with FFmpeg motion-compensated interpolation. Inspect the last frames for edge loss. See docs/VALIDATION.md for test results and outstanding production requirements. This build is unsigned on Windows and development-signed on Android. Physical device testing, direct Wi-Fi validation and production distribution remain outstanding.

## 2.1 • Faster editing and delivery

- Open Tools or press Ctrl+K to search 39 commands by category, name or task. Try “subtitles” or “background export”. Press Enter when one result remains.
- Choose Markers on the timeline or press M to name and colour a time. Use Shift+M to manage markers and the bracket keys to jump. Snap includes markers. Transcript cuts remove markers inside the cut and shift later ones. Other edits keep markers at their project times.
- Export offers Review copy, Social HD, Fast motion and 4K quality. Every preset preserves the project shape and shows dimensions, frame rate and a rough file size based on the target bitrate. Actual output size varies with content and encoder.
- Back up with Pack before upgrading. Windows builds remain unsigned and Android builds use the development key. Physical device tests remain outstanding.

## 2.2 • Caption Studio

Open Tools → Caption studio or Titles → Caption studio. Select a caption to preview its animation. Choose Spotlight for karaoke, Pulse for pop emphasis, Editorial for a rising entrance, Reveal for progressive words or Classic for static subtitles. Set typeface, size, text colour, accent and background. Apply to a single clip or to all caption clips.

New offline transcriptions retain word starts. Imported SRT, older clips and typed captions use even timing when word timings are unavailable or the word count changes. Use Word timing to refine the current clip in seconds or from the preview slider. The first word starts with the caption. Words are separated by whitespace. Pack retains styles and timing. Render video to include animation. SRT carries plain text and line times only.

This preview uses the existing Windows and Android runtimes. Windows is unsigned and Android is development-signed. Back up projects using Pack before upgrading.

## 2.3 • Motion packs

Use Titles → Motion packs or search Tools for “intro”. Choose Meridian for travel, Signal for podcasts, Folio for editorial or Velocity for sports. Each pack includes an animated intro, transparent lower third, chapter card and transition. Play or scrub a preview, change the copy and colours, then set the duration.

Add to timeline creates an editable overlay. Place the playhead on a cut to centre a transition, leaving at least half its duration on each side. These wipes cover a cut without changing the underlying media. Lower thirds and wipes preview over sample footage. Disable a custom layer graph before adding a new graphics track. Select a graphic and choose Edit motion graphic to update it.

New starter opens a separate project using the current aspect ratio, sample backgrounds and preset timing. It carries over the accent and the selected graphic’s copy and type colour. Pack retains the graphics for later editing. Use version 2.3 or newer to reopen projects with motion packs.

[Watch the 28-second MP4 showcase](https://github.com/pastemedia/Omega-Motion/raw/refs/tags/v2.3.0-preview.1/docs/Motion-Packs.mp4) · [Desktop gallery](docs/MotionPacks.png) · [Phone layout](docs/MotionPhone.png)

## 2.4 • Colour Studio

Select a video, still, motion background or adjustment layer and open **Tools → Colour studio**. Balance shadows, midtones and highlights with three wheels. Adjust exposure, warmth, tint and vibrance. Shape the master and individual RGB curves, then use Split to compare the result. Copy and paste grades between clips or apply a correction in one undo step.

Use a feathered ellipse, box or gradient to limit the new corrections. Inspect coverage in Mask view and invert it to grade the outside. These masks preserve layer transparency. Grading uses display-referred SDR and CPU processing, which can slow high-resolution previews and exports.

[Desktop view](https://github.com/pastemedia/Omega-Motion/blob/v2.4.0-preview.1/docs/ColourStudio.png) · [Phone view](https://github.com/pastemedia/Omega-Motion/blob/v2.4.0-preview.1/docs/ColourPhone.png)

## 2.5 • Shot matching

Open **Colour studio → Match** on a graded shot and choose **Set reference**. On the next shot choose **Match colours**. Inspect the RGB parade, adjust Strength and refine individual curves before applying. Restore returns to the previous draft.

The local SDR matcher estimates channel balance and contrast from the visible frame. Choose similar compositions and hide overlays for better results. A match replaces the Colour Studio draft including any mask. The session reference stays in memory until cleared, replaced or the editor is closed. Applied curves travel with packed projects.

[Desktop](https://github.com/pastemedia/Omega-Motion/blob/v2.5.0-preview.1/docs/Match.png) · [Phone](https://github.com/pastemedia/Omega-Motion/blob/v2.5.0-preview.1/docs/MatchPhone.png)

## 2.6 • Motion tracker

Select a video, open **Tools → Motion tracker**, tap a distinct detail on the subject and choose **Track forward**. Inspect confidence, correct individual samples and continue from a new point. Reuse the saved path for a title, a moving colour mask, a spotlight or stabilisation.

Tracking uses local image patches. Fast movement, occlusion and repeating patterns can cause drift. Review the result before applying. Spotlight replaces the Colour Studio grade. Titles use independent position keys.

[Desktop](https://github.com/pastemedia/Omega-Motion/blob/v2.6.0-preview.1/docs/Tracking.png) · [Phone](https://github.com/pastemedia/Omega-Motion/blob/v2.6.0-preview.1/docs/TrackingPhone.png)

## 2.7 • Privacy tools

Select a video or image and open **Tools → Privacy**. Detect faces or licence plates offline, blur portrait backgrounds, or place manual boxes and ellipses. Choose Blur, Pixelate, Mosaic or Solid. Use **Follow path** with a saved Motion tracker path.

**Review every exported frame before sharing.** Detection and tracking can miss targets or cover unrelated areas. The plate detector is designed for wide, single-line plates. For sensitive details, use an oversized solid cover with zero feather. Project packs include unmodified source media.

[Desktop](https://github.com/pastemedia/Omega-Motion/blob/v2.7.0-preview.1/docs/Privacy.png) · [Phone](https://github.com/pastemedia/Omega-Motion/blob/v2.7.0-preview.1/docs/PrivacyPhone.png)

## 2.8 • Transitions

Open **Transitions** on the timeline. Drag an animated thumbnail onto a cut or choose the cut and tap Apply. Pick from 16 styles, adjust duration and easing, and save custom presets on this device. Select an applied transition to change or remove it.

Transitions work between adjacent videos, images and motion backgrounds on the same track. They hold the first and last visible frames across the cut, leaving clip lengths and audio timing unchanged. The shorter clip limits the duration.

[Watch all 16 transitions](https://github.com/pastemedia/Omega-Motion/raw/refs/tags/v2.8.0-preview.1/docs/Transitions.mp4) · [Desktop](https://github.com/pastemedia/Omega-Motion/blob/v2.8.0-preview.1/docs/Transitions.png) · [Phone](https://github.com/pastemedia/Omega-Motion/blob/v2.8.0-preview.1/docs/TransitionsPhone.png)

## 2.9 • Speed Studio

Select a video or audio clip and open **Speed studio**. Drag speed points or use numeric sliders to shape a ramp from 0.25× to 3×. Preview the source, compare source and clip clocks and choose whether later clips on the same track move. Seven presets include Hero moment, Slow reveal and Soft landing.

On video, insert a silent freeze frame at the scrubber and adjust its duration later. Reverse clip makes a local copy of the selected trim, reversing the media, audio and speed curve. Use short sections on memory-constrained devices.

Slow motion repeats available frames. Exported sound changes pitch with playback speed. The source preview shows original media, including details obscured by privacy masks in the timeline.

[Desktop](https://github.com/pastemedia/Omega-Motion/blob/v2.9.0-preview.1/docs/Speed.png) · [Phone](https://github.com/pastemedia/Omega-Motion/blob/v2.9.0-preview.1/docs/SpeedPhone.png)

## 3.0 • Editing workspace

- Use **F** to hide the side panels, **↑** and **↓** to jump between edits and **\\** to fit the timeline. Choose 24, 25, 30, 50 or 60 fps for frame stepping.
- Mark a section with **I** and **O**, toggle looping with **L** and clear the range with **×**. These controls affect preview playback only. Exports keep the full timeline.
- Search media by filename, filter by type and sort by name or duration. Switch between a list, grid and large thumbnails.
- Save named workspaces on this device with panel sizes, track height, playhead following, thumbnail mode, stepping rate and preview quality.
- Updated phone and tablet controls, sharper project covers and less repeated canvas work during playback and export.

## 3.1 • Timeline, motion and audio

- Select a clip and drag a gold handle inward to trim it. Zoom in if the clip is too narrow for handles. Snap picks the closest edge, marker or playhead within seven pixels. Hold Alt to bypass it. Magnetic mode closes gaps on the Footage track.
- In **Tools → Track mixer**, pan each track, mute or solo its audio, adjust master gain and monitor peak levels. These mix settings affect preview and export. Individual WAV stems bypass mute and solo.
- In **Tools → Keyframe editor**, choose an easing preset or drag the two curve handles vertically. The curve shapes motion between every pair of keys on the selected clip.
- Open **Workspace → Keyboard shortcuts** to reassign 11 actions to letters or digits. Settings stay on this device.
- Export presets now include YouTube HD, Shorts, Reels / TikTok, Instagram portrait and square posts. If the aspect ratio differs, use the review button to change the project, check framing and reopen Export. Undo restores the previous ratio.
- Fixed a timing issue that could replace an entered caption word start when opening the editor.

## 3.2 • Multicam and compound editing

- **Switch camera** shows overlapping video sources side by side. Scrub and tap an angle at each cut, remove unwanted marks and apply the sequence in one edit. Switching pictures leaves all angles audible. Use the mixer to choose the audio.
- **Compound clip** collapses selected clips into one movable block. Open it to edit the original layers, return with Main timeline or choose Unpack. This preview supports one nesting level and uses the project clock and tracks. Creating a compound or applying multicam cuts turns off magnetic mode to preserve sync.
- **Audio ducking** analyses the voice track and lowers music above a chosen threshold. Set reduction, lead-in and recovery. Run analysis again after changing voice timing. The detector measures audio level and can also respond to non-speech sounds.
- **Title designer** previews Rise, Pop and Fade animations with adjustable typeface, size, colours and timing.
- **LUT browser** compares imported 3D .cube files on the selected source thumbnail. LUTs stay in the project and require WebGL 2.
- **Render queue** supports pausing after the current MP4, prioritising a waiting job and retrying a cancelled or failed job. Keep the app open and save completed videos before closing it.

## 3.3 • Finishing and recovery

- **Chroma key** lets you sample a background colour, check a black-and-white matte and adjust tolerance, edge softness and spill removal. Requires WebGL 2.
- **Optical flow** estimates motion between source frames during frame-by-frame MP4 export, including queued jobs. Enter the source frame rate and choose half speed, quarter speed or your existing speed curve. Live playback and real-time export use regular frame sampling.
- **Colour scopes** shows a luma waveform, RGB parade, vectorscope and histogram together, with near-black and near-white percentages.
- **Motion packs → Template editor** saves reusable designs on this device, including text, colours, type scale, duration and animation timing.
- **Version history** keeps ten rotating automatic snapshots plus named versions. Open a version as a separate project. If the last project record is missing at startup, the editor looks for its latest local snapshot.
- WebGL grading reuses texture allocations and shader locations. Playback sorts active layers and transition participants. Export seeks no longer trigger redundant preview draws.

## 3.4 • Rhythm and finishing

- **Remove pauses** lists quiet ranges before cutting. Adjust the volume threshold, minimum gap and padding. Choose **Protect spoken words** to run offline speech recognition, then uncheck any pauses you want to keep. Review the result before applying. The model can miss speech.
- **Sync to beats** detects rhythmic attacks or uses existing beat marks. Preview cuts on every beat, every second beat or every fourth beat and fine-tune the offset.
- **Stabilize** uses a tracked feature to smooth motion or lock a point. Adjust strength, smoothing and crop before replacing the selected clip's transform keys.
- **Transitions → Cinema** adds Film burn, Whip pan, Letterbox and Spin through, bringing the library to 20 transitions.
- **Batch colour match** previews multiple shots against one reference. Choose targets and strength, then apply the new Colour studio grades in one undoable edit.
- **Export → My export profiles** saves a named combination of resolution, ratio, frame rate, bitrate and format on this device.
- On touchscreens, swipe across the viewer and move down while dragging for fine frame stepping. Pinch on the timeline to zoom around your fingers.

## 3.5 • Framing, subtitles and sound

- **Smart reframe** can follow faces, people or an existing motion path. Pick a ratio, analyse the shot and adjust smoothing before applying. This changes the project ratio and replaces the selected clip's transform keys.
- **Motion tracker** adds reverse tracking and three search ranges. Standard mode retries uncertain matches with a wider search.
- **Speed studio** adds Double pulse, Action replay, Whip exit, Quick entrance and Elastic. All twelve presets remain editable.
- **Subtitle languages** keeps translations on shared cue timings. Enter translations manually, switch the displayed language and export that version as SRT.
- **Equaliser and noise gate** adds five frequency bands, three tonal presets, a flat setting and adjustable gate threshold and reduction. Settings apply to the selected clip in playback and export.
- **Workspace → Keyboard shortcuts** adds Left-hand cuts and Review and logging presets, with a way to restore previous bindings.
- Long timelines load thumbnail strips near the visible area. Keyframe lookup uses binary search and timeline redraws group clips by track in one pass.

## 3.6 • Media management and live camera cuts

- **Media manager** builds proxies sequentially at 240p, 360p, 540p or 720p. Open Media after importing clips, choose a height and build one or all missing previews. Switch between proxy and original, rebuild or clear copies. The size shown is compressed proxy data. Copies last until you leave the project. Exports use originals.
- **Relink** replaces a missing or unreadable file across its cuts in the current project. Choose the original take. The editor checks media type and duration but cannot verify take identity. Review the result before saving a portable pack. Earlier recovery snapshots and queued jobs keep their own source references.
- **Background renders** use the edit captured at queue time. Choose Export → Queue MP4 → Continue editing. The progress button reopens the queue. Pause at a frame checkpoint or resume. Encoding yields more time to playback while you edit. Keep the app open and save finished files before closing. Switching away on mobile may suspend rendering.
- **Switch camera** plays a muted preview through the overlap. Tap angles or use 1–9 to mark cuts and Space to pause. Scrub to refine the edit, then apply. Audio continues on the original tracks. Preview frame updates depend on decoder speed.
- **Colour studio → Mixer** adjusts saturation and luminance across six hue ranges. Adjacent ranges blend smoothly and neutral greys are preserved. Use Split to compare before applying.
- **Android and low-memory mode** sample four thumbnail frames per video, limit automatic waveform analysis to smaller clips, prune inactive players and reduce the encoder backlog. Android can release idle players when the app goes off screen.

## 3.7 • Scene review, motion and loudness

- **Find scenes** suggests cuts from RGB changes and offline face detection. Adjust sensitivity, inspect thumbnails and deselect false positives before applying. It samples every 0.2 seconds or more on long clips, up to 1,800 samples. Rapid cuts may be missed. Colour-only detection is available when the face model cannot load.
- **Remove pauses → Auto threshold** estimates a threshold from quiet and loud 20 ms windows. Review checked ranges, adjust duration and padding or protect recognised speech before cutting. If levels are too similar, use the manual slider.
- **Keyframe editor** lets you select an interval and drag its easing handles. Each override follows the starting key. Use clip default restores the shared curve for that interval.
- **Transitions → Motion designer** adds an animated zoom pulse with adjustable horizontal and vertical focus to any transition. The effect follows the chosen easing and is saved with your preset and project. Collapse the designer on phones to return to the style grid.
- **Loudness normalisation** measures the stereo mix with K weighting and gated integration. Choose −14, −16 or −23 LUFS, check the estimated result and apply a fixed output trim. Boost is capped at 24 dB and estimated sample peaks at −1 dBFS. This does not guarantee encoded true peaks. Measure again after edits.
- **Media manager** caches previews and source preferences on this device across project reopenings. Cached previews are disposable and excluded from portable packs. Clear one or all project proxies to reclaim space. Export uses the originals.
- **Offline export** builds the transition index once per job, shares the frame plan between source seeking and drawing, and responds to encoder queue events. Performance depends on media, hardware and effects.

## 3.8 • Portrait edges, graphics and monitoring

- **Portrait cutout** previews the source frame with a transparent background or a black-and-white mask. Adjust edge expansion and softness, then apply or remove the effect. Check fine edges and movement before sharing. The model runs locally.
- **Motion packs** adds Data ring and Quote card in all four design families, bringing the total to 24 layouts. Use a headline such as 72% to set the ring fill. Edit the text, colours, timing and type scale or save a preset.
- **Caption studio** adds Bounce, Marker and Cascade. Marker underlines the active word. Bounce follows word timing and Cascade staggers word entrances. Export video to keep the animation. SRT carries plain text and timing.
- **Colour scopes** adds 75% vectorscope targets, a skin tone reference line and a selectable luma warning level. The waveform and statistics sample the displayed frame after effects. RGB peak counts pixels where any channel reaches 255.
- **Audio spectrum** shows the master mix on a logarithmic frequency scale with a scrolling spectrogram. Play or scrub to a passage, then play to inspect its strongest frequency. The displayed level is an FFT bin estimate.
- **Timeline** indexes snap points at the start of a drag or trim and looks up nearby edges by binary search. Linked clips share a single lookup of visible timeline elements.
- **Storage and recovery** shows the browser storage estimate, project media and proxy sizes, and missing file counts for recovery copies. Restore into a new project or clear project proxies after confirmation. Recovery copies share local originals. Use Pack for independent backups.

## 3.9 • Smart cuts, animation and mix controls

- **Smart cuts** uses local speech recognition and audio levels to suggest pauses, repeated words and common English fillers. Listen to each candidate and check only the ranges to remove. If recognition is unavailable, only pauses are suggested. Applying a cut moves later clips on that track. Check captions and other tracks for sync.
- **Motion tracker → Stabilize** supports horizontal, vertical or two-axis correction. Automatic crop estimates extra zoom from the largest correction, capped at 40%. Check the edges, especially on rotated footage or strong shakes.
- **Animated polygon** lets you draw a layer mask, save the first shape, scrub to another time and drag vertices. Save each shape before scrubbing. Corresponding vertices interpolate between saved times. Start over clears the draft. Apply commits the result.
- **Compressor and limiter** adds master threshold, ratio, knee, attack, release and make-up gain. The optional 20:1 limiter bounds sample peaks before loudness trim. Later gain changes or encoding can raise peaks. Check the final file.
- **Compound clip** supports up to eight levels. Open a compound and use Nest to group its direct layers. Parent returns one level, the path returns to the main timeline and Unpack moves members up a level. The nested layers share timeline time and audio tracks.
- **Graphics and export** checks WebGL 2, WebGPU API presence and H.264 and VP8 encoder configurations at 30 fps. Hardware preferred indicates support for the preference request. Default indicates support with no preference. Actual GPU use and sustained performance depend on the device.
- **Creator tools** adds a Recent filter for the last eight tools, category colours, a wider desktop grid and larger phone controls. Press Down from search to move into results, use Up or Down to navigate, and press Enter to open a tool.

## 4.0 • Connected edits and speech assembly

- **Workspace** groups common actions under Edit, Titles, Colour, Sound and Deliver. Tap the active group again to hide its shortcuts.
- **Edit → Connections** attaches titles, overlays and sound to a shot on the main footage track. Moving the shot in magnetic mode keeps their relative timing. Deleting it leaves those layers in place.
- **Edit → Auto edit** transcribes a selected audio or video clip on device. Adjust the pause threshold and retained edges, then select passages. Create a separate project with optional timed captions. Check recognition and cut points before publishing.
- **Titles → Design title** adds a supporting line, alignment, a background plate and Reveal and Slide animations.
- **Colour → Film looks** previews six grades on the current frame. Adjust strength before applying.
- **Offline export** checks encoder support before mixing sound. It tries hardware-preferred H.264, default H.264 and VP8 in order, and flags incomplete frame counts before packaging.
- **Recovery** keeps the previous saved edit alongside rotating snapshots. If the latest project fails structural checks at startup, the newest usable copy opens with a new ID. Back up media and projects with Pack before upgrading.

## 4.1 • Frame trimming and export recovery

- **Edit → Trim** removes frames from either end at the selected timeline frame rate. Tap the one-frame or ten-frame controls or enter an exact count. The meter shows the remaining duration. Ripple shifts later clips in the same track and sequence. Turn it off to leave gaps. Magnetic footage always closes gaps.
- **Media manager** can build missing proxies only for videos used on the timeline. Switch all available proxies on or off together. Batch changes refresh the viewer once. Export reads the original files.
- **Deliver → Queue** restores interrupted and failed jobs after reopening on the same device and browser profile. Retry starts from the beginning using the saved edit and local media. Retry lighter caps output at 540p, 30 fps and 3 Mbps. Save completed videos before closing. Queue recovery depends on available local storage.
- **Touch controls** have larger targets for the workspace, trimming, proxies and queue. Cancelling a clip drag restores its position and preserves redo history.
- **Preview performance** limits clip drag redraws to one per display frame. Android, memory saver and background renders use smaller media thumbnails.

## 4.2 • Motion graphs, portrait masks and mix comparisons

- **Keyframe editor → Motion graph** plots position, rotation, scale and opacity using playback easing. Select a property and drag a point to adjust its value and frame timing. Enter precise values with the numeric fields. Apply commits one undoable edit.
- **Portrait cutout** adds Clean speckles to reduce isolated errors in the offline segmentation mask. Keep background instead reverses the mask. Check fine details in View mask before applying.
- **Sound → Mixer** accepts track gain in decibels from −80 (silence) to +6.02. Store A and Store B capture master level, track levels, pan, mute and solo in the project. Recall either mix to compare. Effects remain shared.
- **Transitions → Optics** adds Light sweep, Lens pulse, Prism split and Clock wipe. The library now contains 24 transitions.
- **Workspace** lets you choose visible tool groups, the active group and whether shortcuts sit above or below the preview. Save these preferences with a named workspace on this device.

## 4.3 • Scene highlights and colour playback

- **Tools → Find scenes → Automatic highlights** ranks moments within the selected scene boundaries using offline face detection, movement and detail. If face detection is unavailable, ranking uses visual changes and detail. Set a shot count and duration, review the thumbnails and uncheck unwanted shots. Create highlights makes a separate project from the selected video, in source order. The existing audio-based Highlight reel is still available.
- **Colour → Grade → Wheels** adds Midtone pivot to shift the brightness where midtone corrections peak. Increase Tone isolation to narrow the influence of each wheel. Older grades retain their original settings.
- **Titles → Captions** adds Neon, Stamp, Signal and Drift presets. The first three follow word timing. Drift brings words into place in sequence.
- **Timeline → Tracks** renames tracks and moves the selected tracks by a signed frame count within the open sequence. Negative shifts cannot cross the start. Disable magnetic editing to move the main footage track. Undo restores the complete change.
- **Playback** uses WebGL 2 when available for unmasked wheel and curve grades without hue mixing. Deliver → Device check reports support. Masked grades, hue mixing and exports keep the CPU colour path. Actual hardware acceleration depends on the graphics driver.

## 4.4 • Precision editing and voice cleanup

- **Workspace** adds shortcut icons across Edit, Titles, Colour, Sound and Deliver, with clearer selected states and keyboard focus. Narrow panels keep compact labels.
- **Timeline → Snap settings** selects clip edges, playhead, markers, detected beats and motion keys within the current sequence. Adjust the snap distance from 2 to 24 pixels and optionally round free movement to the timeline frame rate. Hold Alt to bypass snapping.
- **Sound → Cleanup** compares up to eight seconds of original and processed audio. Adjust offline RNNoise strength, filter low rumble and reduce sound between phrases. Applying creates a mono WAV clip and mutes the source clip. Undo reverses the edit. Processing decodes the full source locally, so long recordings need more memory.
- **Titles → Motion packs → Template editor** adds typeface, letter spacing, uppercase and shadow controls. Save typography with a reusable template or include the styled clip in a portable project.
- **Workspace → Preview quality → Adaptive** adjusts playback between 540p, 360p and 270p based on frame times. At reduced resolution the player releases idle decoders. Pausing restores 540p. Export resolution stays independent.

## 4.5 • Smart collections and speed ramps

- **Media → Smart collection** filters by timeline usage, orientation or proxy availability. Combine a filter with a filename search and media type. Use the folder button to save the rule in this project. Removing a collection keeps the source files.
- **Edit → Speed → Ramp builder** sets the edge speed, centre speed, centre position and hold duration. Load the result into the curve editor to adjust individual points. The ramp preserves both source boundaries. For video, enter the original frame rate to use optical flow in offline MP4 export. Preview uses standard playback.
- **Tools → Smart reframe** adds Group to centre the detected faces together. Subject X and Y offset the framing within the available crop. A narrow crop can still exclude people. Review the preview before replacing transform keys and changing project ratio.
- **Colour → Lighting** offers Golden hour, Moonlight, Studio key, Neon edge and Vignette. Adjust position, radius, intensity and colour. Lighting respects the grade mask and mix and uses the CPU colour path.
- **Export** adds Instagram Stories, TikTok action, LinkedIn feed, YouTube 4K, Vertical preview and Square preview. Review the aspect ratio before exporting. Presets are suggested settings and device encoder limits still apply.

## 4.6 • Bézier masks and audio transitions

- **Animated polygon** now draws curved edges. Select a point, choose Curve point and drag a gold handle. Switch from Linked handles to Free handles for asymmetric bends. Save a shape before scrubbing to the next key. Straight masks from earlier projects still work.
- **Motion tracker → Guidance** adds on-device Face and Person modes. Tap a feature before tracking. The tracker keeps its offset from the detected face or the centre of the person mask. Review amber samples for drift, especially with multiple people or occlusion. Feature only remains the default for general objects.
- **Sound → Mixer → Audio transitions** adds independent fades and crossfades with equal power, linear and smooth curves. Check the proposed start time before applying. Crossfade moves an unlinked audio clip into the overlap. Video timing stays fixed. Clear source fades removes that clip’s audio envelope. Undo reverses the entire edit.
- **Keyboard shortcuts** accepts Shift with a letter or digit. Defaults include Shift+B for masks, Shift+A for audio transitions, Shift+T for frame trim, Shift+P for motion packs, Shift+M for markers and Shift+E for export.
- **Long timelines** release distant thumbnail and waveform elements as you scroll and rebuild them on return. This limits the number of strips kept on screen for projects with 80 or more clips.

## 4.7 • Playback and rendering performance

- **Playback and offline export** build a timeline index once per session. Each frame looks up the clips it needs, including both sides of a transition. Overlapping layers keep their original track and stacking order.
- **Memory use** on long edits is more predictable. Preview and offline rendering release idle players above eight, or four on Android and in reduced-memory modes. Active layers stay loaded even when they exceed the limit. Offline rendering also discards unused optical-flow and upscaled frames. Real-time recording still preloads its media.
- **Playback stability** improvements prevent duplicate play requests and slow retries after a playback failure. Hiding the editor pauses preview to keep the playhead from jumping ahead. Press Play when you return. Export jobs are exempt from this pause.

## 4.8 • Creative effects and kinetic titles

- **Edit → Transitions → Lens** adds Rack focus, Gate slide, Split zoom and Solar flare. Try the animated thumbnails, adjust duration and easing, then apply to a cut between adjacent visual clips. The library now has 28 transitions.
- **Colour → Effects** adds Soft bloom, Zoom echo, Analogue and Light leak. Set strength and cycle time, with accent colour for Analogue and Light leak. One effect can be applied per scene, video or image. Reopen the tool to replace or remove it.
- **Titles → Kinetic type** creates a single-line title with a staggered word animation. Choose Word lift, Bounce, Fan out or Spotlight. Select a kinetic title to edit it. Short phrases work best.
- **Presets** save the style, strength, timing and accent on this device. Type and effect presets are separate. Loading a preset preserves your words. Pack includes applied styles, so the project travels without the preset library.
- **Live preview** lets you pause, scrub and compare with Original before applying. Titles use sample artwork. Effects animate on a scene or a still source frame before grading. Privacy-protected clips use sample artwork. Review playback on the timeline for the full composite.

## 4.9 • Speech editing, captions and subject tracking

- **Edit → Auto edit** can suggest complete passages from the offline transcript. Enter keywords and an optional time limit in seconds. Suggestions favour more matching words and higher recognition confidence. Listen to individual passages and adjust the selection. Manual changes can exceed the limit. Create speech edit makes a separate project in source order.
- **Automatic captions** use speech pauses, available punctuation, character count and elapsed time to group recognised words. Highlight timing follows the speech model. Review names and timing before delivery.
- **Titles → Captions** adds Focus, Flip and Trail. Focus dims surrounding words, Flip reveals each word as it starts and Trail fades earlier words. Imported captions without word timings use estimated timing.
- **Motion tracker** adds Forward and back to flag feature matches that fail a reverse check. Gentle and Strong smoothing reduce jitter when you apply the path. Manual keys and endpoints stay fixed. The extra check costs processing time.
- **Portrait cutout → Match edges** uses nearby colours to refine uncertain mask pixels. Check the mask before applying, especially when clothing and the background have similar colours. The slider defaults to zero for existing projects.

## 5.0 • Rendering and performance controls

- **Deliver → Performance** brings colour processing, encoder preferences and memory controls into one panel. Enable playback stats for the preview draw rate, dimensions and retained player count. The overlay stays out of exports.
- **Balanced** uses WebGL for eligible playback and a new C++ colour kernel compiled to WebAssembly for eligible exports. The kernel handles curves, exposure, white balance and tonal wheels in 256 KiB blocks. Masks, lighting, hue mixing and vibrance retain the reference CPU path when needed.
- **WebGL export** opts into shader grading on compatible devices. Small rounding differences are possible. Reference CPU keeps wheel and curve processing on the original path.
- **MP4 encoding** offers Hardware first, Device default and Software first. Test encoder runs three local sample frames. Frame-by-frame 4K export tests a frame before rendering and tries the next candidate on failure. The browser controls actual hardware use.
- **Compact memory** keeps up to two players when possible and limits the encoder queue to one frame. Active sources stay loaded. Automatic mode adjusts queue depth to output size. Release idle players frees unused decoders without closing the project.

## 5.1 • Layer compositing and chroma cleanup

- Select a visual clip and open **Layer effects** to preview the composite, compare it with the original and apply changes in one undo step. Choose from 17 blend modes including Soft Light, Color Dodge and Luminosity.
- Feather, expand, shrink or invert circle, letterbox and polygon masks. Add a coloured shadow with adjustable strength, blur and position. Distances scale from a 540-pixel short edge.
- Use **Adjustment layer** to limit a grade to a masked area, then blend it with the picture below. Disable the layer graph before using adjustments.
- In **Layer compositor**, use the second input’s transparency or brightness to reveal the first. Alpha and luma mattes support inversion and partial strength. Luma processing reads pixels on the CPU and can slow high-resolution playback.
- In **Chroma key**, sample a single pixel or average a 3 × 3 or 7 × 7 area. Switch to Matte to clip blacks and whites and smooth edges before checking the cutout. Keying requires WebGL 2.

## 5.2 • Touch editing and timeline shortcuts

- Open **Workspace → Timeline shortcuts** to put up to four tools first. Choose Touch, Assembly or Review, or pick individual actions. Selecting a tool already in another slot swaps them. Scroll for the remaining tools.
- **Auto** puts Undo, Split, Trim left and Trim right first at widths up to 780 pixels. **Standard** keeps the original order at any width. Your choice stays on the device and is included when you save a named workspace.
- Tap a frame arrow to step once or hold it to keep stepping one frame at a time. The selected review frame rate sets the frame duration. Release to stop. On taller touch screens the frame arrows and pinned tools have larger targets.
- **Shift + Left/Right** or Shift-click a frame arrow to move ten frames. **Ctrl + mouse wheel** over the timeline zooms around the pointer. Drag with the middle mouse button to pan across time and tracks.

## 5.3 • Equalisation, audio restoration and voice-over

- Select a video or audio clip and open **Equaliser and noise gate**. Adjust ten bands from 50 Hz to 14 kHz by up to 12 dB each. The graph shows the combined filter response. Existing five-band settings retain their original frequencies.
- Use **Low cut** at 60, 80, 100 or 120 Hz to reduce rumble. **Hum removal** targets 50 or 60 Hz and the next two harmonics. These narrow filters work best on steady mains hum.
- Use **Preview EQ** and toggle **Original** to compare up to six seconds of source audio from the playhead or clip start. This comparison plays at source speed before the noise gate, clip volume and timeline mix. Applying changes updates playback and export.
- Open **Record voice-over** to check the microphone level. Choose an optional three or five second count-in and whether to play the timeline. Use headphones to avoid feedback. The microphone turns off when you finish recording. Listen back, retake or add the recording at the original playhead position.
- Save a project backup before upgrading. Projects saved with ten-band EQ require 5.3 or later.

## 5.4 • Animated titles and motion presets

- Open **Titles → Design title** and choose Cascade, Spring, Fan or Curtain. Animate words or letters forward, in reverse or from the centre. Adjust the stagger, pause the preview and drag the time slider to inspect the entrance and exit.
- **My title styles** saves animation, typography, alignment, colours and plate settings on this device. Loading a style keeps the headline and supporting line you typed. Letter animation groups combining marks and emoji when the browser supports grapheme segmentation. Right-to-left headlines animate together to preserve shaping.
- In the Studio inspector, **Animation presets** offers Push in, Float up, Swing and Pulse. Save your own motion from a clip with 2–2,000 keys within its duration. Applying a preset replaces transform keys in one undoable edit and scales their timing to the target clip.
- **Keyframe editor** adds Anticipate, Overshoot and Back in and out. Drag either handle between −50% and 150% for the whole clip or a single interval. Opacity stays within 0–100% and scale stays positive.
- Preset libraries stay on the device. Applied settings travel with the project. Use 5.4 or later for projects with the new title effects or extended interval curves.

## 5.5 • Signal monitoring, colour matching and LUTs

- Open **Colour studio → Signal** on a paused video. The monitor identifies PQ or HLG when the decoder reports it. For supported YUV frames it samples luma, plots a histogram and reports the peak and share at or above 90% of the decoded signal range. Disable proxies to check the original source.
- **Preview and export remain 8-bit SDR.** The browser may tone-map a source before inspection. Signal percentages describe decoded samples and cannot establish display brightness in nits or certify HDR delivery.
- Adjust the five master curve points while viewing red highlight and blue shadow warnings. Set the thresholds independently. The stripes appear only in the Colour studio preview.
- **Match** adds Tonal RGB and Luma alongside Balanced RGB. Tonal RGB compares five percentiles per channel. Luma uses brightness percentiles to shape a shared master curve. Sample the centre 60% of both frames to exclude distracting edges. Restore returns to the previous draft.
- **LUT browser** adds Amber dusk, Coastal teal and Silver print, search, project favourites and removal of unused imports. Set strength before clicking a thumbnail to apply it. Export .cube writes the selected strength into the RGB grid for reuse. WebGL 2 is required to render LUTs. The editor stores 8-bit grid values.

## 5.5.0-preview.2 • Reliability, usability, themes and accessibility

- **Modal cleanup & stability**: Centralized `#modal` close handling with focus restoration and deferred `Creator tools` launches so Equaliser preview, Layer compositor, Signal monitor, Voice cleanup, Voice-over and Sound collection clean up reliably on close. Guarded `localStorage` and IndexedDB boot failures so corrupted state no longer blocks startup, and allowed Deflate-compressed entries when unpacking `.omotion` archives.
- **Data safety & undo**: Added two-click **Delete** on Projects dashboard cards (removing associated recovery backups) and **Clean unused media** in **Storage and recovery**. Debounced slider saves, fixed undo/redo checkpoints on audio sliders and colour wheels, made project cover pinning toggleable, and preserved clip selection when undoing trims and splits.
- **Cross-platform shortcuts & export**: Added `Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`, `Cmd/Ctrl+Y`, `Backspace` delete, `?` shortcuts reference, `Escape` deselect, arrow/`\` rebinding, and strict modifier guards. Removed the `MediaRecorder` gate when WebCodecs `VideoEncoder` is available, terminated the FFmpeg worker on export cancel, and hardened WebGL/WASM grading fallbacks.
- **Editing & Creator tools**: Non-overlapping `Duplicate`, final-frame playback hold (no black end frame), RTL auto-detection, Caption Studio clearing conflicting `titleDesign`/`motionStyle` flags, `insideSequence` scoping across caption/adjustment/motion-pack tools, fixed `frameTrim` word timing and keyframe pruning, widened Inspector Bézier curves to `−50%..150%`, and registered 14 missing v4.x/v5.x tools in **Creator tools** (`Ctrl+K`). Added filenames on Project Media cards and a **Track mixer** shortcut in the Audio tab.
- **Themes, mobile & accessibility**: Fixed Light theme contrast (`#toast`, `#play`, primary/active buttons, Inspector borders, high-contrast focus outlines, and landscape timecode pills). Wrapped Colour studio tabs cleanly on `390px` phones, widened the mobile mode selector, added close buttons inside mobile drawers, fixed Inspector keyframe/Ease spacing and dialog scroll capping, raised touch targets, paused idle canvas `requestAnimationFrame` loops under reduced motion, and added `<h1>`, tablist/ARIA labels, and keyboard controls for colour wheels, scopes, and keyframe graphs.

