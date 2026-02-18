const fs = require('fs');
const path = require('path');

const envFile = path.join(__dirname, '..', '.env');
const configFiles = [
  path.join(__dirname, 'config.js'),
  path.join(__dirname, '..', 'src', 'js', 'config.js')
];

function parseEnv(content) {
  const lines = content.split('\n');
  const env = {};
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    
    const key = trimmed.substring(0, eqIndex).trim();
    let value = trimmed.substring(eqIndex + 1).trim();
    
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    
    env[key] = value;
  }
  
  return env;
}

function buildConfig() {
  const supabaseUrl = process.env.SUPABASE_URL || '';
  const supabaseKey = process.env.SUPABASE_ANON_KEY || '';
  
  if (!supabaseUrl || !supabaseKey) {
    if (fs.existsSync(envFile)) {
      const envContent = fs.readFileSync(envFile, 'utf8');
      const env = parseEnv(envContent);
      
      if (!supabaseUrl && env.SUPABASE_URL) {
        process.env.SUPABASE_URL = env.SUPABASE_URL;
      }
      if (!supabaseKey && env.SUPABASE_ANON_KEY) {
        process.env.SUPABASE_ANON_KEY = env.SUPABASE_ANON_KEY;
      }
    }
  }
  
  const url = process.env.SUPABASE_URL || 'YOUR_SUPABASE_URL';
  const key = process.env.SUPABASE_ANON_KEY || 'YOUR_SUPABASE_ANON_KEY';
  
  const configContent = `// Auto-generated - do not edit directly
window.SUPABASE_URL = '${url}';
window.SUPABASE_ANON_KEY = '${key}';
`;
  
  for (const configFile of configFiles) {
    const dir = path.dirname(configFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(configFile, configContent);
    console.log(`✅ Generated ${path.relative(path.join(__dirname, '..'), configFile)}`);
  }
  console.log(`   URL: ${url.substring(0, 30)}...`);
}

buildConfig();
