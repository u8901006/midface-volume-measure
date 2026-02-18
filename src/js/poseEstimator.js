const PoseEstimator = {
  TOLERANCE: {
    yaw: 10,
    pitch: 10,
    roll: 10
  },

  MODEL_POINTS: {
    noseTip: 1,
    chin: 152,
    leftEyeOuter: 33,
    rightEyeOuter: 263,
    leftMouth: 61,
    rightMouth: 291,
    forehead: 10,
    leftCheek: 234,
    rightCheek: 454
  },

  CANONICAL_MODEL: {
    noseTip: { x: 0, y: 0, z: 0 },
    chin: { x: 0, y: 0.1, z: -0.05 },
    leftEyeOuter: { x: -0.04, y: -0.02, z: 0.02 },
    rightEyeOuter: { x: 0.04, y: -0.02, z: 0.02 },
    leftMouth: { x: -0.025, y: 0.03, z: 0.01 },
    rightMouth: { x: 0.025, y: 0.03, z: 0.01 }
  },

  getLandmark3D(landmarks, index) {
    const lm = landmarks[index];
    return {
      x: lm.x - 0.5,
      y: lm.y - 0.5,
      z: lm.z || 0
    };
  },

  calculateYaw(landmarks) {
    const leftCheek = this.getLandmark3D(landmarks, this.MODEL_POINTS.leftCheek);
    const rightCheek = this.getLandmark3D(landmarks, this.MODEL_POINTS.rightCheek);
    const noseTip = this.getLandmark3D(landmarks, this.MODEL_POINTS.noseTip);

    const faceWidth = Math.abs(rightCheek.x - leftCheek.x);
    const centerX = (leftCheek.x + rightCheek.x) / 2;
    const noseOffset = noseTip.x - centerX;
    
    const yawDeg = (noseOffset / (faceWidth / 2)) * 60;
    
    return Math.max(-90, Math.min(90, yawDeg));
  },

  calculatePitch(landmarks) {
    const noseTip = this.getLandmark3D(landmarks, this.MODEL_POINTS.noseTip);
    const forehead = this.getLandmark3D(landmarks, this.MODEL_POINTS.forehead);
    const chin = this.getLandmark3D(landmarks, this.MODEL_POINTS.chin);

    const faceHeight = chin.y - forehead.y;
    const noseRelativePos = (noseTip.y - forehead.y) / faceHeight;

    const expectedNosePos = 0.55;
    const pitchDeg = (noseRelativePos - expectedNosePos) * 150;

    return Math.max(-60, Math.min(60, pitchDeg));
  },

  calculateRoll(landmarks) {
    const leftEye = this.getLandmark3D(landmarks, this.MODEL_POINTS.leftEyeOuter);
    const rightEye = this.getLandmark3D(landmarks, this.MODEL_POINTS.rightEyeOuter);

    const dy = rightEye.y - leftEye.y;
    const dx = rightEye.x - leftEye.x;

    const rollDeg = Math.atan2(dy, dx) * (180 / Math.PI);

    return rollDeg;
  },

  calculatePose(landmarks) {
    if (!landmarks || landmarks.length === 0) {
      return null;
    }

    const yaw = this.calculateYaw(landmarks);
    const pitch = this.calculatePitch(landmarks);
    const roll = this.calculateRoll(landmarks);

    return {
      yaw,
      pitch,
      roll,
      isGoodPosition: this.isPoseAcceptable(yaw, pitch, roll)
    };
  },

  isPoseAcceptable(yaw, pitch, roll) {
    return Math.abs(yaw) <= this.TOLERANCE.yaw &&
           Math.abs(pitch) <= this.TOLERANCE.pitch &&
           Math.abs(roll) <= this.TOLERANCE.roll;
  },

  getPoseStatus(pose) {
    if (!pose) return { yaw: 'unknown', pitch: 'unknown', roll: 'unknown', overall: false };

    return {
      yaw: Math.abs(pose.yaw) <= this.TOLERANCE.yaw ? 'ok' : 'adjust',
      pitch: Math.abs(pose.pitch) <= this.TOLERANCE.pitch ? 'ok' : 'adjust',
      roll: Math.abs(pose.roll) <= this.TOLERANCE.roll ? 'ok' : 'adjust',
      overall: pose.isGoodPosition
    };
  },

  getAdjustmentHint(pose) {
    if (!pose) return 'Position face in guide';

    const hints = [];
    
    if (pose.yaw > this.TOLERANCE.yaw) hints.push('Turn left');
    else if (pose.yaw < -this.TOLERANCE.yaw) hints.push('Turn right');
    
    if (pose.pitch > this.TOLERANCE.pitch) hints.push('Tilt up');
    else if (pose.pitch < -this.TOLERANCE.pitch) hints.push('Tilt down');
    
    if (pose.roll > this.TOLERANCE.roll) hints.push('Rotate left');
    else if (pose.roll < -this.TOLERANCE.roll) hints.push('Rotate right');

    return hints.length > 0 ? hints.join(', ') : 'Hold steady';
  },

  setTolerance(yaw, pitch, roll) {
    if (yaw !== undefined) this.TOLERANCE.yaw = yaw;
    if (pitch !== undefined) this.TOLERANCE.pitch = pitch;
    if (roll !== undefined) this.TOLERANCE.roll = roll;
  }
};
