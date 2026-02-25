const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadScript(filePath, context, exportName) {
  const code = fs.readFileSync(filePath, 'utf8');
  vm.runInContext(`${code}\nthis.${exportName} = ${exportName};`, context);
}

function loadApp() {
  const appPath = path.join(__dirname, '..', 'src', 'js', 'app.js');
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
    }
  };

  vm.createContext(context);
  loadScript(appPath, context, 'App');
  return context.App;
}

function loadSupabaseClient({ userId = 'user-1' } = {}) {
  const supabasePath = path.join(__dirname, '..', 'src', 'js', 'supabase.js');
  let insertedPayload = null;

  const chain = {
    select: () => chain,
    single: async () => ({ data: { id: 'cloud-1' }, error: null })
  };

  const context = {
    console,
    window: {
      location: { origin: 'http://localhost' }
    }
  };

  vm.createContext(context);
  loadScript(supabasePath, context, 'SupabaseClient');

  context.SupabaseClient.client = {
    auth: {
      getUser: async () => ({ data: { user: { id: userId } } })
    },
    from: () => ({
      insert: (payload) => {
        insertedPayload = payload;
        return chain;
      }
    })
  };

  return {
    supabase: context.SupabaseClient,
    getInsertedPayload: () => insertedPayload
  };
}

function loadSyncContext() {
  const syncPath = path.join(__dirname, '..', 'src', 'js', 'sync.js');
  const addedMeasurements = [];

  const context = {
    console,
    Date,
    document: {
      getElementById: () => null
    },
    localStorage: {
      getItem: () => null,
      setItem: () => {}
    },
    Auth: {
      isLoggedIn: true
    },
    SupabaseClient: {
      isConfigured: () => true,
      getMeasurements: async () => ([
        {
          timestamp: new Date(1700000000000).toISOString(),
          metrics: {
            cheek: { average: 1 },
            version: 3
          },
          pose: { yaw: 0, pitch: 0, roll: 0 },
          is_baseline: false,
          image_url: null
        }
      ]),
      saveMeasurement: async () => ({})
    },
    Storage: {
      getAllMeasurements: async () => [],
      getBaseline: async () => null,
      addMeasurement: async (measurement) => {
        addedMeasurements.push(measurement);
        return 1;
      },
      setBaseline: async () => {}
    },
    Utils: {
      blobToDataURL: async () => null
    },
    fetch: async () => ({ blob: async () => null }),
    I18n: {
      t: (value) => value
    },
    window: {
      addEventListener: () => {},
      dispatchEvent: () => {}
    },
    CustomEvent: function CustomEvent() {}
  };

  vm.createContext(context);
  loadScript(syncPath, context, 'Sync');

  return {
    sync: context.Sync,
    addedMeasurements
  };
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
  await run('App defaults to metrics version 3', async () => {
    const app = loadApp();
    assert.strictEqual(app.METRICS_VERSION, 3);
  });

  await run('Supabase saveMeasurement persists metrics.version as 3', async () => {
    const { supabase, getInsertedPayload } = loadSupabaseClient();

    await supabase.saveMeasurement({
      timestamp: Date.now(),
      metrics: {
        cheek: { average: 1.2 }
      },
      metricsVersion: 3,
      pose: { yaw: 0, pitch: 0, roll: 0 },
      isBaseline: false
    });

    const payload = getInsertedPayload();
    assert.ok(payload);
    assert.strictEqual(payload.metrics.version, 3);
  });

  await run('Sync preserves cloud metrics.version 3 into local metricsVersion', async () => {
    const { sync, addedMeasurements } = loadSyncContext();

    await sync.syncToCloud();

    assert.strictEqual(addedMeasurements.length, 1);
    assert.strictEqual(addedMeasurements[0].metrics.version, 3);
    assert.strictEqual(addedMeasurements[0].metricsVersion, 3);
  });
}

main().catch((error) => {
  console.error('FAIL: metrics-version-v3 test runner crashed');
  console.error(error.message);
  process.exitCode = 1;
});
