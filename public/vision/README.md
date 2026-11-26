# Local MediaPipe runtime

- Package: `@mediapipe/tasks-vision` **1.2.0**, Apache-2.0. The upstream license is included in `LICENSE`.
- `vision_bundle.js` is the package's classic IIFE distribution; only the unavailable source-map annotation was removed.
- `wasm/vision_wasm_internal.*` and `wasm/vision_wasm_nosimd_internal.*` match the same installed 1.2.0 package.
- `models/hand_landmarker.task` is the MediaPipe Hand Landmarker task model.
- Snow also uses `models/selfie_segmenter.tflite` for binary human segmentation and `models/face_landmarker.task` for lip landmarks. Pinned download URLs and checksums are recorded in `자료/Snow/출처.json` at the project root.
- `water-hand-worker.js` is this project's classic worker entry point. Serve it unchanged; it must not contain module imports or exports.
- `snow-vision-worker.js` is the separate classic worker for Snow's hand, body and lip tasks, with staggered inference frequencies.
- `scarf-vision-worker.js` is the separate classic worker for the knitting tab. It reuses the same hand and face models and 1.2.0 runtime, without changing the Snow or WaterTouch workers. Run `npm run test:scarf:browser` to check hands, neck fitting, partial failures and recovery.
- `forest-face-worker.js` is an optional classic face-only worker for Code Forest hood alignment. Hand input continues to use the unchanged WaterTouch worker. Face failures do not stop the camera or hand input.
- API documentation: https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web

WaterTouch uses only local files for inference. When upgrading the package, update the matching IIFE and WASM files together and run `npm run test:water:browser`.

Paper Punch loads the local [MediaPipe SelfieMulticlass model](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter#multi-class_selfie_segmentation_model) in its own classic worker. The GPU and CPU paths share the same weights. On slow devices it falls back to the existing lightweight binary model. The matched full-color frame is returned alongside the confidence mask.
- Local file: `models/paper-selfie-multiclass.tflite`
- [Pinned upstream model (v1)](https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite)
- SHA-256: `c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0`
- Paper Punch supplements the body mask with the existing Hand Landmarker and per-person masks from [MediaPipe Pose Landmarker Lite](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker). The [pinned v1 bundle](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) is stored as `models/pose_landmarker_lite.task` (SHA-256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`).

Pixel Studio uses the [versioned MagicTouch v1 model](https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite) through `InteractiveSegmenterLegacy` in the existing MediaPipe runtime. It evaluates the frame and local crops around a tap. Box selection also loads [MagicTouch v2 int8](https://storage.googleapis.com/mediapipe-models/interactive_segmenter_v2/magic_touch/int8/1/interactive_segmentation.task) on demand to infer from a foreground point and background strokes. Both models run locally in the Pixel Studio worker.
- Local file: `models/studio-magic-touch.tflite`
- SHA-256: `e24338a717c1b7ad8d159666677ef400babb7f33b8ad60c4d96db4ecf694cd25`
- Guided selection file: `models/studio-magic-touch-v2.task` (SHA-256 `38431bc66b883404e8397f74c3579404315b9b52b04a46c6346fe906a7309b03`)
- [MediaPipe Interactive Segmenter overview](https://developers.google.com/edge/mediapipe/solutions/vision/interactive_segmenter)
