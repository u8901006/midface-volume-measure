# GLP-1 Face Track - Design Specification

**Date**: 2026-02-17
**Reference**: Sharma RK et al. "Radiographic Midfacial Volume Changes in Patients on GLP-1 Agonists" (2025)

## Overview

A privacy-first webapp enabling GLP-1 agonist users (Mounjaro/Wegovy/Ozempic) to track midfacial volume changes over time using smartphone camera.

### Key Findings from Reference Paper
- 7% midfacial volume loss per 10kg weight loss on GLP-1 agonists
- Superficial fat pads: 11% decrease
- Deep fat pads: 7% decrease
- Correlation between weight loss and superficial volume loss (rho = 0.590)

### Target Users
- **Patients**: Self-track "Ozempic face" changes, predict outcomes
- **Medical Professionals**: Quick patient monitoring, supplement clinical assessments

## Technical Architecture

### Stack
- Vanilla JavaScript (ES6+)
- MediaPipe Face Mesh (468 facial landmarks)
- Chart.js for visualization
- IndexedDB for local storage
- TailwindCSS (CDN)

### Project Structure
```
src/
├── index.html
├── css/styles.css
├── js/
│   ├── app.js           # Main controller
│   ├── camera.js        # Camera access & capture
│   ├── faceMesh.js      # MediaPipe integration
│   ├── metrics.js       # Volume proxy calculations
│   ├── storage.js       # IndexedDB operations
│   ├── visualization.js # Chart rendering
│   └── utils.js         # Helpers
```

### Data Flow
1. User captures photo → Camera module
2. Face Mesh detects 468 landmarks → FaceMesh module
3. Extract midface metrics → Metrics module
4. Store with timestamp → Storage module (IndexedDB)
5. Render trend charts → Visualization module

## Measurement Methodology

### Midface Regions

| Region | Landmarks | Metric |
|--------|-----------|--------|
| Cheek Fullness | 50, 101, 205, 280 | Cheek convexity index |
| Temple Hollowing | 54, 103, 277, 332 | Temple depth ratio |
| Nasolabial Area | 98, 327, 205, 425 | Nasolabial fold depth |
| Overall Midface | Composite | Volume change proxy |

### Volume Proxy Algorithm
```javascript
// Cheek convexity: higher = fuller, lower = hollowing
CheekIndex = (cheek_landmark_z - nose_center_z) / face_width

// Normalized by inter-pupillary distance
NormalizedIndex = CheekIndex / interPupillaryDistance

// Change percentage
ChangePercent = (CurrentIndex - BaselineIndex) / BaselineIndex * 100
```

### Calibration Protocol
- Standardized capture: Front-facing, neutral expression
- Consistent lighting preferred
- Inter-pupillary distance as scale reference

### Accuracy Expectations
- Trend detection: Changes >5% measurable
- Qualitative tracking (not clinical-grade)

## User Interface

### Screens

1. **Capture Screen**
   - Live camera with face guide overlay
   - Alignment indicators
   - Capture button

2. **Dashboard Screen**
   - Trend chart (volume proxy over time)
   - Latest vs baseline comparison
   - Key metrics cards

3. **Detail Screen**
   - Photo comparison
   - Landmark visualization
   - Export options

### User Flow
```
Open App → Allow Camera → Capture Baseline → Track Over Time → View Trends
```

## Data Model

### IndexedDB Schema
```javascript
{
  measurements: {
    id: auto-increment,
    timestamp: Date,
    imageData: Blob, // captured photo
    landmarks: Array, // 468 points [x, y, z]
    metrics: {
      cheekIndex: Number,
      templeIndex: Number,
      nasolabialIndex: Number,
      overallIndex: Number
    },
    notes: String // optional
  },
  settings: {
    baselineId: Number, // reference measurement
    userName: String
  }
}
```

## Implementation Phases

### Phase 1: Core Infrastructure
- Project setup
- Camera access
- MediaPipe Face Mesh integration
- Basic landmark detection

### Phase 2: Metrics Engine
- Volume proxy calculations
- Calibration logic
- Change tracking

### Phase 3: Data Persistence
- IndexedDB setup
- CRUD operations
- Baseline management

### Phase 4: Visualization
- Trend charts
- Comparison views
- Metrics cards

### Phase 5: Polish
- UI refinement
- Error handling
- Mobile optimization

## Privacy & Security

- All data stored locally (IndexedDB)
- No server-side data transmission
- No user accounts required
- Export data only on user action
