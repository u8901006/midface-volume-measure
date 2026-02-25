# GLP-1 Face Track

A web application for tracking midfacial volume changes in patients using GLP-1 agonists (Mounjaro, Wegovy, Ozempic).

## Features

### Core Features
- **Real-time Face Detection**: MediaPipe Face Mesh with 468 landmarks
- **Pose-Guided Capture**: Only captures when head position is correct (±5° tolerance)
- **Voice Guidance**: Audio instructions for pose adjustment (EN/中文/日本語)
- **Multi-language Support**: English, Traditional Chinese, Japanese
- **Trend Visualization**: Chart.js powered volume change tracking
- **Privacy-First**: Local-first storage with optional cloud sync
- **Cross-Device Sync**: Supabase integration for cloud backup

### Advanced Analytics
- **Weight Tracking**: Log weight over time, view weight vs volume correlation
- **Volume Prediction**: Predict facial volume changes based on target weight (7%/10kg formula)
- **Health Score**: Composite health indicator based on volume changes
- **Trend Alerts**: Warnings for rapid changes or asymmetry
- **Regional Correlation**: Analysis of relationships between facial regions
- **PDF Export**: Generate printable reports with all data

## Quick Start

### Local Development

```bash
# Install dependencies (optional, for serving)
npm install

# Start local server
npm start

# Open http://localhost:3000
```

### Requirements

- Modern browser with camera access
- HTTPS or localhost (required for camera API)

## Compute Backend (Progressive Acceleration)

- Default compute backend is `cpu`; optional acceleration uses `webgpu` when configured.
- Progressive fallback behavior:
  - Init phase: if `webgpu` is unavailable or init fails, app automatically falls back to `cpu`.
  - Runtime phase: if `webgpu` errors, app retries on `cpu`; if both fail, error keeps original + fallback context.
  - Guard phase: periodic CPU shadow compare can demote `webgpu` to `cpu` when drift exceeds tolerance.
- Observability indicators are surfaced in UI and runtime stats:
  - Active backend (`computeBackendValue`)
  - Fallback count (`computeFallbackCountValue`)
  - Programmatic stats via `App.getComputeStats()` including `lastFallbackReason`.
- Compatibility baseline is metrics version `v3` (`METRICS_VERSION = 3`), persisted as `metrics.version` for local/cloud sync.

## Current Completed Plan and Changes

### Completed Plan Order
1. Plan 2: tighten pose tolerance to reduce capture error.
2. Plan 3: 3-sample averaging to reduce random jitter.
3. Plan 1: inverse pose correction before metric calculation.
4. Plan 4: progressive compute backend with WebGPU feasibility path.

### Completed Changes
- Plan 2 completed
  - Pose tolerance is now `+-5deg` for `yaw/pitch/roll`.
- Plan 3 completed
  - Capture uses 3 valid samples and averages landmarks/pose/metrics.
- Plan 1 completed
  - Metrics are computed after inverse pose correction.
- Plan 4 completed (progressive acceleration)
  - Added compute backend abstraction (`cpu` + `webgpu` detection/init path).
  - Init-time and runtime fallback to CPU are implemented.
  - Added shadow comparison guard to demote WebGPU when drift exceeds tolerance.
  - Added runtime observability (`App.getComputeStats()`, backend label, fallback count).
  - Bumped compatibility to metrics version `v3` and preserved sync propagation.
  - Added backend-focused test suite via `npm run test:compute-backends`.

### Backend Test Commands

```bash
npm run test:compute-backends
npm run test:pose-correction
npm run test:predeploy-check
```

## Screens

### Capture
- Live camera feed with face guide overlay
- Real-time pose detection (yaw/pitch/roll)
- Voice guidance for pose adjustment
- Single-tap capture when pose is correct

### Dashboard
- Volume change metrics (overall, cheek, temple)
- Absolute index values
- Trend chart over time
- Measurement history

### Analytics
- Health score with status indicator
- Weight tracking with chart
- Volume prediction calculator
- Regional correlation matrix
- PDF report export

## Deployment to Vercel

### 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com)
2. Create a new project
3. Run the SQL schema (see below)

### 2. Database Schema

```sql
-- Measurements table
CREATE TABLE measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  image_url TEXT,
  metrics JSONB NOT NULL,
  pose JSONB,
  is_baseline BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Row Level Security
ALTER TABLE measurements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can only see own measurements" 
  ON measurements FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own measurements" 
  ON measurements FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own measurements" 
  ON measurements FOR DELETE 
  USING (auth.uid() = user_id);

-- Storage bucket for images
INSERT INTO storage.buckets (id, name, public)
VALUES ('measurements', 'measurements', true);

-- Storage policy
CREATE POLICY "Users can upload own images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'measurements' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can view own images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'measurements');
```

### 3. Configure Environment Variables

In Vercel project settings, add:

- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_ANON_KEY`: Your Supabase anon key

### 4. Deploy

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel
```

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    Frontend                         │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐            │
│  │ Camera  │  │ FaceMesh│  │  UI     │            │
│  │ Module  │──│ Module  │──│ Module  │            │
│  └─────────┘  └─────────┘  └─────────┘            │
│       │            │            │                  │
│       └────────────┴────────────┘                  │
│                    │                               │
│  ┌─────────────────▼─────────────────┐            │
│  │         IndexedDB (Local)          │            │
│  │  - measurements                    │            │
│  │  - weights                         │            │
│  │  - settings                        │            │
│  └─────────────────┬─────────────────┘            │
└────────────────────┼───────────────────────────────┘
                     │
                     │ (if logged in)
                     ▼
┌─────────────────────────────────────────────────────┐
│               Supabase (Cloud)                      │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐            │
│  │   Auth  │  │   DB    │  │ Storage │            │
│  └─────────┘  └─────────┘  └─────────┘            │
└─────────────────────────────────────────────────────┘
```

## File Structure

```
src/
├── index.html          # Main app
├── css/
│   └── styles.css      # Styles
└── js/
    ├── app.js          # Main controller
    ├── camera.js       # Camera access
    ├── faceMesh.js     # MediaPipe integration
    ├── poseEstimator.js# Head pose calculation
    ├── metrics.js      # Volume calculations
    ├── analytics.js    # Health score, predictions, correlations
    ├── storage.js      # IndexedDB operations
    ├── visualization.js# Charts
    ├── i18n.js         # Translations
    ├── speech.js       # Voice guidance
    ├── ui.js           # UI helpers
    ├── auth.js         # Authentication
    ├── supabase.js     # Supabase client
    └── sync.js         # Local-cloud sync
```

## Metrics Explained

| Metric | Description | Calculation |
|--------|-------------|-------------|
| Cheek Index | Cheek fullness | Z-depth of cheek landmarks normalized by IPD |
| Temple Index | Temple hollowness | Width/depth ratio of temple region |
| Nasolabial Index | Nasolabial fold depth | Distance from nose to fold landmarks |
| Overall Index | Composite metric | Weighted average of above |

## Health Score

The health score (0-100) is calculated based on:
- Magnitude of volume change
- Symmetry between left/right facial regions
- Rate of change over time

| Score | Status |
|-------|--------|
| 90-100 | Excellent |
| 75-89 | Good |
| 60-74 | Fair |
| 40-59 | Concern |
| 0-39 | Alert |

## Prediction Formula

Based on research findings:
- **7% midfacial volume loss per 10kg weight loss**
- Primarily affects superficial fat pads (11% vs 7% for deep)

Example: If you lose 15kg, predicted volume change = -10.5%

## Reference

Based on research: Sharma RK et al. "Radiographic Midfacial Volume Changes in Patients on GLP-1 Agonists" (2025)
- 7% midfacial volume loss per 10kg weight loss
- Primarily affects superficial fat pads

## License

MIT
