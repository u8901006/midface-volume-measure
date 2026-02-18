const Storage = {
  DB_NAME: 'GLP1FaceTrack',
  DB_VERSION: 2,
  db: null,

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        
        if (!db.objectStoreNames.contains('measurements')) {
          const store = db.createObjectStore('measurements', { keyPath: 'id', autoIncrement: true });
          store.createIndex('timestamp', 'timestamp', { unique: false });
        }
        
        if (!db.objectStoreNames.contains('weights')) {
          const weightStore = db.createObjectStore('weights', { keyPath: 'id', autoIncrement: true });
          weightStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
        
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      };
    });
  },

  async addMeasurement(data) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['measurements'], 'readwrite');
      const store = transaction.objectStore('measurements');
      const request = store.add({
        timestamp: Date.now(),
        ...data
      });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async getMeasurement(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['measurements'], 'readonly');
      const store = transaction.objectStore('measurements');
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async getAllMeasurements() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['measurements'], 'readonly');
      const store = transaction.objectStore('measurements');
      const index = store.index('timestamp');
      const request = index.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async deleteMeasurement(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['measurements'], 'readwrite');
      const store = transaction.objectStore('measurements');
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  async addWeight(weight, date = null) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['weights'], 'readwrite');
      const store = transaction.objectStore('weights');
      const request = store.add({
        timestamp: date ? new Date(date).getTime() : Date.now(),
        weight: parseFloat(weight)
      });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async getAllWeights() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['weights'], 'readonly');
      const store = transaction.objectStore('weights');
      const index = store.index('timestamp');
      const request = index.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async deleteWeight(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['weights'], 'readwrite');
      const store = transaction.objectStore('weights');
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  async getLatestWeight() {
    const weights = await this.getAllWeights();
    if (weights.length === 0) return null;
    return weights[weights.length - 1];
  },

  async getSetting(key) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['settings'], 'readonly');
      const store = transaction.objectStore('settings');
      const request = store.get(key);
      request.onsuccess = () => resolve(request.result?.value);
      request.onerror = () => reject(request.error);
    });
  },

  async setSetting(key, value) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['settings'], 'readwrite');
      const store = transaction.objectStore('settings');
      const request = store.put({ key, value });
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  async getBaseline() {
    const baselineId = await this.getSetting('baselineId');
    if (!baselineId) return null;
    return this.getMeasurement(baselineId);
  },

  async setBaseline(id) {
    await this.setSetting('baselineId', id);
  },

  async getLatestMeasurement() {
    const measurements = await this.getAllMeasurements();
    if (measurements.length === 0) return null;
    return measurements[measurements.length - 1];
  },

  async clearAll() {
    return new Promise((resolve, reject) => {
      const storeNames = ['measurements', 'weights', 'settings'];
      const transaction = this.db.transaction(storeNames, 'readwrite');
      
      let completed = 0;
      const total = storeNames.length;
      
      storeNames.forEach(name => {
        const store = transaction.objectStore(name);
        const request = store.clear();
        request.onsuccess = () => {
          completed++;
          if (completed === total) resolve();
        };
        request.onerror = () => reject(request.error);
      });
    });
  },

  async getMeasurementCount() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['measurements'], 'readonly');
      const store = transaction.objectStore('measurements');
      const request = store.count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  async exportData() {
    const measurements = await this.getAllMeasurements();
    const weights = await this.getAllWeights();
    const baseline = await this.getBaseline();
    return {
      measurements,
      weights,
      baseline,
      exportedAt: new Date().toISOString(),
      version: 2
    };
  },

  async importData(data) {
    if (!data || !data.measurements) {
      throw new Error('Invalid data format');
    }
    
    await this.clearAll();
    
    for (const m of data.measurements) {
      const { id, ...measurementData } = m;
      const newId = await this.addMeasurement(measurementData);
      
      if (data.baseline && data.baseline.id === m.id) {
        await this.setBaseline(newId);
      }
    }
    
    if (data.weights) {
      for (const w of data.weights) {
        const { id, ...weightData } = w;
        await this.addWeight(weightData.weight, weightData.timestamp);
      }
    }
  }
};
