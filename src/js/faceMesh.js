const FaceMeshModule = {
  faceMesh: null,
  isReady: false,
  currentLandmarks: null,
  currentPose: null,
  onReady: null,
  onLandmarksDetected: null,
  onPoseDetected: null,

  async init() {
    this.faceMesh = new FaceMesh({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4/${file}`
    });

    this.faceMesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    this.faceMesh.onResults((results) => this.handleResults(results));

    return new Promise((resolve) => {
      this.faceMesh.initialize().then(() => {
        this.isReady = true;
        if (this.onReady) this.onReady();
        resolve();
      });
    });
  },

  handleResults(results) {
    if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
      this.currentLandmarks = results.multiFaceLandmarks[0];
      this.currentPose = PoseEstimator.calculatePose(this.currentLandmarks);
      
      if (this.onLandmarksDetected) {
        this.onLandmarksDetected(this.currentLandmarks);
      }
      if (this.onPoseDetected) {
        this.onPoseDetected(this.currentPose);
      }
    } else {
      this.currentLandmarks = null;
      this.currentPose = null;
      if (this.onLandmarksDetected) {
        this.onLandmarksDetected(null);
      }
      if (this.onPoseDetected) {
        this.onPoseDetected(null);
      }
    }
  },

  async processFrame(videoElement) {
    if (!this.isReady) return null;
    await this.faceMesh.send({ image: videoElement });
    return this.currentLandmarks;
  },

  getCurrentLandmarks() {
    return this.currentLandmarks;
  },

  hasFaceDetected() {
    return this.currentLandmarks !== null;
  },

  getCurrentPose() {
    return this.currentPose;
  },

  isPoseGood() {
    return this.currentPose && this.currentPose.isGoodPosition;
  },

  drawLandmarks(canvas, landmarks) {
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    
    ctx.clearRect(0, 0, width, height);

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#10b981';

    const faceOval = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10];
    
    ctx.beginPath();
    for (let i = 0; i < faceOval.length; i++) {
      const idx = faceOval[i];
      const x = landmarks[idx].x * width;
      const y = landmarks[idx].y * height;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const keyPoints = [
      ...Metrics.LANDMARKS.leftCheek,
      ...Metrics.LANDMARKS.rightCheek,
      ...Metrics.LANDMARKS.leftTemple,
      ...Metrics.LANDMARKS.rightTemple,
      Metrics.LANDMARKS.noseTip
    ];

    keyPoints.forEach(idx => {
      const x = landmarks[idx].x * width;
      const y = landmarks[idx].y * height;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 2 * Math.PI);
      ctx.fill();
    });
  },

  drawRegionMask(ctx, landmarks, polygonIndices, color = 'rgba(16, 185, 129, 0.3)', strokeColor = null) {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    
    ctx.beginPath();
    ctx.fillStyle = color;
    if (strokeColor) ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1;
    
    polygonIndices.forEach((idx, i) => {
      const x = landmarks[idx].x * width;
      const y = landmarks[idx].y * height;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    
    ctx.closePath();
    ctx.fill();
    if (strokeColor) ctx.stroke();
  },

  drawMidfaceRegions(canvas, landmarks, options = {}) {
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    
    if (options.clear !== false) {
      ctx.clearRect(0, 0, width, height);
    }
    
    const regions = [
      { name: 'upperCheek', leftPoly: Metrics.MIDFACE_POLYGONS.leftUpperCheek, rightPoly: Metrics.MIDFACE_POLYGONS.rightUpperCheek, color: 'rgba(59, 130, 246, 0.25)', stroke: '#3b82f6' },
      { name: 'lowerCheek', leftPoly: Metrics.MIDFACE_POLYGONS.leftLowerCheek, rightPoly: Metrics.MIDFACE_POLYGONS.rightLowerCheek, color: 'rgba(245, 158, 11, 0.25)', stroke: '#f59e0b' },
      { name: 'soof', leftPoly: Metrics.MIDFACE_REGIONS.soof.left, rightPoly: Metrics.MIDFACE_REGIONS.soof.right, color: 'rgba(16, 185, 129, 0.25)', stroke: '#10b981' },
      { name: 'nasolabial', leftPoly: Metrics.MIDFACE_REGIONS.nasolabial.left, rightPoly: Metrics.MIDFACE_REGIONS.nasolabial.right, color: 'rgba(239, 68, 68, 0.2)', stroke: '#ef4444' }
    ];
    
    regions.forEach(region => {
      if (region.leftPoly) {
        this.drawRegionMask(ctx, landmarks, region.leftPoly, region.color, options.showBorders ? region.stroke : null);
      }
      if (region.rightPoly) {
        this.drawRegionMask(ctx, landmarks, region.rightPoly, region.color, options.showBorders ? region.stroke : null);
      }
    });
    
    if (options.showLabels) {
      this.drawRegionLabels(ctx, landmarks);
    }
  },

  drawRegionLabels(ctx, landmarks) {
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    
    ctx.font = '10px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    
    const labels = [
      { region: 'upperCheek', text: 'Upper Cheek', centerIndices: [118, 119] },
      { region: 'lowerCheek', text: 'Lower Cheek', centerIndices: [50, 101] },
      { region: 'soof', text: 'SOOF', centerIndices: [188, 189] },
      { region: 'nasolabial', text: 'NL Fold', centerIndices: [205, 206] }
    ];
    
    labels.forEach(label => {
      const regionData = Metrics.MIDFACE_REGIONS[label.region];
      if (!regionData) return;
      
      ['left', 'right'].forEach(side => {
        const indices = regionData[side];
        if (!indices || indices.length === 0) return;
        
        let cx = 0, cy = 0;
        const sampleIndices = indices.slice(0, 3);
        sampleIndices.forEach(idx => {
          cx += landmarks[idx].x;
          cy += landmarks[idx].y;
        });
        cx = (cx / sampleIndices.length) * width;
        cy = (cy / sampleIndices.length) * height;
        
        ctx.fillText(label.text, cx, cy);
      });
    });
  },

  drawVolumeHeatmap(canvas, landmarks, heatmap) {
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    
    ctx.clearRect(0, 0, width, height);
    
    const minZ = Math.min(...heatmap);
    const maxZ = Math.max(...heatmap);
    const range = maxZ - minZ || 1;
    
    for (let i = 0; i < 468; i++) {
      const point = landmarks[i];
      const x = point.x * width;
      const y = point.y * height;
      
      const normalized = (heatmap[i] - minZ) / range;
      const hue = (1 - normalized) * 240;
      
      ctx.fillStyle = `hsla(${hue}, 80%, 50%, 0.6)`;
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, 2 * Math.PI);
      ctx.fill();
    }
  },

  drawMidfaceAnalysis(canvas, landmarks, showHeatmap = false) {
    let landmarksForOverlay = landmarks;

    if (showHeatmap) {
      const pose = PoseEstimator.calculatePose(landmarks);
      const correctedLandmarks = Metrics.getPoseCorrectedLandmarks(landmarks, pose);
      const heatmap = Metrics.generateVolumeHeatmap(correctedLandmarks);
      this.drawVolumeHeatmap(canvas, correctedLandmarks, heatmap);
      landmarksForOverlay = correctedLandmarks;
    } else {
      this.drawMidfaceRegions(canvas, landmarks, { showBorders: true, clear: true });
    }
    
    this.drawLandmarks(canvas, landmarksForOverlay);
  },

  getMidfaceMetricsWithVisualization(landmarks) {
    const pose = PoseEstimator.calculatePose(landmarks);
    const correctedLandmarks = Metrics.getPoseCorrectedLandmarks(landmarks, pose);
    const midfaceVolume = Metrics.calculateMidfaceVolumeLoss(correctedLandmarks);
    const merzScore = Metrics.calculateMerzOverallScore(correctedLandmarks);
    const heatmap = Metrics.generateVolumeHeatmap(correctedLandmarks);
    
    return {
      regions: midfaceVolume,
      merzScore,
      heatmap,
      summary: {
        upperCheek: midfaceVolume.upperCheek?.average || 0,
        lowerCheek: midfaceVolume.lowerCheek?.average || 0,
        overallMerz: merzScore.overallScore,
        severity: merzScore.severity
      }
    };
  }
};
