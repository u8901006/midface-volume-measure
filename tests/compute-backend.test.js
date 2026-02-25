const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadCreateComputeBackend() {
  const backendPath = path.join(__dirname, '..', 'src', 'js', 'compute', 'backend.js');
  const code = fs.readFileSync(backendPath, 'utf8');
  const context = { console, Promise };
  vm.createContext(context);
  vm.runInContext(`${code}\nthis.createComputeBackend = createComputeBackend;`, context);
  return context.createComputeBackend;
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
  const createComputeBackend = loadCreateComputeBackend();
  assert.strictEqual(typeof createComputeBackend, 'function');
});

run('createComputeBackend returns a backend-like object', () => {
  const createComputeBackend = loadCreateComputeBackend();
  const backend = createComputeBackend();

  assert.ok(backend && typeof backend === 'object');
  assert.strictEqual(typeof backend.name, 'string');
  assert.strictEqual(typeof backend.isAvailable, 'function');
  assert.strictEqual(typeof backend.init, 'function');
  assert.strictEqual(typeof backend.run, 'function');
});
