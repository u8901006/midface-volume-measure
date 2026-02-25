const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadComparator() {
  const comparePath = path.join(__dirname, '..', 'src', 'js', 'compute', 'compare.js');
  const code = fs.readFileSync(comparePath, 'utf8');
  const context = { console, Math };
  vm.createContext(context);
  vm.runInContext(`${code}\nthis.MetricShadowCompare = MetricShadowCompare;`, context);
  return context.MetricShadowCompare;
}

function loadApp(contextOverrides = {}) {
  const appPath = path.join(__dirname, '..', 'src', 'js', 'app.js');
  const code = fs.readFileSync(appPath, 'utf8');

  const context = {
    console,
    Promise,
    Date,
    Math,
    setTimeout,
    clearTimeout,
    document: {
      addEventListener: () => {},
      getElementById: () => null
    },
    ...contextOverrides
  };

  vm.createContext(context);
  vm.runInContext(`${code}\nthis.App = App;`, context);
  return context;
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

async function main() {
  await run('MetricShadowCompare.withinTolerance accepts close cpu/gpu metrics', async () => {
    const compare = loadComparator();
    const cpuMetrics = {
      cheek: { left: 10, right: 11, width: 1.2, average: 10.5 },
      temple: { width: 1.1, leftDepth: 4.2, rightDepth: 4.4, average: 4.3 },
      nasolabial: { left: 2.1, right: 2.2, average: 2.15 },
      overallIndex: 6.7
    };
    const gpuMetrics = {
      cheek: { left: 10.02, right: 11.01, width: 1.21, average: 10.51 },
      temple: { width: 1.09, leftDepth: 4.18, rightDepth: 4.43, average: 4.31 },
      nasolabial: { left: 2.09, right: 2.21, average: 2.16 },
      overallIndex: 6.71
    };

    assert.strictEqual(compare.withinTolerance(cpuMetrics, gpuMetrics), true);
  });

  await run('MetricShadowCompare.withinTolerance rejects drift outside tolerance', async () => {
    const compare = loadComparator();
    const cpuMetrics = {
      cheek: { left: 10, right: 11, width: 1.2, average: 10.5 },
      temple: { width: 1.1, leftDepth: 4.2, rightDepth: 4.4, average: 4.3 },
      nasolabial: { left: 2.1, right: 2.2, average: 2.15 },
      overallIndex: 6.7
    };
    const gpuMetrics = {
      cheek: { left: 13, right: 11, width: 1.2, average: 12 },
      temple: { width: 1.1, leftDepth: 4.2, rightDepth: 4.4, average: 4.3 },
      nasolabial: { left: 2.1, right: 2.2, average: 2.15 },
      overallIndex: 8.2
    };

    assert.strictEqual(compare.withinTolerance(cpuMetrics, gpuMetrics), false);
  });

  await run('App.computeMetrics samples and falls back to cpu on shadow mismatch', async () => {
    const requestedBackends = [];
    const compare = loadComparator();
    const cpuMetrics = {
      cheek: { left: 10, right: 10, width: 1, average: 10 },
      temple: { width: 1, leftDepth: 5, rightDepth: 5, average: 5 },
      nasolabial: { left: 2, right: 2, average: 2 },
      overallIndex: 7
    };
    const gpuMetrics = {
      cheek: { left: 25, right: 25, width: 1, average: 25 },
      temple: { width: 1, leftDepth: 5, rightDepth: 5, average: 5 },
      nasolabial: { left: 2, right: 2, average: 2 },
      overallIndex: 20,
      backend: 'webgpu'
    };

    const context = loadApp({
      MetricShadowCompare: compare,
      Metrics: {
        calculateAllMetrics: () => cpuMetrics
      },
      ComputeBackendFactory: {
        create: ({ backend } = {}) => {
          requestedBackends.push(backend);
          if (backend !== 'cpu') {
            throw new Error('unexpected backend request');
          }

          return {
            name: 'cpu',
            isAvailable: () => true,
            init: async () => true,
            run: async () => ({ ...cpuMetrics, backend: 'cpu' })
          };
        }
      }
    });

    context.App.computeBackend = {
      name: 'webgpu',
      run: async () => gpuMetrics
    };
    context.App.METRIC_SHADOW_COMPARE_INTERVAL = 2;
    context.App.metricComputeCount = 0;

    const first = await context.App.computeMetrics([{ x: 0, y: 0, z: 0 }], { yaw: 0, pitch: 0, roll: 0 });
    const second = await context.App.computeMetrics([{ x: 0, y: 0, z: 0 }], { yaw: 0, pitch: 0, roll: 0 });

    assert.strictEqual(first.backend, 'webgpu');
    assert.strictEqual(second.backend, 'cpu');
    assert.strictEqual(context.App.computeBackend.name, 'cpu');
    assert.deepStrictEqual(requestedBackends, ['cpu']);
  });
}

main().catch((error) => {
  console.error('FAIL: metric-shadow-compare test runner crashed');
  console.error(error.message);
  process.exitCode = 1;
});
