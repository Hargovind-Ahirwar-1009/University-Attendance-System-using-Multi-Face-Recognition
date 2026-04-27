# Face-API.js Model Files

This directory should contain the face-api.js model files required for face detection and recognition.

## Required Files

1. **Tiny Face Detector Model** (Fast face detection)
    - `tiny_face_detector_model-weights_manifest.json`
    - `tiny_face_detector_model-shard1`

2. **Face Landmark 68 Model** (Facial landmarks for blink detection)
    - `face_landmark_68_model-weights_manifest.json`
    - `face_landmark_68_model-shard1`

3. **Face Recognition Model** (128D face descriptors)
    - `face_recognition_model-weights_manifest.json`
    - `face_recognition_model-shard1`
    - `face_recognition_model-shard2`

4. **Face Expression Model** (Optional - for expression detection)
    - `face_expression_model-weights_manifest.json`
    - `face_expression_model-shard1`

## How to Download

### Option 1: Using PowerShell Script (Windows)

```powershell
# From project root directory
cd client
mkdir -p public\models
cd public\models
..\..\..\..\download-models.ps1
```

### Option 2: Manual Download

Visit: https://github.com/justadudewhohacks/face-api.js/tree/master/weights

Download each file listed above and place them in this directory.

### Option 3: Using curl (Linux/Mac)

```bash
cd client/public/models

curl -O https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/tiny_face_detector_model-weights_manifest.json
curl -O https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/tiny_face_detector_model-shard1
curl -O https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_landmark_68_model-weights_manifest.json
curl -O https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_landmark_68_model-shard1
curl -O https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_recognition_model-weights_manifest.json
curl -O https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_recognition_model-shard1
curl -O https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_recognition_model-shard2
curl -O https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_expression_model-weights_manifest.json
curl -O https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_expression_model-shard1
```

## Verify Installation

After downloading, you should have 9 files in this directory. Check with:

**Windows:**

```powershell
Get-ChildItem | Measure-Object | Select-Object -ExpandProperty Count
```

**Linux/Mac:**

```bash
ls -1 | wc -l
```

Expected output: 9

## Model Information

- **Total Size**: ~6 MB
- **Loading Time**: 2-3 seconds on modern hardware
- **Face Detection Speed**: 30-60 FPS (depending on hardware)
- **Face Recognition Accuracy**: 99.38% on LFW benchmark

## Troubleshooting

### Models not loading?

1. Check browser console for 404 errors
2. Verify file names match exactly (case-sensitive)
3. Ensure files are not corrupted (re-download if needed)
4. Check that Vite server is serving the `/public` directory

### Performance issues?

- The models are optimized for client-side processing
- Consider using TinyFaceDetector for faster detection
- Reduce video resolution if needed
- Ensure GPU acceleration is enabled in browser
