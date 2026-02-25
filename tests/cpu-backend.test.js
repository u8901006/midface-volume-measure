const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadCpuBackendAndMetrics() {
  const metricsPath = path.join(__dirname, '..', 'src', 'js', 'metrics.js');
  const backendPath = path.join(__dirname, '..', 'src', 'js', 'compute', 'cpu-backend.js');
  const metricsCode = fs.readFileSync(metricsPath, 'utf8');
  const backendCode = fs.readFileSync(backendPath, 'utf8');

  const context = { console, Math, Date };
  vm.createContext(context);
  vm.runInContext(`${metricsCode}\nthis.Metrics = Metrics;`, context);
  vm.runInContext(`${backendCode}\nthis.CpuBackend = CpuBackend;`, context);

  return {
    CpuBackend: context.CpuBackend,
    Metrics: context.Metrics
  };
}

function buildLandmarks(count = 477) {
  const landmarks = [];
  for (let i = 0; i < count; i++) {
    landmarks.push({
      x: 0.2 + (i % 41) * 0.003,
      y: 0.3 + (i % 37) * 0.002,
      z: -0.02 + (i % 29) * 0.001
    });
  }
  return landmarks;
}

async function run(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
  } catch (error) {
    console.error(`FAIL: ${name}`);
    console.error(error.message);
    process.exitCode = 1;
  }
}

run('CpuBackend exposes cpu identity and availability', async () => {
  const { CpuBackend } = loadCpuBackendAndMetrics();
  const backend = new CpuBackend();

  assert.strictEqual(backend.name, 'cpu');
  assert.strictEqual(backend.isAvailable(), true);
  assert.strictEqual(await backend.init(), true);
});

run('CpuBackend computes metrics with finite overallIndex', async () => {
  const { CpuBackend, Metrics } = loadCpuBackendAndMetrics();
  const backend = new CpuBackend(Metrics);
  const landmarks = buildLandmarks();
  const result = await backend.run({ landmarks, pose: { yaw: 0, pitch: 0, roll: 0 } });

  assert.ok(result && typeof result === 'object');
  assert.strictEqual(result.backend, 'cpu');
  assert.strictEqual(Number.isFinite(result.overallIndex), true);
});
