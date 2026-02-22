const Metrics = {
  LANDMARKS: {
    leftCheek: [50, 101, 187, 205],
    rightCheek: [280, 330, 411, 425],
    leftTemple: [54, 103, 162, 172],
    rightTemple: [284, 332, 389, 397],
    leftNasolabial: [98, 121, 205, 206],
    rightNasolabial: [327, 350, 425, 426],
    noseTip: 1,
    leftEyeOuter: 33,
    rightEyeOuter: 263,
    leftEyeInner: 133,
    rightEyeInner: 362,
    forehead: 10,
    chin: 152
  },

  getLandmark(landmarks, index) {
    return landmarks[index];
  },

  getAveragePosition(landmarks, indices) {
    let x = 0, y = 0, z = 0;
    indices.forEach(i => {
      const lm = landmarks[i];
      x += lm.x;
      y += lm.y;
      z += lm.z || 0;
    });
    const n = indices.length;
    return { x: x / n, y: y / n, z: z / n };
  },

  getDistance(p1, p2) {
    return Math.sqrt(
      Math.pow(p1.x - p2.x, 2) +
      Math.pow(p1.y - p2.y, 2) +
      Math.pow((p1.z || 0) - (p2.z || 0), 2)
    );
  },

  toRadians(degrees) {
    return (degrees * Math.PI) / 180;
  },

  getPoseCorrectedLandmarks(landmarks, pose) {
    if (!pose || !Array.isArray(landmarks) || landmarks.length === 0) {
      return landmarks;
    }

    const yawRad = this.toRadians(-(pose.yaw || 0));
    const pitchRad = this.toRadians(-(pose.pitch || 0));
    const rollRad = this.toRadians(-(pose.roll || 0));

    const cy = Math.cos(yawRad);
    const sy = Math.sin(yawRad);
    const cp = Math.cos(pitchRad);
    const sp = Math.sin(pitchRad);
    const cr = Math.cos(rollRad);
    const sr = Math.sin(rollRad);

    const center = landmarks[this.LANDMARKS.noseTip] || landmarks[1] || landmarks[0];
    if (!center) return landmarks;

    return landmarks.map((point) => {
      const x = point.x - center.x;
      const y = point.y - center.y;
      const z = (point.z || 0) - (center.z || 0);

      // Apply inverse Tait-Bryan rotations in yaw -> pitch -> roll order.
      const yawX = x * cy + z * sy;
      const yawY = y;
      const yawZ = -x * sy + z * cy;

      const pitchX = yawX;
      const pitchY = yawY * cp - yawZ * sp;
      const pitchZ = yawY * sp + yawZ * cp;

      const rollX = pitchX * cr - pitchY * sr;
      const rollY = pitchX * sr + pitchY * cr;
      const rollZ = pitchZ;

      return {
        x: rollX + center.x,
        y: rollY + center.y,
        z: rollZ + (center.z || 0)
      };
    });
  },

  calculateInterPupillaryDistance(landmarks) {
    const leftPupil = this.getAveragePosition(landmarks, [468, 469, 470, 471]);
    const rightPupil = this.getAveragePosition(landmarks, [473, 474, 475, 476]);
    return this.getDistance(leftPupil, rightPupil);
  },

  calculateFaceWidth(landmarks) {
    const left = landmarks[234];
    const right = landmarks[454];
    return this.getDistance(left, right);
  },

  calculateCheekIndex(landmarks) {
    const noseCenter = landmarks[this.LANDMARKS.noseTip];
    const leftCheek = this.getAveragePosition(landmarks, this.LANDMARKS.leftCheek);
    const rightCheek = this.getAveragePosition(landmarks, this.LANDMARKS.rightCheek);
    
    const faceWidth = this.calculateFaceWidth(landmarks);
    const ipd = this.calculateInterPupillaryDistance(landmarks);
    
    const leftZ = (leftCheek.z - noseCenter.z) / ipd;
    const rightZ = (rightCheek.z - noseCenter.z) / ipd;
    
    const cheekWidth = this.getDistance(leftCheek, rightCheek) / ipd;
    
    return {
      left: leftZ * 1000,
      right: rightZ * 1000,
      width: cheekWidth,
      average: ((leftZ + rightZ) / 2) * 1000
    };
  },

  calculateTempleIndex(landmarks) {
    const leftTemple = this.getAveragePosition(landmarks, this.LANDMARKS.leftTemple);
    const rightTemple = this.getAveragePosition(landmarks, this.LANDMARKS.rightTemple);
    const forehead = landmarks[this.LANDMARKS.forehead];
    
    const ipd = this.calculateInterPupillaryDistance(landmarks);
    
    const templeWidth = this.getDistance(leftTemple, rightTemple) / ipd;
    const leftDepth = Math.abs(leftTemple.y - forehead.y) / ipd;
    const rightDepth = Math.abs(rightTemple.y - forehead.y) / ipd;
    
    return {
      width: templeWidth,
      leftDepth: leftDepth * 1000,
      rightDepth: rightDepth * 1000,
      average: ((leftDepth + rightDepth) / 2) * 1000
    };
  },

  calculateNasolabialIndex(landmarks) {
    const noseTip = landmarks[this.LANDMARKS.noseTip];
    const leftNL = this.getAveragePosition(landmarks, this.LANDMARKS.leftNasolabial);
    const rightNL = this.getAveragePosition(landmarks, this.LANDMARKS.rightNasolabial);
    
    const ipd = this.calculateInterPupillaryDistance(landmarks);
    
    const leftDist = this.getDistance(leftNL, noseTip) / ipd;
    const rightDist = this.getDistance(rightNL, noseTip) / ipd;
    
    return {
      left: leftDist * 100,
      right: rightDist * 100,
      average: ((leftDist + rightDist) / 2) * 100
    };
  },

  calculateAllMetrics(landmarks, pose = null) {
    const correctedLandmarks = this.getPoseCorrectedLandmarks(landmarks, pose);
    const cheek = this.calculateCheekIndex(correctedLandmarks);
    const temple = this.calculateTempleIndex(correctedLandmarks);
    const nasolabial = this.calculateNasolabialIndex(correctedLandmarks);
    
    const overallIndex = (
      cheek.average * 0.5 +
      temple.average * 0.3 +
      nasolabial.average * 0.2
    );
    
    return {
      cheek,
      temple,
      nasolabial,
      overallIndex,
      timestamp: Date.now()
    };
  },

  averageMetrics(metricSamples) {
    if (!Array.isArray(metricSamples) || metricSamples.length === 0) return null;

    const count = metricSamples.length;
    const avg = (getter) => {
      let total = 0;
      let validCount = 0;
      for (let i = 0; i < count; i++) {
        const sample = metricSamples[i];
        if (!sample || typeof sample !== 'object') return null;

        const value = getter(sample);
        if (!Number.isFinite(value)) return null;
        total += value;
        validCount += 1;
      }
      if (validCount !== count) return null;
      return total / validCount;
    };

    const cheekLeft = avg((m) => m?.cheek?.left);
    const cheekRight = avg((m) => m?.cheek?.right);
    const cheekWidth = avg((m) => m?.cheek?.width);
    const cheekAverage = avg((m) => m?.cheek?.average);
    const templeWidth = avg((m) => m?.temple?.width);
    const templeLeftDepth = avg((m) => m?.temple?.leftDepth);
    const templeRightDepth = avg((m) => m?.temple?.rightDepth);
    const templeAverage = avg((m) => m?.temple?.average);
    const nasolabialLeft = avg((m) => m?.nasolabial?.left);
    const nasolabialRight = avg((m) => m?.nasolabial?.right);
    const nasolabialAverage = avg((m) => m?.nasolabial?.average);
    const overallIndex = avg((m) => m?.overallIndex);

    if (
      cheekLeft === null ||
      cheekRight === null ||
      cheekWidth === null ||
      cheekAverage === null ||
      templeWidth === null ||
      templeLeftDepth === null ||
      templeRightDepth === null ||
      templeAverage === null ||
      nasolabialLeft === null ||
      nasolabialRight === null ||
      nasolabialAverage === null ||
      overallIndex === null
    ) {
      return null;
    }

    return {
      cheek: {
        left: cheekLeft,
        right: cheekRight,
        width: cheekWidth,
        average: cheekAverage
      },
      temple: {
        width: templeWidth,
        leftDepth: templeLeftDepth,
        rightDepth: templeRightDepth,
        average: templeAverage
      },
      nasolabial: {
        left: nasolabialLeft,
        right: nasolabialRight,
        average: nasolabialAverage
      },
      overallIndex,
      timestamp: Date.now()
    };
  },

  calculateChange(current, baseline) {
    if (!baseline || !current) return null;
    
    const calcPercentChange = (curr, base) => {
      if (base === 0) return 0;
      return ((curr - base) / Math.abs(base)) * 100;
    };
    
    return {
      cheek: calcPercentChange(current.cheek.average, baseline.cheek.average),
      temple: calcPercentChange(current.temple.average, baseline.temple.average),
      nasolabial: calcPercentChange(current.nasolabial.average, baseline.nasolabial.average),
      overall: calcPercentChange(current.overallIndex, baseline.overallIndex)
    };
  },

  MIDFACE_REGIONS: {
    upperCheek: {
      left: [116, 117, 118, 119, 120, 121, 187, 205, 36, 142],
      right: [345, 346, 347, 348, 349, 350, 411, 425, 266, 371]
    },
    lowerCheek: {
      left: [50, 101, 187, 205, 36, 142, 126, 217, 174, 196],
      right: [280, 330, 411, 425, 266, 371, 356, 437, 399, 420]
    },
    deepMalar: {
      left: [118, 119, 120, 121, 188, 114, 217, 174],
      right: [347, 348, 349, 350, 412, 339, 437, 399]
    },
    soof: {
      left: [98, 99, 100, 114, 188, 189, 190, 191, 192, 193],
      right: [327, 328, 329, 339, 412, 413, 414, 415, 416, 417]
    },
    infraorbital: {
      left: [98, 99, 100, 101, 102, 113, 225, 224, 223, 222],
      right: [327, 328, 329, 330, 331, 342, 445, 444, 443, 442]
    },
    nasolabial: {
      left: [98, 121, 205, 206, 216, 212, 202, 204, 200, 201],
      right: [327, 350, 425, 426, 436, 432, 422, 424, 420, 421]
    },
    zygomatic: {
      left: [50, 101, 118, 119, 120, 234, 93, 132],
      right: [280, 330, 347, 348, 349, 454, 323, 361]
    },
    boundaries: {
      superior: 10,
      inferior: 152,
      lateralLeft: 234,
      lateralRight: 454,
      medial: 1
    }
  },

  MIDFACE_POLYGONS: {
    leftUpperCheek: [116, 117, 118, 187, 205, 36, 142, 126, 217, 114, 116],
    leftLowerCheek: [50, 101, 187, 205, 36, 126, 217, 174, 196, 122, 50],
    rightUpperCheek: [345, 346, 347, 411, 425, 266, 371, 356, 437, 339, 345],
    rightLowerCheek: [280, 330, 411, 425, 266, 356, 437, 399, 420, 352, 280]
  },

  isPointInPolygon(point, polygon, landmarks) {
    let inside = false;
    const x = point.x;
    const y = point.y;
    
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = landmarks[polygon[i]].x;
      const yi = landmarks[polygon[i]].y;
      const xj = landmarks[polygon[j]].x;
      const yj = landmarks[polygon[j]].y;
      
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
        inside = !inside;
      }
    }
    return inside;
  },

  estimateRegionArea(landmarks, polygonIndices) {
    let area = 0;
    const n = polygonIndices.length;
    
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const xi = landmarks[polygonIndices[i]].x;
      const yi = landmarks[polygonIndices[i]].y;
      const xj = landmarks[polygonIndices[j]].x;
      const yj = landmarks[polygonIndices[j]].y;
      
      area += xi * yj;
      area -= xj * yi;
    }
    
    return Math.abs(area / 2);
  },

  calculateRegionVolume(landmarks, regionIndices, referencePoint = 1) {
    const reference = landmarks[referencePoint];
    let totalDepth = 0;
    
    regionIndices.forEach(idx => {
      const point = landmarks[idx];
      const relativeDepth = point.z - reference.z;
      totalDepth += relativeDepth;
    });
    
    const avgDepth = totalDepth / regionIndices.length;
    const areaEstimate = this.estimateRegionArea(landmarks, regionIndices);
    const volumeScore = avgDepth * areaEstimate * 1000;
    
    return {
      avgDepth: avgDepth * 1000,
      areaEstimate,
      volumeScore,
      pointCount: regionIndices.length
    };
  },

  mapToMerzScale(volumeScore, thresholds) {
    if (volumeScore < thresholds[0]) return 4;
    if (volumeScore < thresholds[1]) return 3;
    if (volumeScore < thresholds[2]) return 2;
    if (volumeScore < thresholds[3]) return 1;
    return 0;
  },

  MERZ_THRESHOLDS: {
    upper: [-50, -20, 0, 20],
    lower: [-60, -30, 0, 30],
    soof: [-40, -15, 0, 15],
    nasolabial: [-30, -10, 0, 10]
  },

  calculateMidfaceVolumeLoss(landmarks) {
    const results = {};
    const regions = ['upperCheek', 'lowerCheek', 'deepMalar', 'soof', 'infraorbital', 'nasolabial', 'zygomatic'];
    
    regions.forEach(region => {
      const regionData = this.MIDFACE_REGIONS[region];
      if (!regionData || !regionData.left) return;
      
      const leftVol = this.calculateRegionVolume(landmarks, regionData.left);
      const rightVol = this.calculateRegionVolume(landmarks, regionData.right);
      
      const thresholdKey = region.includes('upper') ? 'upper' : 
                           region.includes('lower') ? 'lower' :
                           region === 'soof' ? 'soof' :
                           region === 'nasolabial' ? 'nasolabial' : 'upper';
      
      const thresholds = this.MERZ_THRESHOLDS[thresholdKey] || this.MERZ_THRESHOLDS.upper;
      
      results[region] = {
        left: leftVol,
        right: rightVol,
        asymmetry: Math.abs(leftVol.volumeScore - rightVol.volumeScore),
        average: (leftVol.volumeScore + rightVol.volumeScore) / 2,
        merzScoreLeft: this.mapToMerzScale(leftVol.volumeScore, thresholds),
        merzScoreRight: this.mapToMerzScale(rightVol.volumeScore, thresholds),
        merzScoreAverage: this.mapToMerzScale((leftVol.volumeScore + rightVol.volumeScore) / 2, thresholds)
      };
    });
    
    return results;
  },

  calculateMerzOverallScore(landmarks) {
    const midfaceData = this.calculateMidfaceVolumeLoss(landmarks);
    
    const upperCheek = midfaceData.upperCheek?.merzScoreAverage || 0;
    const lowerCheek = midfaceData.lowerCheek?.merzScoreAverage || 0;
    const soof = midfaceData.soof?.merzScoreAverage || 0;
    const infraorbital = midfaceData.infraorbital?.merzScoreAverage || 0;
    
    const overall = (upperCheek * 0.3 + lowerCheek * 0.3 + soof * 0.2 + infraorbital * 0.2);
    
    return {
      upperCheekScore: upperCheek,
      lowerCheekScore: lowerCheek,
      soofScore: soof,
      infraorbitalScore: infraorbital,
      overallScore: Math.round(overall * 10) / 10,
      severity: overall >= 3 ? 'severe' : overall >= 2 ? 'moderate' : overall >= 1 ? 'mild' : 'none'
    };
  },

  generateVolumeHeatmap(landmarks) {
    const heatmap = new Array(468).fill(0);
    const reference = landmarks[1];
    
    for (let i = 0; i < 468; i++) {
      const point = landmarks[i];
      heatmap[i] = (point.z - reference.z) * 1000;
    }
    
    return heatmap;
  },

  calculateAllMidfaceMetrics(landmarks, pose = null) {
    const correctedLandmarks = this.getPoseCorrectedLandmarks(landmarks, pose);
    const basicMetrics = this.calculateAllMetrics(correctedLandmarks);
    const midfaceVolume = this.calculateMidfaceVolumeLoss(correctedLandmarks);
    const merzScore = this.calculateMerzOverallScore(correctedLandmarks);
    const heatmap = this.generateVolumeHeatmap(correctedLandmarks);
    
    return {
      ...basicMetrics,
      midfaceVolume,
      merzScore,
      heatmap,
      timestamp: Date.now()
    };
  }
};
