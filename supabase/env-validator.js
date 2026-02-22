function decodeBase64Url(segment) {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const paddingLength = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(paddingLength);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function parseJwt(token) {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return {
      ok: false,
      error: 'SUPABASE_ANON_KEY must have three JWT segments'
    };
  }

  try {
    const header = JSON.parse(decodeBase64Url(parts[0]));
    const payload = JSON.parse(decodeBase64Url(parts[1]));
    return { ok: true, header, payload };
  } catch (_error) {
    return {
      ok: false,
      error: 'SUPABASE_ANON_KEY is not a valid JWT'
    };
  }
}

function validateSupabaseConfig({ supabaseUrl, supabaseAnonKey }) {
  const errors = [];

  if (!supabaseUrl) {
    errors.push('SUPABASE_URL is missing');
  } else {
    try {
      const url = new URL(supabaseUrl);
      if (url.protocol !== 'https:') {
        errors.push('SUPABASE_URL must use https');
      }
      if (!url.hostname.endsWith('.supabase.co')) {
        errors.push('SUPABASE_URL host must end with .supabase.co');
      }
    } catch (_error) {
      errors.push('SUPABASE_URL is not a valid URL');
    }
  }

  if (!supabaseAnonKey) {
    errors.push('SUPABASE_ANON_KEY is missing');
  } else {
    const key = supabaseAnonKey.trim();
    if (key !== supabaseAnonKey) {
      errors.push('SUPABASE_ANON_KEY must not include surrounding whitespace');
    }

    const parsedJwt = parseJwt(key);
    if (!parsedJwt.ok) {
      errors.push(parsedJwt.error);
    } else {
      if (parsedJwt.payload.role !== 'anon') {
        errors.push('SUPABASE_ANON_KEY payload role must be role "anon"');
      }
      if (parsedJwt.header.typ && parsedJwt.header.typ !== 'JWT') {
        errors.push('SUPABASE_ANON_KEY header typ must be JWT when present');
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors
  };
}

module.exports = {
  validateSupabaseConfig
};
