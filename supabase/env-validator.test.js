const assert = require('assert');
const { validateSupabaseConfig } = require('./env-validator');

function toBase64Url(value) {
  return Buffer.from(value)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function makeAnonKey(overrides = {}) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    iss: 'supabase',
    ref: 'demo-project',
    role: 'anon',
    iat: 1700000000,
    exp: 2086931914,
    ...overrides
  };

  return `${toBase64Url(JSON.stringify(header))}.${toBase64Url(JSON.stringify(payload))}.signature`;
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

run('accepts valid Supabase config', () => {
  const result = validateSupabaseConfig({
    supabaseUrl: 'https://demo-project.supabase.co',
    supabaseAnonKey: makeAnonKey()
  });

  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.errors, []);
});

run('rejects truncated anon key', () => {
  const result = validateSupabaseConfig({
    supabaseUrl: 'https://demo-project.supabase.co',
    supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9'
  });

  assert.strictEqual(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes('three JWT segments')));
});

run('rejects non-anon JWT role', () => {
  const result = validateSupabaseConfig({
    supabaseUrl: 'https://demo-project.supabase.co',
    supabaseAnonKey: makeAnonKey({ role: 'service_role' })
  });

  assert.strictEqual(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes('role "anon"')));
});
