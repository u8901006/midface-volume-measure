const Sync = {
  isSyncing: false,
  lastSyncTime: null,

  async init() {
    const saved = localStorage.getItem('glp1facetrack_lastSync');
    if (saved) {
      this.lastSyncTime = new Date(saved);
    }

    window.addEventListener('auth:login', () => {
      this.syncToCloud();
    });

    window.addEventListener('online', () => {
      if (Auth.isLoggedIn) {
        this.syncToCloud();
      }
    });
  },

  setSyncStatus(status) {
    const statusEl = document.getElementById('syncStatus');
    if (!statusEl) return;

    switch (status) {
      case 'syncing':
        statusEl.innerHTML = `<span class="animate-pulse">${I18n.t('syncing')}</span>`;
        break;
      case 'synced':
        statusEl.innerHTML = `<span class="text-emerald-400">✓ ${I18n.t('synced')}</span>`;
        break;
      case 'offline':
        statusEl.innerHTML = `<span class="text-gray-400">${I18n.t('offline')}</span>`;
        break;
      case 'error':
        statusEl.innerHTML = `<span class="text-red-400">Error</span>`;
        break;
    }
  },

  async syncToCloud() {
    if (!Auth.isLoggedIn || !SupabaseClient.isConfigured()) {
      return;
    }

    if (this.isSyncing) return;
    this.isSyncing = true;
    this.setSyncStatus('syncing');

    try {
      const cloudMeasurements = await SupabaseClient.getMeasurements();
      const localMeasurements = await Storage.getAllMeasurements();
      const localBaseline = await Storage.getBaseline();

      const cloudTimestamps = new Set(
        cloudMeasurements.map(m => new Date(m.timestamp).getTime())
      );

      for (const local of localMeasurements) {
        const localMetricsVersion = Number.isFinite(local.metricsVersion)
          ? local.metricsVersion
          : local.metrics?.version;

        if (!cloudTimestamps.has(local.timestamp)) {
          await SupabaseClient.saveMeasurement({
            timestamp: local.timestamp,
            metrics: local.metrics,
            pose: local.pose,
            metricsVersion: localMetricsVersion,
            isBaseline: localBaseline?.id === local.id
          });
        }
      }

      const localTimestamps = new Set(
        localMeasurements.map(m => m.timestamp)
      );

      for (const cloud of cloudMeasurements) {
        if (!localTimestamps.has(new Date(cloud.timestamp).getTime())) {
          const cloudMetricsVersion = Number.isFinite(cloud.metricsVersion)
            ? cloud.metricsVersion
            : Number.isFinite(cloud.metrics_version)
              ? cloud.metrics_version
              : cloud.metrics?.version;

          const cloudMetrics = {
            ...(cloud.metrics || {})
          };

          if (!Number.isFinite(cloudMetrics.version) && Number.isFinite(cloudMetricsVersion)) {
            cloudMetrics.version = cloudMetricsVersion;
          }

          const cloudData = {
            timestamp: new Date(cloud.timestamp).getTime(),
            metrics: cloudMetrics,
            pose: cloud.pose,
            metricsVersion: cloudMetricsVersion,
            imageData: null
          };

          if (cloud.image_url) {
            try {
              const response = await fetch(cloud.image_url);
              const blob = await response.blob();
              cloudData.imageData = await Utils.blobToDataURL(blob);
            } catch (e) {
              console.warn('Failed to fetch image:', e);
            }
          }

          const id = await Storage.addMeasurement(cloudData);

          if (cloud.is_baseline && !localBaseline) {
            await Storage.setBaseline(id);
          }
        }
      }

      this.lastSyncTime = new Date();
      localStorage.setItem('glp1facetrack_lastSync', this.lastSyncTime.toISOString());
      this.setSyncStatus('synced');
      
      window.dispatchEvent(new CustomEvent('sync:complete'));
      
    } catch (error) {
      console.error('Sync error:', error);
      this.setSyncStatus('error');
    } finally {
      this.isSyncing = false;
    }
  },

  async syncMeasurementToCloud(measurement) {
    if (!Auth.isLoggedIn || !SupabaseClient.isConfigured()) {
      return null;
    }

    try {
      const data = await SupabaseClient.saveMeasurement(measurement);
      return data;
    } catch (error) {
      console.error('Failed to sync measurement:', error);
      return null;
    }
  },

  async clearCloudData() {
    if (!Auth.isLoggedIn || !SupabaseClient.isConfigured()) {
      return;
    }

    try {
      await SupabaseClient.clearAllMeasurements();
    } catch (error) {
      console.error('Failed to clear cloud data:', error);
    }
  },

  getLastSyncTime() {
    return this.lastSyncTime;
  },

  isOnline() {
    return navigator.onLine;
  }
};
