function createComputeBackend(options = {}) {
  const backendName = typeof options.backend === 'string' ? options.backend : 'cpu';

  return {
    name: backendName,
    isAvailable() {
      return backendName === 'cpu';
    },
    async init() {
      return true;
    },
    async run(task = null) {
      return task;
    }
  };
}
