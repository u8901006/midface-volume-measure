const fs = require('fs');
const path = require('path');
const { validateSupabaseConfig } = require('./env-validator');

const envFilePath = path.join(__dirname, '..', '.env');

function parseEnv(content) {
  const env = {};
  const lines = content.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const separator = trimmed.indexOf('=');
    if (separator === -1) {
      continue;
    }

    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }

  return env;
}

function loadEnvFileValues() {
  if (!fs.existsSync(envFilePath)) {
    return {};
  }
  const content = fs.readFileSync(envFilePath, 'utf8');
  return parseEnv(content);
}

function resolveConfigValues() {
  const envFileValues = loadEnvFileValues();

  return {
    supabaseUrl: process.env.SUPABASE_URL || envFileValues.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || envFileValues.SUPABASE_ANON_KEY || ''
  };
}

function run() {
  const values = resolveConfigValues();
  const result = validateSupabaseConfig(values);

  if (!result.ok) {
    console.error('Predeploy check failed. Please fix Supabase config before deploying.');
    for (const error of result.errors) {
      console.error(`- ${error}`);
    }
    process.exit(1);
  }

  console.log('Predeploy check passed. Supabase config looks valid.');
}

run();
