const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadWebGpuBackend(options = {}) {
  const { navigator = undefined } = options;
  const webGpuBackendPath = path.join(__dirname, '..', 'src', 'js', 'compute', 'webgpu-backend.js');
  const code = fs.readFileSync(webGpuBackendPath, 'utf8');
  const context = { console, Promise, navigator };
  vm.createContext(context);
  vm.runInContext(`${code}\nthis.WebGpuBackend = WebGpuBackend;`, context);
  return context.WebGpuBackend;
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

run('WebGpuBackend reports unavailable without navigator.gpu', async () => {
  const WebGpuBackend = loadWebGpuBackend();
  const backend = new WebGpuBackend();

  assert.strictEqual(backend.name, 'webgpu');
  assert.strictEqual(backend.isAvailable(), false);
  await assert.rejects(
    () => backend.init(),
    /WebGPU is unavailable/i
  );
});

run('WebGpuBackend initializes when navigator.gpu is available', async () => {
  const navigator = {
    gpu: {
      requestAdapter: async () => ({
        requestDevice: async () => ({ queue: {} })
      })
    }
  };
  const WebGpuBackend = loadWebGpuBackend({ navigator });
  const backend = new WebGpuBackend();

  assert.strictEqual(backend.isAvailable(), true);
  assert.strictEqual(await backend.init(), true);
  await assert.rejects(
    () => backend.run({}),
    /not implemented/i
  );
});
