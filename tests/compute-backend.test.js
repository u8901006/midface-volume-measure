const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadCreateComputeBackend(options = {}) {
  const { includeWebGpuBackend = false, navigator = undefined } = options;
  const cpuBackendPath = path.join(__dirname, '..', 'src', 'js', 'compute', 'cpu-backend.js');
  const webGpuBackendPath = path.join(__dirname, '..', 'src', 'js', 'compute', 'webgpu-backend.js');
  const backendPath = path.join(__dirname, '..', 'src', 'js', 'compute', 'backend.js');
  const cpuBackendCode = fs.readFileSync(cpuBackendPath, 'utf8');
  const webGpuBackendCode = includeWebGpuBackend ? fs.readFileSync(webGpuBackendPath, 'utf8') : '';
  const code = fs.readFileSync(backendPath, 'utf8');
  const context = { console, Promise, navigator };
  vm.createContext(context);
  vm.runInContext(`${cpuBackendCode}\nthis.CpuBackend = CpuBackend;`, context);
  if (includeWebGpuBackend) {
    vm.runInContext(`${webGpuBackendCode}\nthis.WebGpuBackend = WebGpuBackend;`, context);
  }
  vm.runInContext(
    `${code}\nthis.createComputeBackend = createComputeBackend;\nthis.createComputeBackendWithInit = createComputeBackendWithInit;`,
    context
  );
  return {
    createComputeBackend: context.createComputeBackend,
    createComputeBackendWithInit: context.createComputeBackendWithInit
  };
}

function run(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
  } catch (error) {
    console.error(`FAIL: ${name}`);
    console.error(error.message);
    process.exitCode = 1;
  }
}

run('createComputeBackend is defined', () => {
  const { createComputeBackend } = loadCreateComputeBackend();
  assert.strictEqual(typeof createComputeBackend, 'function');
});

run('createComputeBackend returns cpu backend by default', () => {
  const { createComputeBackend } = loadCreateComputeBackend();
  const backend = createComputeBackend();

  assert.ok(backend && typeof backend === 'object');
  assert.strictEqual(backend.name, 'cpu');
  assert.strictEqual(typeof backend.isAvailable, 'function');
  assert.strictEqual(typeof backend.init, 'function');
  assert.strictEqual(typeof backend.run, 'function');
  assert.strictEqual(backend.isAvailable(), true);
});

run('createComputeBackend supports explicit cpu selection', () => {
  const { createComputeBackend } = loadCreateComputeBackend();
  const backend = createComputeBackend({ backend: 'cpu' });

  assert.strictEqual(backend.name, 'cpu');
  assert.strictEqual(backend.isAvailable(), true);
});

run('createComputeBackend throws for unavailable webgpu backend', () => {
  const { createComputeBackend } = loadCreateComputeBackend();
  assert.throws(
    () => createComputeBackend({ backend: 'webgpu' }),
    /WebGPU backend is not available/i
  );
});

run('createComputeBackend returns webgpu when available', () => {
  const navigator = {
    gpu: {
      requestAdapter: async () => ({
        requestDevice: async () => ({})
      })
    }
  };
  const { createComputeBackend } = loadCreateComputeBackend({ includeWebGpuBackend: true, navigator });
  const backend = createComputeBackend({ backend: 'webgpu' });

  assert.ok(backend && typeof backend === 'object');
  assert.strictEqual(backend.name, 'webgpu');
  assert.strictEqual(typeof backend.isAvailable, 'function');
  assert.strictEqual(typeof backend.init, 'function');
  assert.strictEqual(typeof backend.run, 'function');
  assert.strictEqual(backend.isAvailable(), true);
});

run('createComputeBackend validates backend option type', () => {
  const { createComputeBackend } = loadCreateComputeBackend();
  assert.throws(
    () => createComputeBackend({ backend: 123 }),
    /must be a string/i
  );
});

run('createComputeBackendWithInit falls back to cpu when webgpu init fails', async () => {
  const navigator = {
    gpu: {
      requestAdapter: async () => null
    }
  };
  const { createComputeBackendWithInit } = loadCreateComputeBackend({ includeWebGpuBackend: true, navigator });
  const backend = await createComputeBackendWithInit({ backend: 'webgpu' });

  assert.ok(backend && typeof backend === 'object');
  assert.strictEqual(backend.name, 'cpu');
});
