# Omega Motion 5.5.0-preview.2 • developer preview

A free offline editor for short projects. Original application code and artwork are GPL-3.0-or-later. See LICENSE and THIRD_PARTY.md.
[Version history](CHANGELOG.md) · [Light theme](docs/Light.png)

[Download the developer preview](https://github.com/pastemedia/Omega-Motion/releases/tag/v5.5.0-preview.2) · [Phone layout](docs/Touch52.png) · [Third-party sources and notices](THIRD_PARTY.md)

![Omega Motion multitrack workspace](docs/Workspace44.png)

## 5.5.0-preview.2 • Reliability, usability, themes and accessibility

- **Modal cleanup & stability**: Centralized `#modal` close handling with focus restoration and deferred `Creator tools` launches so Equaliser preview, Layer compositor, Signal monitor, Voice cleanup, Voice-over and Sound collection clean up reliably on close. Guarded `localStorage` and IndexedDB boot failures so corrupted state no longer blocks startup, and allowed Deflate-compressed entries when unpacking `.omotion` archives.
- **Data safety & undo**: Added two-click **Delete** on Projects dashboard cards (removing associated recovery backups) and **Clean unused media** in **Storage and recovery**. Debounced slider saves, fixed undo/redo checkpoints on audio sliders and colour wheels, made project cover pinning toggleable, and preserved clip selection when undoing trims and splits.
- **Cross-platform shortcuts & export**: Added `Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`, `Cmd/Ctrl+Y`, `Backspace` delete, `?` shortcuts reference, `Escape` deselect, arrow/`\` rebinding, and strict modifier guards. Removed the `MediaRecorder` gate when WebCodecs `VideoEncoder` is available, terminated the FFmpeg worker on export cancel, and hardened WebGL/WASM grading fallbacks.
- **Editing & Creator tools**: Non-overlapping `Duplicate`, final-frame playback hold (no black end frame), RTL auto-detection, Caption Studio clearing conflicting `titleDesign`/`motionStyle` flags, `insideSequence` scoping across caption/adjustment/motion-pack tools, fixed `frameTrim` word timing and keyframe pruning, widened Inspector Bézier curves to `−50%..150%`, and registered 14 missing v4.x/v5.x tools in **Creator tools** (`Ctrl+K`). Added filenames on Project Media cards and a **Track mixer** shortcut in the Audio tab.
- **Themes, mobile & accessibility**: Fixed Light theme contrast (`#toast`, `#play`, primary/active buttons, Inspector borders, high-contrast focus outlines, and landscape timecode pills). Wrapped Colour studio tabs cleanly on `390px` phones, widened the mobile mode selector, added close buttons inside mobile drawers, fixed Inspector keyframe/Ease spacing and dialog scroll capping, raised touch targets, paused idle canvas `requestAnimationFrame` loops under reduced motion, and added `<h1>`, tablist/ARIA labels, and keyboard controls for colour wheels, scopes, and keyframe graphs.

## 5.5 • Signal monitoring, colour matching and LUTs

- Open **Colour studio → Signal** on a paused video. The monitor identifies PQ or HLG when the decoder reports it. For supported YUV frames it samples luma, plots a histogram and reports the peak and share at or above 90% of the decoded signal range. Disable proxies to check the original source.
- **Preview and export remain 8-bit SDR.** The browser may tone-map a source before inspection. Signal percentages describe decoded samples and cannot establish display brightness in nits or certify HDR delivery.
- Adjust the five master curve points while viewing red highlight and blue shadow warnings. Set the thresholds independently. The stripes appear only in the Colour studio preview.
- **Match** adds Tonal RGB and Luma alongside Balanced RGB. Tonal RGB compares five percentiles per channel. Luma uses brightness percentiles to shape a shared master curve. Sample the centre 60% of both frames to exclude distracting edges. Restore returns to the previous draft.
- **LUT browser** adds Amber dusk, Coastal teal and Silver print, search, project favourites and removal of unused imports. Set strength before clicking a thumbnail to apply it. Export .cube writes the selected strength into the RGB grid for reuse. WebGL 2 is required to render LUTs. The editor stores 8-bit grid values.

[HDR check](docs/HDR55.png) · [Exposure warnings](docs/Signal55.png) · [LUT browser](docs/LUT55.png) · [Phone layout](docs/LUTPhone55.png)

## 5.4 • Animated titles and motion presets

- Open **Titles → Design title** and choose Cascade, Spring, Fan or Curtain. Animate words or letters forward, in reverse or from the centre. Adjust the stagger, pause the preview and drag the time slider to inspect the entrance and exit.
- **My title styles** saves animation, typography, alignment, colours and plate settings on this device. Loading a style keeps the headline and supporting line you typed. Letter animation groups combining marks and emoji when the browser supports grapheme segmentation. Right-to-left headlines animate together to preserve shaping.
- In the Studio inspector, **Animation presets** offers Push in, Float up, Swing and Pulse. Save your own motion from a clip with 2–2,000 keys within its duration. Applying a preset replaces transform keys in one undoable edit and scales their timing to the target clip.
- **Keyframe editor** adds Anticipate, Overshoot and Back in and out. Drag either handle between −50% and 150% for the whole clip or a single interval. Opacity stays within 0–100% and scale stays positive.
- Preset libraries stay on the device. Applied settings travel with the project. Use 5.4 or later for projects with the new title effects or extended interval curves.

[Watch the 10-second demo](docs/Ridge54.mp4) · [Editable sample project](docs/Ridge54.omotion) · [Title designer](docs/Type54.png) · [Phone layout](docs/TypePhone54.png) · [Presets](docs/Presets54.png) · [Easing](docs/Curve54.png)

## 5.3 • Equalisation, audio restoration and voice-over

- Select a video or audio clip and open **Equaliser and noise gate**. Adjust ten bands from 50 Hz to 14 kHz by up to 12 dB each. The graph shows the combined filter response. Existing five-band settings retain their original frequencies.
- Use **Low cut** at 60, 80, 100 or 120 Hz to reduce rumble. **Hum removal** targets 50 or 60 Hz and the next two harmonics. These narrow filters work best on steady mains hum.
- Use **Preview EQ** and toggle **Original** to compare up to six seconds of source audio from the playhead or clip start. This comparison plays at source speed before the noise gate, clip volume and timeline mix. Applying changes updates playback and export.
- Open **Record voice-over** to check the microphone level. Choose an optional three or five second count-in and whether to play the timeline. Use headphones to avoid feedback. The microphone turns off when you finish recording. Listen back, retake or add the recording at the original playhead position.
- Save a project backup before upgrading. Projects saved with ten-band EQ require 5.3 or later.

[Equaliser](docs/Equaliser53.png) · [Microphone check](docs/Voice53.png) · [Take review](docs/Review53.png)

## 5.2 • Touch editing and timeline shortcuts

- Open **Workspace → Timeline shortcuts** to put up to four tools first. Choose Touch, Assembly or Review, or pick individual actions. Selecting a tool already in another slot swaps them. Scroll for the remaining tools.
- **Auto** puts Undo, Split, Trim left and Trim right first at widths up to 780 pixels. **Standard** keeps the original order at any width. Your choice stays on the device and is included when you save a named workspace.
- Tap a frame arrow to step once or hold it to keep stepping one frame at a time. The selected review frame rate sets the frame duration. Release to stop. On taller touch screens the frame arrows and pinned tools have larger targets.
- **Shift + Left/Right** or Shift-click a frame arrow to move ten frames. **Ctrl + mouse wheel** over the timeline zooms around the pointer. Drag with the middle mouse button to pan across time and tracks.

[Timeline shortcuts](docs/Shortcuts52.png) · [Touch layout](docs/Touch52.png)

## 5.1 • Layer compositing and chroma cleanup

- Select a visual clip and open **Layer effects** to preview the composite, compare it with the original and apply changes in one undo step. Choose from 17 blend modes including Soft Light, Color Dodge and Luminosity.
- Feather, expand, shrink or invert circle, letterbox and polygon masks. Add a coloured shadow with adjustable strength, blur and position. Distances scale from a 540-pixel short edge.
- Use **Adjustment layer** to limit a grade to a masked area, then blend it with the picture below. Disable the layer graph before using adjustments.
- In **Layer compositor**, use the second input’s transparency or brightness to reveal the first. Alpha and luma mattes support inversion and partial strength. Luma processing reads pixels on the CPU and can slow high-resolution playback.
- In **Chroma key**, sample a single pixel or average a 3 × 3 or 7 × 7 area. Switch to Matte to clip blacks and whites and smooth edges before checking the cutout. Keying requires WebGL 2.

[Layer effects](docs/Layers51.png) · [Phone layout](docs/LayersPhone51.png) · [Layer graph](docs/Compositor51.png) · [Chroma key](docs/Key51.png)

## 5.0 • Rendering and performance controls

- **Deliver → Performance** brings colour processing, encoder preferences and memory controls into one panel. Enable playback stats for the preview draw rate, dimensions and retained player count. The overlay stays out of exports.
- **Balanced** uses WebGL for eligible playback and a new C++ colour kernel compiled to WebAssembly for eligible exports. The kernel handles curves, exposure, white balance and tonal wheels in 256 KiB blocks. Masks, lighting, hue mixing and vibrance retain the reference CPU path when needed.
- **WebGL export** opts into shader grading on compatible devices. Small rounding differences are possible. Reference CPU keeps wheel and curve processing on the original path.
- **MP4 encoding** offers Hardware first, Device default and Software first. Test encoder runs three local sample frames. Frame-by-frame 4K export tests a frame before rendering and tries the next candidate on failure. The browser controls actual hardware use.
- **Compact memory** keeps up to two players when possible and limits the encoder queue to one frame. Active sources stay loaded. Automatic mode adjusts queue depth to output size. Release idle players frees unused decoders without closing the project.

[Performance panel](docs/Performance50.png) · [Phone layout](docs/PerformancePhone50.png) · [4K benchmark and limitations](docs/VALIDATION.md#50-preview)

## 4.9 • Speech editing, captions and subject tracking

- **Edit → Auto edit** can suggest complete passages from the offline transcript. Enter keywords and an optional time limit in seconds. Suggestions favour more matching words and higher recognition confidence. Listen to individual passages and adjust the selection. Manual changes can exceed the limit. Create speech edit makes a separate project in source order.
- **Automatic captions** use speech pauses, available punctuation, character count and elapsed time to group recognised words. Highlight timing follows the speech model. Review names and timing before delivery.
- **Titles → Captions** adds Focus, Flip and Trail. Focus dims surrounding words, Flip reveals each word as it starts and Trail fades earlier words. Imported captions without word timings use estimated timing.
- **Motion tracker** adds Forward and back to flag feature matches that fail a reverse check. Gentle and Strong smoothing reduce jitter when you apply the path. Manual keys and endpoints stay fixed. The extra check costs processing time.
- **Portrait cutout → Match edges** uses nearby colours to refine uncertain mask pixels. Check the mask before applying, especially when clothing and the background have similar colours. The slider defaults to zero for existing projects.

[Watch the caption preview](docs/Captions49.mp4) · [Speech selection](docs/Passages49.png) · [Caption studio](docs/Subtitles49.png) · [Tracking](docs/Tracking49.png)

## 4.8 • Creative effects and kinetic titles

- **Edit → Transitions → Lens** adds Rack focus, Gate slide, Split zoom and Solar flare. Try the animated thumbnails, adjust duration and easing, then apply to a cut between adjacent visual clips. The library now has 28 transitions.
- **Colour → Effects** adds Soft bloom, Zoom echo, Analogue and Light leak. Set strength and cycle time, with accent colour for Analogue and Light leak. One effect can be applied per scene, video or image. Reopen the tool to replace or remove it.
- **Titles → Kinetic type** creates a single-line title with a staggered word animation. Choose Word lift, Bounce, Fan out or Spotlight. Select a kinetic title to edit it. Short phrases work best.
- **Presets** save the style, strength, timing and accent on this device. Type and effect presets are separate. Loading a preset preserves your words. Pack includes applied styles, so the project travels without the preset library.
- **Live preview** lets you pause, scrub and compare with Original before applying. Titles use sample artwork. Effects animate on a scene or a still source frame before grading. Privacy-protected clips use sample artwork. Review playback on the timeline for the full composite.

[Watch the 16-second preview](docs/Creative48.mp4) · [Effects](docs/Effects48.png) · [Kinetic type](docs/Type48.png) · [Phone layout](docs/TypePhone48.png)

## 4.7 • Playback and rendering performance

- **Playback and offline export** build a timeline index once per session. Each frame looks up the clips it needs, including both sides of a transition. Overlapping layers keep their original track and stacking order.
- **Memory use** on long edits is more predictable. Preview and offline rendering release idle players above eight, or four on Android and in reduced-memory modes. Active layers stay loaded even when they exceed the limit. Offline rendering also discards unused optical-flow and upscaled frames. Real-time recording still preloads its media.
- **Playback stability** improvements prevent duplicate play requests and slow retries after a playback failure. Hiding the editor pauses preview to keep the playhead from jumping ahead. Press Play when you return. Export jobs are exempt from this pause.

[Performance measurements and limitations](docs/VALIDATION.md#47-preview)

## 4.6 • Bézier masks and audio transitions

- **Animated polygon** now draws curved edges. Select a point, choose Curve point and drag a gold handle. Switch from Linked handles to Free handles for asymmetric bends. Save a shape before scrubbing to the next key. Straight masks from earlier projects still work.
- **Motion tracker → Guidance** adds on-device Face and Person modes. Tap a feature before tracking. The tracker keeps its offset from the detected face or the centre of the person mask. Review amber samples for drift, especially with multiple people or occlusion. Feature only remains the default for general objects.
- **Sound → Mixer → Audio transitions** adds independent fades and crossfades with equal power, linear and smooth curves. Check the proposed start time before applying. Crossfade moves an unlinked audio clip into the overlap. Video timing stays fixed. Clear source fades removes that clip’s audio envelope. Undo reverses the entire edit.
- **Keyboard shortcuts** accepts Shift with a letter or digit. Defaults include Shift+B for masks, Shift+A for audio transitions, Shift+T for frame trim, Shift+P for motion packs, Shift+M for markers and Shift+E for export.
- **Long timelines** release distant thumbnail and waveform elements as you scroll and rebuild them on return. This limits the number of strips kept on screen for projects with 80 or more clips.

[Bézier mask editor](docs/Mask46.png) · [Audio transition editor](docs/Audio46.png)

## 4.5 • Smart collections and speed ramps

- **Media → Smart collection** filters by timeline usage, orientation or proxy availability. Combine a filter with a filename search and media type. Use the folder button to save the rule in this project. Removing a collection keeps the source files.
- **Edit → Speed → Ramp builder** sets the edge speed, centre speed, centre position and hold duration. Load the result into the curve editor to adjust individual points. The ramp preserves both source boundaries. For video, enter the original frame rate to use optical flow in offline MP4 export. Preview uses standard playback.
- **Tools → Smart reframe** adds Group to centre the detected faces together. Subject X and Y offset the framing within the available crop. A narrow crop can still exclude people. Review the preview before replacing transform keys and changing project ratio.
- **Colour → Lighting** offers Golden hour, Moonlight, Studio key, Neon edge and Vignette. Adjust position, radius, intensity and colour. Lighting respects the grade mask and mix and uses the CPU colour path.
- **Export** adds Instagram Stories, TikTok action, LinkedIn feed, YouTube 4K, Vertical preview and Square preview. Review the aspect ratio before exporting. Presets are suggested settings and device encoder limits still apply.

[Media browser](docs/Bin45.png) · [Speed ramp](docs/Ramp45.png) · [Reframe](docs/Group45.png) · [Lighting](docs/Lighting45.png)

## 4.4 • Precision editing and voice cleanup

- **Workspace** adds shortcut icons across Edit, Titles, Colour, Sound and Deliver, with clearer selected states and keyboard focus. Narrow panels keep compact labels.
- **Timeline → Snap settings** selects clip edges, playhead, markers, detected beats and motion keys within the current sequence. Adjust the snap distance from 2 to 24 pixels and optionally round free movement to the timeline frame rate. Hold Alt to bypass snapping.
- **Sound → Cleanup** compares up to eight seconds of original and processed audio. Adjust offline RNNoise strength, filter low rumble and reduce sound between phrases. Applying creates a mono WAV clip and mutes the source clip. Undo reverses the edit. Processing decodes the full source locally, so long recordings need more memory.
- **Titles → Motion packs → Template editor** adds typeface, letter spacing, uppercase and shadow controls. Save typography with a reusable template or include the styled clip in a portable project.
- **Workspace → Preview quality → Adaptive** adjusts playback between 540p, 360p and 270p based on frame times. At reduced resolution the player releases idle decoders. Pausing restores 540p. Export resolution stays independent.

[Snap settings](docs/Snap44.png) · [Voice cleanup](docs/Cleanup44.png) · [Template typography](docs/Type44.png)

## 4.3 • Scene highlights and colour playback

- **Tools → Find scenes → Automatic highlights** ranks moments within the selected scene boundaries using offline face detection, movement and detail. If face detection is unavailable, ranking uses visual changes and detail. Set a shot count and duration, review the thumbnails and uncheck unwanted shots. Create highlights makes a separate project from the selected video, in source order. The existing audio-based Highlight reel is still available.
- **Colour → Grade → Wheels** adds Midtone pivot to shift the brightness where midtone corrections peak. Increase Tone isolation to narrow the influence of each wheel. Older grades retain their original settings.
- **Titles → Captions** adds Neon, Stamp, Signal and Drift presets. The first three follow word timing. Drift brings words into place in sequence.
- **Timeline → Tracks** renames tracks and moves the selected tracks by a signed frame count within the open sequence. Negative shifts cannot cross the start. Disable magnetic editing to move the main footage track. Undo restores the complete change.
- **Playback** uses WebGL 2 when available for unmasked wheel and curve grades without hue mixing. Deliver → Device check reports support. Masked grades, hue mixing and exports keep the CPU colour path. Actual hardware acceleration depends on the graphics driver.

[Scene review](docs/Highlights43.png) · [Phone](docs/HighlightsPhone43.png) · [Wheels](docs/Grade43.png) · [Caption presets](docs/Kinetic43.png) · [Tracks](docs/Tracks43.png)

## 4.2 • Motion graphs, portrait masks and mix comparisons

- **Keyframe editor → Motion graph** plots position, rotation, scale and opacity using playback easing. Select a property and drag a point to adjust its value and frame timing. Enter precise values with the numeric fields. Apply commits one undoable edit.
- **Portrait cutout** adds Clean speckles to reduce isolated errors in the offline segmentation mask. Keep background instead reverses the mask. Check fine details in View mask before applying.
- **Sound → Mixer** accepts track gain in decibels from −80 (silence) to +6.02. Store A and Store B capture master level, track levels, pan, mute and solo in the project. Recall either mix to compare. Effects remain shared.
- **Transitions → Optics** adds Light sweep, Lens pulse, Prism split and Clock wipe. The library now contains 24 transitions.
- **Workspace** lets you choose visible tool groups, the active group and whether shortcuts sit above or below the preview. Save these preferences with a named workspace on this device.

[Motion graph](docs/Motion42.png) · [Phone](docs/GraphPhone42.png) · [Portrait mask](docs/Matte42.png) · [Mixer](docs/Mixer42.png) · [Optics](docs/Optics42.png) · [Workspace](docs/Layout42.png)

## 4.1 • Frame trimming and export recovery

- **Edit → Trim** removes frames from either end at the selected timeline frame rate. Tap the one-frame or ten-frame controls or enter an exact count. The meter shows the remaining duration. Ripple shifts later clips in the same track and sequence. Turn it off to leave gaps. Magnetic footage always closes gaps.
- **Media manager** can build missing proxies only for videos used on the timeline. Switch all available proxies on or off together. Batch changes refresh the viewer once. Export reads the original files.
- **Deliver → Queue** restores interrupted and failed jobs after reopening on the same device and browser profile. Retry starts from the beginning using the saved edit and local media. Retry lighter caps output at 540p, 30 fps and 3 Mbps. Save completed videos before closing. Queue recovery depends on available local storage.
- **Touch controls** have larger targets for the workspace, trimming, proxies and queue. Cancelling a clip drag restores its position and preserves redo history.
- **Preview performance** limits clip drag redraws to one per display frame. Android, memory saver and background renders use smaller media thumbnails.

[Frame trim](docs/Trim41.png) · [Proxy manager](docs/Proxies41.png) · [Recovered queue](docs/Queue41.png)

## 4.0 • Connected edits and speech assembly

- **Workspace** groups common actions under Edit, Titles, Colour, Sound and Deliver. Tap the active group again to hide its shortcuts.
- **Edit → Connections** attaches titles, overlays and sound to a shot on the main footage track. Moving the shot in magnetic mode keeps their relative timing. Deleting it leaves those layers in place.
- **Edit → Auto edit** transcribes a selected audio or video clip on device. Adjust the pause threshold and retained edges, then select passages. Create a separate project with optional timed captions. Check recognition and cut points before publishing.
- **Titles → Design title** adds a supporting line, alignment, a background plate and Reveal and Slide animations.
- **Colour → Film looks** previews six grades on the current frame. Adjust strength before applying.
- **Offline export** checks encoder support before mixing sound. It tries hardware-preferred H.264, default H.264 and VP8 in order, and flags incomplete frame counts before packaging.
- **Recovery** keeps the previous saved edit alongside rotating snapshots. If the latest project fails structural checks at startup, the newest usable copy opens with a new ID. Back up media and projects with Pack before upgrading.

[Speech edit](docs/Speech40.png) · [Title designer](docs/Title40.png) · [Film looks](docs/Film40.png)

## 3.9 • Smart cuts, animation and mix controls

- **Smart cuts** uses local speech recognition and audio levels to suggest pauses, repeated words and common English fillers. Listen to each candidate and check only the ranges to remove. If recognition is unavailable, only pauses are suggested. Applying a cut moves later clips on that track. Check captions and other tracks for sync.
- **Motion tracker → Stabilize** supports horizontal, vertical or two-axis correction. Automatic crop estimates extra zoom from the largest correction, capped at 40%. Check the edges, especially on rotated footage or strong shakes.
- **Animated polygon** lets you draw a layer mask, save the first shape, scrub to another time and drag vertices. Save each shape before scrubbing. Corresponding vertices interpolate between saved times. Start over clears the draft. Apply commits the result.
- **Compressor and limiter** adds master threshold, ratio, knee, attack, release and make-up gain. The optional 20:1 limiter bounds sample peaks before loudness trim. Later gain changes or encoding can raise peaks. Check the final file.
- **Compound clip** supports up to eight levels. Open a compound and use Nest to group its direct layers. Parent returns one level, the path returns to the main timeline and Unpack moves members up a level. The nested layers share timeline time and audio tracks.
- **Graphics and export** checks WebGL 2, WebGPU API presence and H.264 and VP8 encoder configurations at 30 fps. Hardware preferred indicates support for the preference request. Default indicates support with no preference. Actual GPU use and sustained performance depend on the device.
- **Creator tools** adds a Recent filter for the last eight tools, category colours, a wider desktop grid and larger phone controls. Press Down from search to move into results, use Up or Down to navigate, and press Enter to open a tool.

[Smart cuts](docs/SmartCuts.png) · [Animated polygon](docs/AnimatedMask.png) · [Mix controls](docs/DynamicsPhone.png) · [Diagnostics](docs/Graphics39.png) · [Creator tools](docs/Tools.png)

## 3.8 • Portrait edges, graphics and monitoring

- **Portrait cutout** previews the source frame with a transparent background or a black-and-white mask. Adjust edge expansion and softness, then apply or remove the effect. Check fine edges and movement before sharing. The model runs locally.
- **Motion packs** adds Data ring and Quote card in all four design families, bringing the total to 24 layouts. Use a headline such as 72% to set the ring fill. Edit the text, colours, timing and type scale or save a preset.
- **Caption studio** adds Bounce, Marker and Cascade. Marker underlines the active word. Bounce follows word timing and Cascade staggers word entrances. Export video to keep the animation. SRT carries plain text and timing.
- **Colour scopes** adds 75% vectorscope targets, a skin tone reference line and a selectable luma warning level. The waveform and statistics sample the displayed frame after effects. RGB peak counts pixels where any channel reaches 255.
- **Audio spectrum** shows the master mix on a logarithmic frequency scale with a scrolling spectrogram. Play or scrub to a passage, then play to inspect its strongest frequency. The displayed level is an FFT bin estimate.
- **Timeline** indexes snap points at the start of a drag or trim and looks up nearby edges by binary search. Linked clips share a single lookup of visible timeline elements.
- **Storage and recovery** shows the browser storage estimate, project media and proxy sizes, and missing file counts for recovery copies. Restore into a new project or clear project proxies after confirmation. Recovery copies share local originals. Use Pack for independent backups.

[Data ring](docs/DataRing.png) · [Subtitle animation](docs/Captions.png) · [Colour scopes](docs/Scopes.png) · [Audio spectrum](docs/Spectrum.png) · [Recovery](docs/Storage.png)

## 3.7 • Scene review, motion and loudness

- **Find scenes** suggests cuts from RGB changes and offline face detection. Adjust sensitivity, inspect thumbnails and deselect false positives before applying. It samples every 0.2 seconds or more on long clips, up to 1,800 samples. Rapid cuts may be missed. Colour-only detection is available when the face model cannot load.
- **Remove pauses → Auto threshold** estimates a threshold from quiet and loud 20 ms windows. Review checked ranges, adjust duration and padding or protect recognised speech before cutting. If levels are too similar, use the manual slider.
- **Keyframe editor** lets you select an interval and drag its easing handles. Each override follows the starting key. Use clip default restores the shared curve for that interval.
- **Transitions → Motion designer** adds an animated zoom pulse with adjustable horizontal and vertical focus to any transition. The effect follows the chosen easing and is saved with your preset and project. Collapse the designer on phones to return to the style grid.
- **Loudness normalisation** measures the stereo mix with K weighting and gated integration. Choose −14, −16 or −23 LUFS, check the estimated result and apply a fixed output trim. Boost is capped at 24 dB and estimated sample peaks at −1 dBFS. This does not guarantee encoded true peaks. Measure again after edits.
- **Media manager** caches previews and source preferences on this device across project reopenings. Cached previews are disposable and excluded from portable packs. Clear one or all project proxies to reclaim space. Export uses the originals.
- **Offline export** builds the transition index once per job, shares the frame plan between source seeking and drawing, and responds to encoder queue events. Performance depends on media, hardware and effects.

[Scene review](docs/SceneReview.png) · [Interval graph](docs/Intervals.png) · [Motion designer](docs/Designer37.png) · [Phone](docs/Designer37Phone.png) · [Loudness](docs/Loudness.png)

## 3.6 • Media management and live camera cuts

- **Media manager** builds proxies sequentially at 240p, 360p, 540p or 720p. Open Media after importing clips, choose a height and build one or all missing previews. Switch between proxy and original, rebuild or clear copies. The size shown is compressed proxy data. From 3.7 onward, copies can persist on this device. Exports use originals.
- **Relink** replaces a missing or unreadable file across its cuts in the current project. Choose the original take. The editor checks media type and duration but cannot verify take identity. Review the result before saving a portable pack. Earlier recovery snapshots and queued jobs keep their own source references.
- **Background renders** use the edit captured at queue time. Choose Export → Queue MP4 → Continue editing. The progress button reopens the queue. Pause at a frame checkpoint or resume. Encoding yields more time to playback while you edit. Keep the app open and save finished files before closing. Switching away on mobile may suspend rendering.
- **Switch camera** plays a muted preview through the overlap. Tap angles or use 1–9 to mark cuts and Space to pause. Scrub to refine the edit, then apply. Audio continues on the original tracks. Preview frame updates depend on decoder speed.
- **Colour studio → Mixer** adjusts saturation and luminance across six hue ranges. Adjacent ranges blend smoothly and neutral greys are preserved. Use Split to compare before applying.
- **Android and low-memory mode** sample four thumbnail frames per video, limit automatic waveform analysis to smaller clips, prune inactive players and reduce the encoder backlog. Android can release idle players when the app goes off screen.

[Media manager](docs/MediaManager.png) · [Phone layout](docs/MediaPhone.png) · [Hue mixer](docs/HueMixer.png) · [Device tests](docs/VALIDATION.md#36-preview)

## 3.5 • Framing, subtitles and sound

- **Smart reframe** can follow faces, people or an existing motion path. Pick a ratio, analyse the shot and adjust smoothing before applying. This changes the project ratio and replaces the selected clip's transform keys.
- **Motion tracker** adds reverse tracking and three search ranges. Standard mode retries uncertain matches with a wider search.
- **Speed studio** adds Double pulse, Action replay, Whip exit, Quick entrance and Elastic. All twelve presets remain editable.
- **Subtitle languages** keeps translations on shared cue timings. Enter translations manually, switch the displayed language and export that version as SRT.
- **Equaliser and noise gate** adds five frequency bands, three tonal presets, a flat setting and adjustable gate threshold and reduction. Settings apply to the selected clip in playback and export.
- **Workspace → Keyboard shortcuts** adds Left-hand cuts and Review and logging presets, with a way to restore previous bindings.
- Long timelines load thumbnail strips near the visible area. Keyframe lookup uses binary search and timeline redraws group clips by track in one pass.

[Smart reframe](docs/AutoFrame.png) · [Subtitle languages](docs/Languages.png) · [Equaliser and noise gate](docs/Equaliser.png)

Open **Tools** and search for a feature by name. Face mode starts with the largest detected face and prefers nearby detections afterwards. Person mode follows the centre of the person mask. Video analysis samples up to 180 positions. Review the entire shot for missed detections, especially in groups. To make corrections, open a saved path in **Motion tracker**, select a sample and tap a more precise location. Tracking replaces points in the chosen direction. Choose **Path only**, then **Smart reframe → Tracked path** to reframe from those points.

For multilingual projects, import SRT or add captions, open **Subtitle languages** and enter a language code such as **hi**, **mni** or **ar**. Fill each cue before applying. Return to **Original** to recover the source text and its word timing. Text direction follows the script and glyph support depends on installed fonts. Use **Pack** to transfer all variants. SRT contains only the active language.

The gate analyses source audio in 20 ms windows. Set reduction to zero to bypass it. In **Review and logging**, J and L step through frames, K toggles looping, and U and P jump between cuts. In **Left-hand cuts**, A and S step through frames, D splits, and Q and E set review marks.

## 3.4 • Rhythm and finishing

- **Remove pauses** lists quiet ranges before cutting. Adjust the volume threshold, minimum gap and padding. Choose **Protect spoken words** to run offline speech recognition, then uncheck any pauses you want to keep. Review the result before applying. The model can miss speech.
- **Sync to beats** detects rhythmic attacks or uses existing beat marks. Preview cuts on every beat, every second beat or every fourth beat and fine-tune the offset.
- **Stabilize** uses a tracked feature to smooth motion or lock a point. Adjust strength, smoothing and crop before replacing the selected clip's transform keys.
- **Transitions → Cinema** adds Film burn, Whip pan, Letterbox and Spin through, bringing the library to 20 transitions.
- **Batch colour match** previews multiple shots against one reference. Choose targets and strength, then apply the new Colour studio grades in one undoable edit.
- **Export → My export profiles** saves a named combination of resolution, ratio, frame rate, bitrate and format on this device.
- On touchscreens, swipe across the viewer and move down while dragging for fine frame stepping. Pinch on the timeline to zoom around your fingers.

[Pause review](docs/Pauses.png) · [Beat sync](docs/BeatSync.png) · [Batch matching](docs/Batch.png) · [Cinema transitions](docs/Cinema.png) · [Fine scrubbing](docs/FineScrub.png)

Select an audio or video clip for pause removal. Choose **Tools → Remove pauses**. Later clips on that track move earlier. Select an audio clip for beat sync. The editor packs footage from the first clip and shortens shots when there is a suitable beat. Check separately edited music, captions and other tracks after either operation.

For stabilisation, select a moving clip and track a distinct background detail. Smooth motion preserves gradual pans. Lock point anchors the feature to its first position. Increase crop if frame edges show. This is position correction using one point. Rotation and camera shake with strong parallax can remain visible.

For batch matching, select a reference shot and choose **Tools → Batch colour match**. Each row shows the source midpoint and proposed result. The reference includes its Colour studio grade. Matching replaces those grades on checked targets. Check the complete shots for changing lighting.

## 3.3 • Finishing and recovery

- **Chroma key** lets you sample a background colour, check a black-and-white matte and adjust tolerance, edge softness and spill removal. Requires WebGL 2.
- **Optical flow** estimates motion between source frames during frame-by-frame MP4 export, including queued jobs. Enter the source frame rate and choose half speed, quarter speed or your existing speed curve. Live playback and real-time export use regular frame sampling.
- **Colour scopes** shows a luma waveform, RGB parade, vectorscope and histogram together, with near-black and near-white percentages.
- **Motion packs → Template editor** saves reusable designs on this device, including text, colours, type scale, duration and animation timing.
- **Version history** keeps ten rotating automatic snapshots plus named versions. Open a version as a separate project. If the last project record is missing at startup, the editor looks for its latest local snapshot.
- WebGL grading reuses texture allocations and shader locations. Playback sorts active layers and transition participants. Export seeks no longer trigger redundant preview draws.

[Colour scopes](docs/Scopes.png) · [Chroma key](docs/Chroma.png) · [Phone](docs/ChromaPhone.png) · [Templates](docs/Templates.png) · [Version history](docs/Versions.png)

Find these tools by name in **Tools**. For chroma keying, move the playhead inside the selected image or video. Tap the source on the left to choose a screen colour. White in the matte indicates retained pixels. The scopes sample the displayed composition using full-range Rec. 709 luma coefficients. They are intended for editing SDR footage.

**Optical flow is experimental.** Use constant-frame-rate footage and enter its actual rate. Motion estimation compares small blocks on a reduced luminance grid. Interpolated images have a maximum long edge of 1920 pixels. Fast motion, occlusions and scene changes can introduce artifacts. Freeze frames, privacy masks and super resolution bypass interpolation. Speed changes shift following clips on the same track.

**Recovery** saves a rotating snapshot on eligible saves more than 30 seconds apart. Named versions stay until removed. Snapshots share the original media in local storage. Use Pack for an independent backup before clearing app data.

## 3.2 • Multicam and compound editing

- **Switch camera** shows overlapping video sources side by side. Scrub and tap an angle at each cut, remove unwanted marks and apply the sequence in one edit. Switching pictures leaves all angles audible. Use the mixer to choose the audio.
- **Compound clip** collapses selected clips into one movable block. Open it to edit the original layers, return with Main timeline or choose Unpack. This preview supports one nesting level and uses the project clock and tracks. Creating a compound or applying multicam cuts turns off magnetic mode to preserve sync.
- **Audio ducking** analyses the voice track and lowers music above a chosen threshold. Set reduction, lead-in and recovery. Run analysis again after changing voice timing. The detector measures audio level and can also respond to non-speech sounds.
- **Title designer** previews Rise, Pop and Fade animations with adjustable typeface, size, colours and timing.
- **LUT browser** compares imported 3D .cube files on the selected source thumbnail. LUTs stay in the project and require WebGL 2.
- **Render queue** supports pausing after the current MP4, prioritising a waiting job and retrying a cancelled or failed job. Keep the app open and save completed videos before closing it.

[Multicam viewer](docs/Multicam.png) · [Phone](docs/MulticamPhone.png) · [Animated title designer](docs/Designer.png)

Open **Tools** and search for the names above. For multicam, align the clips on separate tracks first. Place the playhead where the angles overlap. The viewer shows the source footage before effects and ends at the first angle's out point. For titles, select a designer title to revise it, or select another clip to create a new title.

## 3.1 • Timeline, motion and audio

- Select a clip and drag a gold handle inward to trim it. Zoom in if the clip is too narrow for handles. Snap picks the closest edge, marker or playhead within seven pixels. Hold Alt to bypass it. Magnetic mode closes gaps on the Footage track.
- In **Tools → Track mixer**, pan each track, mute or solo its audio, adjust master gain and monitor peak levels. These mix settings affect preview and export. Individual WAV stems bypass mute and solo.
- In **Tools → Keyframe editor**, choose an easing preset or drag the two curve handles vertically. The curve shapes motion between every pair of keys on the selected clip.
- Open **Workspace → Keyboard shortcuts** to reassign 11 actions to letters or digits. Settings stay on this device.
- Export presets now include YouTube HD, Shorts, Reels / TikTok, Instagram portrait and square posts. If the aspect ratio differs, use the review button to change the project, check framing and reopen Export. Undo restores the previous ratio.
- Fixed a timing issue that could replace an entered caption word start when opening the editor.

[Track mixer](docs/Mixer.png) · [Easing editor](docs/Easing.png)

Trim handles shorten clips. Use Undo to restore a trim. The mixer adds track pan to clip pan and limits the result to hard left or hard right. Track audio mute leaves the picture visible. The timeline's existing track switch hides both picture and audio.

## Workspace and playback

[Large media thumbnails](docs/Media.png) · [Tablet library](docs/Tablet.png)

Open **Workspace** in the top bar to change track height, preview quality and playhead following. Name the layout and choose **Save**. Open it again under **My workspaces** to restore these settings along with panel sizes, thumbnail mode and frame stepping rate. Layouts stay on this device.

In **Media**, import files and search by filename. Filter by type, sort by name or duration and choose grid, large thumbnails or list. On smaller screens, tap **Library** or **Adjust** to open a panel and tap the viewer to close it.

| Control | Action |
|---|---|
| I and O | Mark the start and end of a preview loop. The yellow bar shows the range. |
| L or × | Toggle looping with L. Clear both marks with ×. Neither changes export length. |
| ← and → | Step one frame at the rate selected above the viewer. Export rate is independent. |
| ↑ and ↓ | Jump to the previous or next clip boundary across unmuted tracks. |
| Home and End | Go to the start or end of the project. |
| Backslash | Fit the project into the timeline. |
| F | Toggle focus view. Escape restores the panels. |

## Speed Studio

![Speed Studio with the Hero moment curve](docs/Speed.png)

Select a video or audio clip and open **Speed studio** in the inspector or Tools.

1. Pick Normal, Half speed, Quarter speed, Slow reveal, Hero moment, Speed burst or Soft landing. Drag a point horizontally to change its position and vertically to change speed. You can also select a point and use the sliders. Add point divides the longest interval. Up to 32 points are supported.
2. Press Preview or scrub to compare the clip clock with the source clock. The graph shows the speed over the edited clip, from 0.25× to 3×. Applying the curve keeps the source trim and changes the timeline duration. Later clips on the same track shift by default. Other tracks stay put, so check separately edited titles, music and captions.
3. For a silent hold, choose **Freeze frame**, scrub to the frame and select 0.1–10 seconds. Insert hold creates a separate video clip. Select it and choose Freeze duration to adjust it. A hold shifts later clips on that track.
4. To reverse the selected trim, choose **Reverse clip → Confirm reverse**. The editor creates a local copy with reversed video and audio and mirrors the speed curve. The original source stays in your library. Apply any pending curve changes first. Reverse can require substantial memory, so use short sections.

[Phone layout](docs/SpeedPhone.png) · Slow motion repeats available frames. Higher frame rate footage gives smoother results. Exported audio changes pitch with speed. The source preview shows original media without timeline effects or privacy masks.

## Transitions

![Transition library and timeline cut targets](docs/Transitions.png)

[Watch the 25.5-second showcase](https://github.com/pastemedia/Omega-Motion/raw/refs/tags/v2.8.0-preview.1/docs/Transitions.mp4) · [Phone layout](docs/TransitionsPhone.png)

1. Place two videos, stills or motion backgrounds edge to edge on the same track. Open **Transitions** on the timeline or in Tools.
2. Browse Blend, Push, Wipe and Geometry. The animated samples use illustrated scenes. Pause freezes the samples for comparison. Set a duration from 0.1 to 4 seconds and pick Linear, Smooth, Ease in or Ease out.
3. Drag a thumbnail to a highlighted cut. On a phone, tap a thumbnail and then a cut, or choose the cut from the list and tap **Apply**. Scrub across the timeline to review your footage. Tap the cut icon again to change or remove the effect.
4. For a reusable preset, enter a name and choose **Save preset** before applying. Presets stay on this device. Applied transitions travel with packed projects.

Each effect is centred on the cut. The incoming first frame is held before the cut and the outgoing last frame is held after it. Audio and edit timing stay in place. Each clip must be at least 0.1 seconds long. The shorter clip limits the transition duration. The transition belongs to the incoming clip and replaces its entrance while the cut exists. Moving that clip to a different cut changes the outgoing shot.

## Privacy tools

![Privacy panel with a mosaic over a sample plate](docs/Privacy.png)

Select a video or image and choose **Tools → Privacy**. Use the source preview to position masks. Scrub the video to check coverage. Apply saves one undoable edit.

- **Faces** and **Plates** detect regions locally on each frame. Short-range faces and wide, single-line plates work best. Small, angled, dark or partially hidden targets can be missed. Unrelated details may be covered.
- **Background** uses portrait segmentation. Choose Blur and adjust Intensity. Check hair and edges against the background.
- **Box** and **Ellipse** let you cover missed details. Tap to position a region and use the sliders to resize it. For motion, save a path with **Motion tracker → Path only**, then enable **Follow path** on a manual mask. Each clip supports one shared path and up to 32 manual masks.
- **Blur**, **Pixelate** and **Mosaic** reduce detail. **Solid** covers the region. Feather softens the boundary.

**Before sharing**, use a generously sized solid mask with zero feather for sensitive details. Check the entire exported video, especially around cuts and fast motion. Preview proxies may produce different detections from full-resolution exports. Source files, thumbnails and packed projects can still reveal the original content.

[Phone layout](docs/PrivacyPhone.png) · Automatic detection runs on the device and may slow playback. Try a short 540p export first.

## Motion tracker

![Motion tracker with the spotlight and confidence strip](docs/Tracking.png)

1. Select a short video and open **Tools → Motion tracker**. Tap a distinct detail in the first frame, such as a contrasting corner, and choose **Track forward**.
2. Review the path with the arrows or tap the confidence strip. Blue marks manual points, green marks accepted matches and amber marks uncertain ones. Tracking pauses below 40%. Tap the correct location to adjust one key. Track forward again to replace the remaining keys.
3. Choose an output and **Apply**. Cancel discards the draft. Reopen the tracker on the original video to reuse its path.

| Output | Result |
| --- | --- |
| Title | Adds separate, editable position keys. Later changes to the video path do not change the title. |
| Spotlight | Replaces the Colour Studio grade with a moving, feathered ellipse at +1 stop. |
| Colour mask | Centres the current mask on the path, creating an ellipse if needed. Use Colour Studio to set the correction. Centre X and Y at 50% give zero offset. |
| Stabilize | Replaces transform keys with a stabilised crop. |
| Path only | Saves the path and disables mask following. |

[Phone layout](docs/TrackingPhone.png) · The tracker follows one patch of pixels at roughly ten samples per second. Confidence estimates patch similarity and distinctness. It is not a probability. Fast motion, repeating textures, scale changes and occlusion can cause drift. Review the path before export.

## Shot matching

![Colour Studio with a reference still and RGB parade](docs/Match.png)

1. Park the playhead on a shot you like. Choose **Colour studio → Match → Set reference**. Close with Cancel to keep the still without editing the shot.
2. Select a second shot with similar framing. Open **Match** and choose **Match colours**. This replaces the draft grade and mask. Use **Restore** to bring back the pre-match draft.
3. Drag **Strength**, inspect the RGB parade and fine-tune the curves. Choose **Apply grade** to save one undoable edit.

[Phone layout](docs/MatchPhone.png) · The reference stays in memory across projects until you clear it, replace it or close the editor. Only the applied grade is saved.

### How shot matching compares

| Editor | Workflow |
| --- | --- |
| [DaVinci Resolve](https://www.blackmagicdesign.com/products/davinciresolve/color) | Shot Match uses another clip as the target. Parade scopes help inspect channel balance. |
| [Final Cut Pro](https://support.apple.com/guide/final-cut-pro/match-color-between-clips-in-the-timeline-verbbd35b3e/mac) | Match Color adjusts one or more timeline clips using a selected reference. |
| Omega Motion 2.4 | Copy and paste the same grade between shots. |
| Omega Motion 2.5 | Match one shot at a time to a saved frame offline. Inspect a sampled 0–255 RGB parade and edit the generated curves. |

Omega Motion estimates each channel’s average and contrast after trimming the brightest and darkest 2% of samples. It limits strong shifts and works best on similar compositions. Titles, borders and other visible layers influence the estimate. Hide them first. The algorithm does not identify faces or objects. This comparison covers workflows only.

## Colour Studio

![Colour Studio](docs/ColourStudio.png)

Select a video, image, motion background or adjustment layer and open **Tools → Colour studio**. Use the wheels to balance shadows, midtones and highlights. Drag a point on the master or RGB curves for finer control. Choose Split to compare your grade with the original.

To correct just part of a shot, select an ellipse, box or gradient under Mask. Set the position, rotation and feather. Switch the preview to Mask to see where the grade applies in white. Invert to swap the affected area. The mask only limits Colour Studio corrections. Apply saves the grade as one undo step. Use Copy and Paste to reuse it during the session.

[Phone layout](docs/ColourPhone.png) · Grading uses display-referred SDR. Try a lower preview resolution on slower devices.

## Motion packs

Open **Titles → Motion packs** to preview 16 editable graphics across four original design packs. Add an intro, lower third or chapter card at the playhead. Place a transition over a cut. Choose New starter for a separate editable sample project in the current aspect ratio.

[Watch the 28-second showcase](https://github.com/pastemedia/Omega-Motion/raw/refs/tags/v2.3.0-preview.1/docs/Motion-Packs.mp4) · [Desktop gallery](docs/MotionPacks.png) · [Phone layout](docs/MotionPhone.png)

## Caption Studio

Open **Tools → Caption studio** for animated subtitles and karaoke. Try Spotlight, scrub the preview and choose Apply style. New offline captions use speech recognition timings. SRT and typed captions start with evenly spaced words. Refine individual starts under Word timing. Choose All captions to share the look while keeping each line’s timing. Use Pack to keep editing or export an MP4 to display the animation. SRT exports plain text with line times.

[Phone preview](docs/Captions.png)

## Editing shortcuts

Search Tools with Ctrl+K, mark a time with M and check output dimensions before exporting. [Compare editing workflows](docs/WORKFLOWS.md) · [Tool finder](docs/Tools.png) · [Export presets](docs/Delivery.png)

Choose Projects → Guide for a walkthrough. Tools includes Studio collection, Transcript, Track mixer, Render queue, Device link and Accessibility. Read the [phase notes](CHANGELOG.md) and [test coverage](docs/VALIDATION.md) before upgrading. Use Pack to back up important projects.

## Try it

- Windows 10/11 x64 — run OmegaMotion-Setup.exe or extract the portable ZIP and launch OmegaMotion.exe. This unsigned launcher opens a local app window in Microsoft Edge, falling back to the default browser. Keep that browser profile for your projects. The launcher serves its embedded files on 127.0.0.1 port 43821 and exits after five minutes without a heartbeat.
- Android 10+ — the APK is signed with a development key. A current Android System WebView is required. App permissions cover optional voice recording. All media access uses system pickers. Network permission enables optional device pairing through WebRTC.
- To run directly from source use Python 3 from this directory with `python -m http.server 8778 --bind 127.0.0.1 -d web` and open http://127.0.0.1:8778 in a current Chromium browser. Use the same address each time.

First launch opens the [Projects dashboard](docs/Dashboard.png). Choose Resume to explore the animated sample, or choose New project, enter a name and select a format. Import MP4 video, images or sound. Each file is added to the timeline and remains in the media bin. Select clips, drag them between tracks, or click the ruler to seek. Higher numbered tracks are composited last. Mute disables both sound and picture on that track. Tap Library or Adjust on a phone. Swipe the toolbar horizontally for more controls.

- Search Projects by name or use the star to save favourites. Choose Recovery to open a snapshot as a new project. Set a cover from the current frame in Workspace.
- Open Workspace beside the theme switch to choose a panel layout, save custom panel sizes, rename a project or enter full screen where supported. Swipe horizontally on the preview to seek. Hover over imported video thumbnails to scrub sampled frames.
- Space plays or pauses. Left and right step 1/30 second. S splits. In and Out trim to the playhead. Delete removes. Ctrl+Z and Ctrl+Y step through the edit history.
- In Studio, set a transform, click Keyframe, move to another time, adjust and click Keyframe again. The curve view shows scale, horizontal position and opacity. Ease switches interpolation. Quick mode hides advanced controls.
- **Tools** includes automatic montage, scene detection, beat sync, pause removal, portrait cutout, preview proxies, camera switching, tracked text, effect chains and other helpers. To track a title, choose a video and click a distinct point in the preview. For camera cuts, stack aligned clips on separate layers and select the preferred angle at the playhead. Mute duplicate audio separately.
- Import .cube 3D LUTs with a clip selected. Use Looks to apply or exchange colour presets. The Effect chain tool loads and saves ordered filters through JSON. Code from imported projects is never executed as a plug-in.
- Audio includes channel levels, bass, treble, pan, peak normalization, voice-over and three synthesized sound assets. The generated Drift, Rise and Chime recordings are dedicated to the public domain under CC0 1.0.
- Titles → English auto captions transcribes a selected audio or video file locally. Review the results before sharing. SRT export includes all text clips. Use Media to import SRT.
- **Pack** writes an .omotion ZIP containing the edit and all imported originals, including unused files. Android offers sharing after saving. Transfer the file, then use Projects → Open .omotion. This creates a new local copy. The project is unencrypted. Review its contents before sharing. Local autosave uses IndexedDB. Clearing app or browser data deletes local projects. Back up work with Pack.
- Export supports offline frame stepping with WebCodecs or real-time recording and bundled FFmpeg conversion to H.264/AAC MP4. Keep the app visible. Start with a short 540p test. Direct browser codec choices can be faster but may have limited compatibility.

## New workflows

- Enable Magnetic for gapless main-track editing. Snap is independent. Other tracks keep their absolute times.
- Studio → Motion & timing provides speed ramps, Bézier controls, transform trails, polygon masking and picture-in-picture. Select an image or video to use the three colour wheels. Click the histogram for waveform and vectorscope displays.
- Use Tools for speech cleanup, subject reframing, highlights, stabilization, 3× AI detail, layer graphs, camera sync and effect plug-ins. AI detail is limited to small inputs up to 720p and applies only during frame export. RNNoise is intended for speech. The highlight detector ranks audio energy. Patch object uses a fixed rectangle and surrounding pixels.
- Use the Audio tab for master dynamics and Titles for Ribbon or Countdown graphics. To change transcription language temporarily, load a trusted Vosk browser model.tar.gz through Media. Only English is bundled.
- Projects → About offers a local Coast effects pack and a link to GitHub releases. Additional [community packs](community/README.md) can be submitted by pull request. Optional desktop startup checks contact the GitHub releases API at most daily. Android uses the external browser. Install updates manually after making a backup.
- A recovery snapshot appears on edits after roughly 30 seconds. Opening it creates a separate project. The same IndexedDB store holds all copies and original media.

## Preview status

Windows packages are unsigned. The APK is debug-signed. No physical Windows or Android testing has been performed. The C++ timing and colour modules run as WebAssembly alongside a browser renderer. Offline export requests hardware H.264 where supported and falls back to VP8 plus local FFmpeg conversion. Browser seeking and decoding still determine source-frame accuracy. This preview does not include native background rendering services or unattended software installation.

## Limitations

This is experimental software. Browser codec support and device resources determine whether source files play. Real-time capture can drop frames or drift. Previews use a 540-pixel short edge by default. Workspace → Preview quality → Low memory halves each canvas dimension while retaining your selected export resolution. Source decoding can still use considerable memory. Multiple video layers, long recordings, 4K, portrait segmentation and transcoding are memory intensive. Reducing resolution may help. The packer and unpacker buffer entire projects and reject bundles beyond about 1 GB. Use much smaller projects on phones. Voice recording requires microphone consent. Speech and beat detection are approximate. Proxies expire on restart. Preview and export may differ when a GPU feature is unavailable. Mobile and Windows screenshots are Chromium viewport tests. The packaged applications need real hardware testing.

## Build and test

The bundled web runtime needs no npm install. Build on Linux x64 with Python 3, zip, Java 21, keytool, curl, tar and unzip. Run `bash setup-sdk.sh` once, then `bash build.sh`. SDK defaults to /tmp/sdk. Choose a persistent SDK directory to reuse your development signing key. Do not publish this development key or use it for production. Build verifies the signature and compares every APK asset against web/.
To regenerate toolbar icons install lucide-static 0.468.0 under /tmp/sdk and run icons.py. To regenerate mark.png use tests/icon.cjs, then copy the result to android/res/drawable. The Windows icon is a multiresolution ICO built from that image.
For integration tests install Node.js, Playwright, Chromium at /usr/bin/chromium, FFmpeg and FFprobe. Run `bash tests/run.sh`. Optional English recognition fixture is the Vosk sample at https://github.com/alphacep/vosk-api/blob/master/python/example/test.wav saved as /tmp/test.wav. Tests use temporary paths and fake microphone input.

### Distribution

Use a Linux x64 build machine with dpkg-deb for NSIS. The included compiled timeline and colour modules can be rebuilt with Zig 0.13 and C++17 via `bash native/build.sh`. Run `bash package.sh` after building. The Windows installer is created when NSIS is present. The installer does not remove user projects.

For an authorized production build, run `windows/sign.ps1 -Thumbprint <certificate thumbprint>` on Windows with NSIS, Windows SDK SignTool, an installed code-signing certificate and the staged executable. This signs the app before rebuilding and signing the installer. Repackage after signing. On Android, supply the production keystore path in MOTION_KEYSTORE and key alias in MOTION_ALIAS and run `bash android/release.sh` after building. Enter passwords at the signer prompt. Keep private keys outside the repository. A different signing key requires backing up projects before uninstalling an incompatible APK.

[Validation and device test checklist](docs/VALIDATION.md) · [Contribute community presets](community/README.md)
