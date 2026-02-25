const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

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
  await run('App.getComputeStats exposes backend and fallback count', async () => {
    const context = loadApp();
    const stats = context.App.getComputeStats();

    assert.strictEqual(typeof context.App.getComputeStats, 'function');
    assert.strictEqual(stats.backend, 'none');
    assert.strictEqual(stats.fallbackCount, 0);
  });

  await run('App.initComputeBackend counts init fallback from webgpu to cpu', async () => {
    const context = loadApp({
      Storage: {
        getSetting: async () => 'webgpu'
      },
      ComputeBackendFactory: {
        create: ({ backend } = {}) => ({
          name: backend,
          init: async () => {
            if (backend === 'webgpu') {
              throw new Error('webgpu init failed');
            }
            return true;
          },
          run: async () => ({ overallIndex: 1, backend })
        })
      }
    });

    await context.App.initComputeBackend();
    const stats = context.App.getComputeStats();

    assert.strictEqual(stats.backend, 'cpu');
    assert.strictEqual(stats.fallbackCount, 1);
    assert.strictEqual(stats.lastFallbackReason, 'init');
  });

  await run('App.initComputeBackend counts factory internal init fallback from webgpu to cpu', async () => {
    const requestedBackends = [];
    const context = loadApp({
      Storage: {
        getSetting: async () => 'webgpu'
      },
      ComputeBackendFactory: {
        createWithInit: async ({ backend } = {}) => {
          requestedBackends.push(backend);
          return {
            name: 'cpu',
            isAvailable: async () => true,
            run: async () => ({ overallIndex: 1, backend: 'cpu' })
          };
        }
      }
    });

    await context.App.initComputeBackend();
    const stats = context.App.getComputeStats();

    assert.deepStrictEqual(requestedBackends, ['webgpu']);
    assert.strictEqual(stats.backend, 'cpu');
    assert.strictEqual(stats.fallbackCount, 1);
    assert.strictEqual(stats.lastFallbackReason, 'init');
  });

  await run('App.initComputeBackend treats unavailable webgpu init as fallback event', async () => {
    const requestedBackends = [];
    const context = loadApp({
      Storage: {
        getSetting: async () => 'webgpu'
      },
      ComputeBackendFactory: {
        create: ({ backend } = {}) => {
          requestedBackends.push(backend);
          if (backend === 'webgpu') {
            return null;
          }

          return {
            name: 'cpu',
            init: async () => true,
            run: async () => ({ overallIndex: 1, backend: 'cpu' })
          };
        }
      }
    });

    await context.App.initComputeBackend();
    const stats = context.App.getComputeStats();

    assert.deepStrictEqual(requestedBackends, ['webgpu', 'cpu']);
    assert.strictEqual(stats.backend, 'cpu');
    assert.strictEqual(stats.fallbackCount, 1);
    assert.strictEqual(stats.lastFallbackReason, 'init');
  });

  await run('App.computeMetrics increments fallback count on runtime fallback', async () => {
    const context = loadApp({
      ComputeBackendFactory: {
        create: ({ backend } = {}) => ({
          name: backend,
          init: async () => true,
          run: async () => ({ overallIndex: 1, backend: 'cpu' })
        })
      }
    });

    context.App.computeBackend = {
      name: 'webgpu',
      run: async () => {
        throw new Error('runtime webgpu failure');
      }
    };

    const result = await context.App.computeMetrics([{ x: 0.1, y: 0.2, z: 0.3 }], { yaw: 0, pitch: 0, roll: 0 });
    const stats = context.App.getComputeStats();

    assert.ok(result && typeof result === 'object');
    assert.strictEqual(result.backend, 'cpu');
    assert.strictEqual(stats.backend, 'cpu');
    assert.strictEqual(stats.fallbackCount, 1);
    assert.strictEqual(stats.lastFallbackReason, 'runtime');
  });

  await run('App.updateComputeStatsUI writes readonly indicator values', async () => {
    const backendNode = { textContent: '' };
    const fallbackNode = { textContent: '' };

    const context = loadApp({
      document: {
        addEventListener: () => {},
        getElementById: (id) => {
          if (id === 'computeBackendValue') return backendNode;
          if (id === 'computeFallbackCountValue') return fallbackNode;
          return null;
        }
      }
    });

    context.App.computeBackend = { name: 'cpu' };
    context.App.computeFallbackCount = 3;
    context.App.cacheElements();
    context.App.updateComputeStatsUI();

    assert.strictEqual(backendNode.textContent, 'cpu');
    assert.strictEqual(fallbackNode.textContent, '3');
  });
}

main().catch((error) => {
  console.error('FAIL: backend-observability test runner crashed');
  console.error(error.message);
  process.exitCode = 1;
});
