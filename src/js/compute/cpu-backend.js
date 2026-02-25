class CpuBackend {
  constructor(metrics = null) {
    const root = typeof globalThis === 'object' && globalThis ? globalThis : {};
    this.metrics = metrics || root.Metrics || null;
    this.name = 'cpu';
  }

  isAvailable() {
    return true;
  }

  async init() {
    return true;
  }

  async run(task = {}) {
    if (!task || typeof task !== 'object') {
      throw new TypeError('CpuBackend.run requires a task object.');
    }

    const { landmarks, pose = null } = task;
    if (!Array.isArray(landmarks) || landmarks.length === 0) {
      throw new TypeError('CpuBackend.run requires a non-empty landmarks array.');
    }

    if (!this.metrics || typeof this.metrics.calculateAllMetrics !== 'function') {
      throw new Error('CpuBackend requires Metrics.calculateAllMetrics.');
    }

    const result = this.metrics.calculateAllMetrics(landmarks, pose);
    if (!result || !Number.isFinite(result.overallIndex)) {
      throw new Error('CpuBackend produced invalid metrics: overallIndex is not finite.');
    }

    return {
      ...result,
      backend: this.name
    };
  }
}
