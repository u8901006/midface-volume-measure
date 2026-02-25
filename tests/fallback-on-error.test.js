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
  await run('App.computeMetrics falls back to cpu when runtime backend run fails', async () => {
    const requestedBackends = [];
    const runCalls = [];

    const context = loadApp({
      Storage: {
        getSetting: async () => 'webgpu'
      },
      ComputeBackendFactory: {
        create: ({ backend } = {}) => {
          requestedBackends.push(backend);

          if (backend === 'webgpu') {
            return {
              name: 'webgpu',
              isAvailable: () => true,
              init: async () => true,
              run: async () => {
                runCalls.push('webgpu');
                throw new Error('runtime compute failure');
              }
            };
          }

          return {
            name: 'cpu',
            isAvailable: () => true,
            init: async () => true,
            run: async () => {
              runCalls.push('cpu');
              return {
                overallIndex: 1,
                backend: 'cpu'
              };
            }
          };
        }
      }
    });

    await context.App.initComputeBackend();
    const result = await context.App.computeMetrics([{ x: 0.1, y: 0.2, z: 0.3 }], { yaw: 0, pitch: 0, roll: 0 });

    assert.deepStrictEqual(runCalls, ['webgpu', 'cpu']);
    assert.deepStrictEqual(requestedBackends, ['webgpu', 'cpu']);
    assert.ok(result && typeof result === 'object');
    assert.strictEqual(result.backend, 'cpu');
    assert.strictEqual(context.App.computeBackend.name, 'cpu');
  });

  await run('App.computeMetrics preserves original error context when fallback also fails', async () => {
    const context = loadApp({
      Storage: {
        getSetting: async () => 'webgpu'
      },
      ComputeBackendFactory: {
        create: ({ backend } = {}) => {
          if (backend === 'webgpu') {
            return {
              name: 'webgpu',
              isAvailable: () => true,
              init: async () => true,
              run: async () => {
                throw new Error('webgpu runtime compute failure');
              }
            };
          }

          return {
            name: 'cpu',
            isAvailable: () => true,
            init: async () => true,
            run: async () => {
              throw new Error('cpu fallback failed');
            }
          };
        }
      }
    });

    await context.App.initComputeBackend();

    await assert.rejects(
      () => context.App.computeMetrics([{ x: 0.1, y: 0.2, z: 0.3 }], { yaw: 0, pitch: 0, roll: 0 }),
      (error) => {
        assert.match(error.message, /webgpu runtime compute failure/i);
        assert.match(error.message, /cpu fallback failed/i);
        assert.ok(error.cause);
        assert.match(error.cause.message, /webgpu runtime compute failure/i);
        return true;
      }
    );
  });
}

main().catch((error) => {
  console.error('FAIL: fallback-on-error test runner crashed');
  console.error(error.message);
  process.exitCode = 1;
});
