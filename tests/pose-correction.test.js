const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadMetrics() {
  const metricsPath = path.join(__dirname, '..', 'src', 'js', 'metrics.js');
  const code = fs.readFileSync(metricsPath, 'utf8');
  const context = { console, Math, Date };
  vm.createContext(context);
  vm.runInContext(`${code}\nthis.Metrics = Metrics;`, context);
  return context.Metrics;
}

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

function rotateForward(landmarks, pose) {
  const yawRad = toRadians(pose.yaw || 0);
  const pitchRad = toRadians(pose.pitch || 0);
  const rollRad = toRadians(pose.roll || 0);

  const cy = Math.cos(yawRad);
  const sy = Math.sin(yawRad);
  const cp = Math.cos(pitchRad);
  const sp = Math.sin(pitchRad);
  const cr = Math.cos(rollRad);
  const sr = Math.sin(rollRad);

  const center = landmarks[1];

  return landmarks.map((point) => {
    const x = point.x - center.x;
    const y = point.y - center.y;
    const z = point.z - center.z;

    const rollX = x * cr - y * sr;
    const rollY = x * sr + y * cr;
    const rollZ = z;

    const pitchX = rollX;
    const pitchY = rollY * cp - rollZ * sp;
    const pitchZ = rollY * sp + rollZ * cp;

    const yawX = pitchX * cy + pitchZ * sy;
    const yawY = pitchY;
    const yawZ = -pitchX * sy + pitchZ * cy;

    return {
      x: yawX + center.x,
      y: yawY + center.y,
      z: yawZ + center.z
    };
  });
}

function assertApprox(actual, expected, epsilon = 1e-9, message = 'value mismatch') {
  if (Math.abs(actual - expected) > epsilon) {
    throw new Error(`${message}: expected ${expected}, got ${actual}`);
  }
}

function runTests() {
  const Metrics = loadMetrics();

  const baseLandmarks = [
    { x: 0.45, y: 0.42, z: -0.02 },
    { x: 0.50, y: 0.50, z: 0.00 },
    { x: 0.56, y: 0.41, z: 0.01 },
    { x: 0.52, y: 0.61, z: -0.01 },
    { x: 0.47, y: 0.58, z: -0.03 }
  ];

  const pose = { yaw: 4, pitch: -3, roll: 2 };
  const rotated = rotateForward(baseLandmarks, pose);
  const corrected = Metrics.getPoseCorrectedLandmarks(rotated, pose);

  for (let i = 0; i < baseLandmarks.length; i++) {
    assertApprox(corrected[i].x, baseLandmarks[i].x, 1e-8, `point ${i} x`);
    assertApprox(corrected[i].y, baseLandmarks[i].y, 1e-8, `point ${i} y`);
    assertApprox(corrected[i].z, baseLandmarks[i].z, 1e-8, `point ${i} z`);
  }

  const passthrough = Metrics.getPoseCorrectedLandmarks(baseLandmarks, null);
  if (passthrough !== baseLandmarks) {
    throw new Error('Expected passthrough when pose is null');
  }

  const snapshotA = {
    cheek: { left: 1, right: 2, width: 3, average: 4 },
    temple: { width: 5, leftDepth: 6, rightDepth: 7, average: 8 },
    nasolabial: { left: 9, right: 10, average: 11 },
    overallIndex: 12
  };
  const snapshotB = {
    cheek: { left: 2, right: 3, width: 4, average: 5 },
    temple: { width: 6, leftDepth: 7, rightDepth: 8, average: 9 },
    nasolabial: { left: 10, right: 11, average: 12 },
    overallIndex: 13
  };
  const snapshotC = {
    cheek: { left: 3, right: 4, width: 5, average: 6 },
    temple: { width: 7, leftDepth: 8, rightDepth: 9, average: 10 },
    nasolabial: { left: 11, right: 12, average: 13 },
    overallIndex: 14
  };

  const averaged = Metrics.averageMetrics([snapshotA, snapshotB, snapshotC]);
  assertApprox(averaged.cheek.left, 2, 1e-12, 'average cheek.left');
  assertApprox(averaged.temple.average, 9, 1e-12, 'average temple.average');
  assertApprox(averaged.nasolabial.right, 11, 1e-12, 'average nasolabial.right');
  assertApprox(averaged.overallIndex, 13, 1e-12, 'average overallIndex');

  const invalidAverage = Metrics.averageMetrics([
    snapshotA,
    { ...snapshotB, overallIndex: Number.POSITIVE_INFINITY },
    snapshotC
  ]);
  if (invalidAverage !== null) {
    throw new Error('Expected null when averaging invalid metric sample');
  }

  console.log('PASS: inverse pose correction restores landmarks');
  console.log('PASS: null pose returns original landmarks');
  console.log('PASS: averageMetrics returns deterministic averages');
  console.log('PASS: averageMetrics rejects invalid samples');
}

runTests();
