# Included components

Original source and icon licensed GPL-3.0-or-later. The following dependencies retain their own terms. The web/vendor directory contains relevant notices and license texts.

- [Lucide](https://github.com/lucide-icons/lucide), lucide-static 0.468.0, ISC and MIT. Selected SVG icons in web/icons.js.
- [fflate](https://github.com/101arrowz/fflate), 0.8.2, MIT, zip.js.
- [FFmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm), @ffmpeg/core 0.12.10, GPL-2.0-or-later single-thread core. [FFmpeg source](https://ffmpeg.org/download.html). Check applicable H.264 and AAC licensing before redistribution.
- [Vosk Browser](https://github.com/ccoreilly/vosk-browser), 0.0.8, Apache-2.0, with uuid (MIT). [Vosk small English US 0.15](https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip), Alpha Cephei Inc 2020, Apache-2.0. Model folder repacked as speech.tar.gz.
- [MediaPipe](https://github.com/google-ai-edge/mediapipe), @mediapipe/tasks-vision 0.10.22-rc.20250304, Apache-2.0. [Selfie segmenter](https://storage.googleapis.com/mediapipe-models/image_segmenter/float16/latest/selfie_segmenter.tflite) supplied for offline portrait cutouts.
- [MediaPipe BlazeFace short-range detector](https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite), Google, version 1 float16, bundled as face.tflite for local detection. [Model documentation](https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector).
- [OpenCV.js 4.10.0](https://github.com/opencv/opencv/tree/4.10.0) from [@techstark/opencv-js 4.10.0-release.1](https://www.npmjs.com/package/@techstark/opencv-js/v/4.10.0-release.1), Apache-2.0, bundled as opencv.js with trailing whitespace removed. [Original package](https://registry.npmjs.org/@techstark/opencv-js/-/opencv-js-4.10.0-release.1.tgz) and [build instructions](https://docs.opencv.org/4.x/d4/da1/tutorial_js_setup.html). The [OpenCV Russian plate cascade](https://github.com/opencv/opencv/blob/4.x/data/haarcascades/haarcascade_russian_plate_number.xml) is bundled as plate.xml. See web/vendor/opencv-license.txt.
- Go runtime 1.24.4 (BSD-style license in windows/GO-LICENSE). Build tool rsrc 0.10.2.
- [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) applies to original generated audio loops only.

## Corresponding source for the bundled FFmpeg runtime

The unmodified UMD distribution of [@ffmpeg/core 0.12.10](https://www.npmjs.com/package/@ffmpeg/core/v/0.12.10) is bundled in web/vendor. The upstream [source and build scripts](https://github.com/ffmpegwasm/ffmpeg.wasm/archive/refs/tags/v12.15.tar.gz) include the [build recipe](https://github.com/ffmpegwasm/ffmpeg.wasm/blob/v12.15/Dockerfile) for this version. Its third-party source inputs are available via the following links.

- [ffmpegwasm/x264 4-cores](https://github.com/ffmpegwasm/x264/tree/4-cores)
- [ffmpegwasm/x265 3.4](https://github.com/ffmpegwasm/x265/tree/3.4)
- [ffmpegwasm/libvpx v1.13.1](https://github.com/ffmpegwasm/libvpx/tree/v1.13.1)
- [ffmpegwasm/lame master](https://github.com/ffmpegwasm/lame/tree/master)
- [ffmpegwasm/Ogg v1.3.4](https://github.com/ffmpegwasm/Ogg/tree/v1.3.4)
- [ffmpegwasm/theora v1.1.1](https://github.com/ffmpegwasm/theora/tree/v1.1.1)
- [ffmpegwasm/opus v1.3.1](https://github.com/ffmpegwasm/opus/tree/v1.3.1)
- [ffmpegwasm/vorbis v1.3.3](https://github.com/ffmpegwasm/vorbis/tree/v1.3.3)
- [ffmpegwasm/zlib v1.2.11](https://github.com/ffmpegwasm/zlib/tree/v1.2.11)
- [ffmpegwasm/libwebp v1.3.2](https://github.com/ffmpegwasm/libwebp/tree/v1.3.2)
- [ffmpegwasm/freetype2 VER-2-10-4](https://github.com/ffmpegwasm/freetype2/tree/VER-2-10-4)
- [fribidi/fribidi v1.0.9](https://github.com/fribidi/fribidi/tree/v1.0.9)
- [harfbuzz/harfbuzz 5.2.0](https://github.com/harfbuzz/harfbuzz/tree/5.2.0)
- [libass/libass 0.15.0](https://github.com/libass/libass/tree/0.15.0)
- [FFmpeg/FFmpeg n5.1.4](https://github.com/FFmpeg/FFmpeg/tree/n5.1.4)
- [zimg release-3.0.5](https://github.com/sekrit-twc/zimg/tree/release-3.0.5) including its referenced submodules

## Local speech and resolution models

- [Shiguredo RNNoise WebAssembly](https://github.com/shiguredo/rnnoise-wasm) 2025.1.5 (Apache 2.0) and [RNNoise](https://github.com/xiph/rnnoise) with BSD notices in web/vendor/noise.txt.
- [ONNX Runtime Web 1.17.3](https://github.com/microsoft/onnxruntime/tree/v1.17.3), MIT, see web/vendor/ort.txt.
- [Sub-pixel CNN super-resolution-10](https://github.com/onnx/models/tree/main/validated/vision/super_resolution/sub_pixel_cnn_2016), ONNX Model Zoo, see web/vendor/onnx.txt.

The optional Windows installer uses NSIS 3.11. See [NSIS licensing](https://nsis.sourceforge.io/License).
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4, MIT. See web/vendor/qrcode.txt.
