const MetricShadowCompare = {
  METRIC_PATHS: [
    ['cheek', 'left'],
    ['cheek', 'right'],
    ['cheek', 'width'],
    ['cheek', 'average'],
    ['temple', 'width'],
    ['temple', 'leftDepth'],
    ['temple', 'rightDepth'],
    ['temple', 'average'],
    ['nasolabial', 'left'],
    ['nasolabial', 'right'],
    ['nasolabial', 'average'],
    ['overallIndex']
  ],

  getValue(target, pathParts) {
    let current = target;

    for (let i = 0; i < pathParts.length; i += 1) {
      if (!current || typeof current !== 'object') {
        return undefined;
      }

      current = current[pathParts[i]];
    }

    return current;
  },

  isPairWithinTolerance(cpuValue, gpuValue, absoluteTolerance, relativeTolerance) {
    if (!Number.isFinite(cpuValue) || !Number.isFinite(gpuValue)) {
      return false;
    }

    const delta = Math.abs(cpuValue - gpuValue);
    const magnitude = Math.max(Math.abs(cpuValue), Math.abs(gpuValue), 1);
    const allowed = Math.max(absoluteTolerance, magnitude * relativeTolerance);

    return delta <= allowed;
  },

  withinTolerance(cpuMetrics, gpuMetrics, options = {}) {
    const absoluteTolerance = Number.isFinite(options.absoluteTolerance)
      ? options.absoluteTolerance
      : 0.05;
    const relativeTolerance = Number.isFinite(options.relativeTolerance)
      ? options.relativeTolerance
      : 0.03;

    for (let i = 0; i < this.METRIC_PATHS.length; i += 1) {
      const pathParts = this.METRIC_PATHS[i];
      const cpuValue = this.getValue(cpuMetrics, pathParts);
      const gpuValue = this.getValue(gpuMetrics, pathParts);

      if (!this.isPairWithinTolerance(cpuValue, gpuValue, absoluteTolerance, relativeTolerance)) {
        return false;
      }
    }

    return true;
  }
};

if (typeof globalThis === 'object' && globalThis) {
  globalThis.MetricShadowCompare = MetricShadowCompare;
}
