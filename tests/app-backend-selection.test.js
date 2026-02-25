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

run('App.initComputeBackend exists', async () => {
  const context = loadApp();
  assert.strictEqual(typeof context.App.initComputeBackend, 'function');
});

run('App.initComputeBackend sets App.computeBackend', async () => {
  let selectedBackend = null;
  const context = loadApp({
    Storage: {
      getSetting: async () => undefined
    },
    ComputeBackendFactory: {
      create: ({ backend } = {}) => {
        selectedBackend = backend;
        return {
          name: backend,
          isAvailable: () => true,
          init: async () => true,
          run: async () => ({ overallIndex: 1 })
        };
      }
    }
  });

  await context.App.initComputeBackend();

  assert.strictEqual(selectedBackend, 'cpu');
  assert.ok(context.App.computeBackend);
  assert.strictEqual(context.App.computeBackend.name, 'cpu');
});

run('App.initComputeBackend falls back to cpu when webgpu init fails', async () => {
  const requestedBackends = [];
  const context = loadApp({
    Storage: {
      getSetting: async () => 'webgpu'
    },
    ComputeBackendFactory: {
      create: ({ backend } = {}) => {
        requestedBackends.push(backend);
        return {
          name: backend,
          isAvailable: () => true,
          init: async () => {
            if (backend === 'webgpu') {
              throw new Error('WebGPU init failed');
            }
            return true;
          },
          run: async () => ({ overallIndex: 1 })
        };
      }
    }
  });

  await context.App.initComputeBackend();

  assert.deepStrictEqual(requestedBackends, ['webgpu', 'cpu']);
  assert.ok(context.App.computeBackend);
  assert.strictEqual(context.App.computeBackend.name, 'cpu');
});

run('App.initComputeBackend falls back to cpu for mixed-case WebGPU config on init failure', async () => {
  const requestedBackends = [];
  const context = loadApp({
    Storage: {
      getSetting: async () => 'WebGPU'
    },
    ComputeBackendFactory: {
      create: ({ backend } = {}) => {
        requestedBackends.push(backend);
        const normalizedBackend = typeof backend === 'string' ? backend.toLowerCase() : backend;

        return {
          name: normalizedBackend,
          isAvailable: () => true,
          init: async () => {
            if (normalizedBackend === 'webgpu') {
              throw new Error('WebGPU init failed');
            }
            return true;
          },
          run: async () => ({ overallIndex: 1 })
        };
      }
    }
  });

  await context.App.initComputeBackend();

  assert.deepStrictEqual(requestedBackends, ['WebGPU', 'cpu']);
  assert.ok(context.App.computeBackend);
  assert.strictEqual(context.App.computeBackend.name, 'cpu');
});
