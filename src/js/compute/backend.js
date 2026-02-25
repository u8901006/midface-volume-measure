function getSupportedComputeBackends() {
  const supportedBackends = ['cpu'];

  if (typeof WebGpuBackend === 'function') {
    const webGpuBackend = new WebGpuBackend();
    if (webGpuBackend.isAvailable()) {
      supportedBackends.push('webgpu');
    }
  }

  return supportedBackends;
}

function normalizeBackendSelection(options = {}) {
  if (options.backend === undefined || options.backend === null) {
    return 'cpu';
  }

  if (typeof options.backend !== 'string') {
    throw new TypeError('Compute backend must be a string when provided.');
  }

  const selectedBackend = options.backend.trim().toLowerCase();
  if (selectedBackend.length === 0) {
    throw new Error('Compute backend cannot be an empty string.');
  }

  return selectedBackend;
}

function assertBackendContract(backend, expectedName) {
  if (!backend || typeof backend !== 'object') {
    throw new Error(`Compute backend ${expectedName} did not return an object.`);
  }

  if (backend.name !== expectedName) {
    throw new Error(`Compute backend identity mismatch: expected ${expectedName}, got ${backend.name}.`);
  }

  if (typeof backend.isAvailable !== 'function' || typeof backend.init !== 'function' || typeof backend.run !== 'function') {
    throw new Error(`Compute backend ${expectedName} does not implement required methods.`);
  }
}

function createComputeBackend(options = {}) {
  const backendName = normalizeBackendSelection(options);

  if (backendName === 'webgpu') {
    if (typeof WebGpuBackend !== 'function') {
      throw new Error('WebGPU backend is not available: load js/compute/webgpu-backend.js before js/compute/backend.js.');
    }

    const backend = new WebGpuBackend();
    assertBackendContract(backend, backendName);

    if (!backend.isAvailable()) {
      throw new Error('WebGPU backend is not available in this browser or device.');
    }

    return backend;
  }

  const supportedBackends = getSupportedComputeBackends();

  if (!supportedBackends.includes(backendName)) {
    throw new Error(
      `Unsupported compute backend: ${backendName}. Supported backends: ${supportedBackends.join(', ')}.`
    );
  }

  if (backendName === 'cpu') {
    if (typeof CpuBackend !== 'function') {
      throw new Error('CpuBackend is unavailable. Load js/compute/cpu-backend.js before js/compute/backend.js.');
    }

    const backend = new CpuBackend();
    assertBackendContract(backend, backendName);
    return backend;
  }

  throw new Error(`No backend constructor registered for ${backendName}.`);
}

async function createComputeBackendWithInit(options = {}) {
  const selectedBackendName = normalizeBackendSelection(options);
  const backend = createComputeBackend({ backend: selectedBackendName });

  try {
    await backend.init();
    return backend;
  } catch (error) {
    if (selectedBackendName !== 'webgpu') {
      throw error;
    }

    const fallbackBackend = createComputeBackend({ backend: 'cpu' });
    await fallbackBackend.init();
    return fallbackBackend;
  }
}

const ComputeBackendFactory = {
  create(options = {}) {
    return createComputeBackend(options);
  },

  async createWithInit(options = {}) {
    return createComputeBackendWithInit(options);
  }
};

if (typeof globalThis === 'object' && globalThis) {
  globalThis.ComputeBackendFactory = ComputeBackendFactory;
}
