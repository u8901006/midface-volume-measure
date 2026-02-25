const App = {
  elements: {},
  measurements: [],
  weights: [],
  baseline: null,
  lastVoiceHint: null,
  weightChart: null,
  computeBackend: null,
  computeFallbackCount: 0,
  lastComputeFallbackReason: null,
  isCapturing: false,
  CAPTURE_SAMPLE_COUNT: 3,
  CAPTURE_SAMPLE_INTERVAL_MS: 120,
  CAPTURE_MAX_ATTEMPTS: 8,
  METRICS_VERSION: 3,
  METRIC_SHADOW_COMPARE_INTERVAL: 20,
  METRIC_SHADOW_ABSOLUTE_TOLERANCE: 0.05,
  METRIC_SHADOW_RELATIVE_TOLERANCE: 0.03,
  metricComputeCount: 0,

  async init() {
    I18n.init();
    VoiceGuide.init();
    this.cacheElements();
    this.bindEvents();
    this.initLanguage();
    this.initVoiceUI();
    I18n.updateAllText();
    this.updateComputeStatsUI();
    
    try {
      await Storage.init();
      await this.initComputeBackend();
      await Auth.init();
      await Sync.init();
      await FaceMeshModule.init();
      await CameraModule.init(this.elements.videoFeed, this.elements.overlayCanvas);
      
      this.loadData();
      this.setupFaceMeshCallbacks();
      CameraModule.start();
      
      this.updateStatus('ready');
    } catch (error) {
      console.error('App init failed:', error);
      this.updateStatus('error', error.message);
    }
  },

  cacheElements() {
    this.elements = {
      videoFeed: document.getElementById('videoFeed'),
      overlayCanvas: document.getElementById('overlayCanvas'),
      captureBtn: document.getElementById('captureBtn'),
      captureScreen: document.getElementById('captureScreen'),
      dashboardScreen: document.getElementById('dashboardScreen'),
      analyticsScreen: document.getElementById('analyticsScreen'),
      navCapture: document.getElementById('navCapture'),
      navDashboard: document.getElementById('navDashboard'),
      navAnalytics: document.getElementById('navAnalytics'),
      statusDot: document.getElementById('statusDot'),
      statusText: document.getElementById('statusText'),
      lastCapture: document.getElementById('lastCapture'),
      lastCaptureImg: document.getElementById('lastCaptureImg'),
      lastCaptureTime: document.getElementById('lastCaptureTime'),
      lastCaptureChange: document.getElementById('lastCaptureChange'),
      noBaseline: document.getElementById('noBaseline'),
      dashboardContent: document.getElementById('dashboardContent'),
      analyticsNoBaseline: document.getElementById('analyticsNoBaseline'),
      analyticsContent: document.getElementById('analyticsContent'),
      overallChange: document.getElementById('overallChange'),
      weeksTracked: document.getElementById('weeksTracked'),
      cheekChange: document.getElementById('cheekChange'),
      templeChange: document.getElementById('templeChange'),
      trendChart: document.getElementById('trendChart'),
      historyList: document.getElementById('historyList'),
      goCaptureBtn: document.getElementById('goCaptureBtn'),
      goCaptureFromAnalyticsBtn: document.getElementById('goCaptureFromAnalyticsBtn'),
      comparisonModal: document.getElementById('comparisonModal'),
      closeModal: document.getElementById('closeModal'),
      poseIndicator: document.getElementById('poseIndicator'),
      yawValue: document.getElementById('yawValue'),
      pitchValue: document.getElementById('pitchValue'),
      rollValue: document.getElementById('rollValue'),
      yawIcon: document.getElementById('yawIcon'),
      pitchIcon: document.getElementById('pitchIcon'),
      rollIcon: document.getElementById('rollIcon'),
      poseHint: document.getElementById('poseHint'),
      poseReadyBadge: document.getElementById('poseReadyBadge'),
      faceGuide: document.getElementById('faceGuide'),
      langSwitcher: document.getElementById('langSwitcher'),
      copyDataBtn: document.getElementById('copyDataBtn'),
      cheekAbsolute: document.getElementById('cheekAbsolute'),
      templeAbsolute: document.getElementById('templeAbsolute'),
      nasolabialAbsolute: document.getElementById('nasolabialAbsolute'),
      overallAbsolute: document.getElementById('overallAbsolute'),
      voiceToggle: document.getElementById('voiceToggle'),
      voiceIcon: document.getElementById('voiceIcon'),
      settingsBtn: document.getElementById('settingsBtn'),
      settingsModal: document.getElementById('settingsModal'),
      closeSettings: document.getElementById('closeSettings'),
      voiceToggleSettings: document.getElementById('voiceToggleSettings'),
      voiceToggleKnob: document.getElementById('voiceToggleKnob'),
      resetDataBtn: document.getElementById('resetDataBtn'),
      authModal: document.getElementById('authModal'),
      closeAuthModal: document.getElementById('closeAuthModal'),
      loginForm: document.getElementById('loginForm'),
      signupForm: document.getElementById('signupForm'),
      showSignupBtn: document.getElementById('showSignupBtn'),
      showLoginBtn: document.getElementById('showLoginBtn'),
      googleLoginBtn: document.getElementById('googleLoginBtn'),
      loginBtn: document.getElementById('loginBtn'),
      logoutBtn: document.getElementById('logoutBtn'),
      toast: document.getElementById('toast'),
      toastMessage: document.getElementById('toastMessage'),
      weightInput: document.getElementById('weightInput'),
      addWeightBtn: document.getElementById('addWeightBtn'),
      currentWeightDisplay: document.getElementById('currentWeightDisplay'),
      weightChangeDisplay: document.getElementById('weightChangeDisplay'),
      weightChart: document.getElementById('weightChart'),
      targetWeightInput: document.getElementById('targetWeightInput'),
      predictBtn: document.getElementById('predictBtn'),
      predictionResult: document.getElementById('predictionResult'),
      predictedVolumeChange: document.getElementById('predictedVolumeChange'),
      predictionStatus: document.getElementById('predictionStatus'),
      healthScoreCircle: document.getElementById('healthScoreCircle'),
      healthStatusLabel: document.getElementById('healthStatusLabel'),
      healthScoreDesc: document.getElementById('healthScoreDesc'),
      alertsSection: document.getElementById('alertsSection'),
      alertsList: document.getElementById('alertsList'),
      corrCheekTemple: document.getElementById('corrCheekTemple'),
      corrCheekNasolabial: document.getElementById('corrCheekNasolabial'),
      corrTempleNasolabial: document.getElementById('corrTempleNasolabial'),
      exportPDFBtn: document.getElementById('exportPDFBtn'),
      reportModal: document.getElementById('reportModal'),
      closeReportModal: document.getElementById('closeReportModal'),
      reportContent: document.getElementById('reportContent'),
      printReportBtn: document.getElementById('printReportBtn'),
      downloadPDFBtn: document.getElementById('downloadPDFBtn'),
      computeBackendValue: document.getElementById('computeBackendValue'),
      computeFallbackCountValue: document.getElementById('computeFallbackCountValue')
    };
  },

  getCurrentComputeBackendLabel() {
    const backendName = this.computeBackend && typeof this.computeBackend.name === 'string'
      ? this.computeBackend.name
      : '';

    return backendName || 'none';
  },

  getComputeStats() {
    const fallbackCount = Number.isFinite(this.computeFallbackCount) ? this.computeFallbackCount : 0;

    return {
      backend: this.getCurrentComputeBackendLabel(),
      fallbackCount,
      lastFallbackReason: this.lastComputeFallbackReason || null
    };
  },

  updateComputeStatsUI() {
    const stats = this.getComputeStats();

    if (this.elements.computeBackendValue) {
      this.elements.computeBackendValue.textContent = stats.backend;
    }

    if (this.elements.computeFallbackCountValue) {
      this.elements.computeFallbackCountValue.textContent = String(stats.fallbackCount);
    }
  },

  recordComputeFallback(reason) {
    this.computeFallbackCount = (this.computeFallbackCount || 0) + 1;
    this.lastComputeFallbackReason = reason || 'runtime';
    this.updateComputeStatsUI();
  },

  initLanguage() {
    this.elements.langSwitcher.value = I18n.getLanguage();
  },

  initVoiceUI() {
    this.updateVoiceToggle();
  },

  updateVoiceToggle() {
    const enabled = VoiceGuide.isEnabled();
    this.elements.voiceIcon.textContent = enabled ? '🔊' : '🔇';
    
    if (enabled) {
      this.elements.voiceToggleKnob.classList.add('translate-x-6');
      this.elements.voiceToggleSettings.classList.add('bg-emerald-600');
      this.elements.voiceToggleSettings.classList.remove('bg-gray-600');
    } else {
      this.elements.voiceToggleKnob.classList.remove('translate-x-6');
      this.elements.voiceToggleSettings.classList.remove('bg-emerald-600');
      this.elements.voiceToggleSettings.classList.add('bg-gray-600');
    }
  },

  bindEvents() {
    this.elements.captureBtn.addEventListener('click', () => this.capture());
    this.elements.navCapture.addEventListener('click', () => this.showScreen('capture'));
    this.elements.navDashboard.addEventListener('click', () => this.showScreen('dashboard'));
    this.elements.navAnalytics.addEventListener('click', () => this.showScreen('analytics'));
    this.elements.goCaptureBtn.addEventListener('click', () => this.showScreen('capture'));
    this.elements.goCaptureFromAnalyticsBtn?.addEventListener('click', () => this.showScreen('capture'));
    this.elements.closeModal.addEventListener('click', () => this.hideModal());
    this.elements.langSwitcher.addEventListener('change', (e) => this.changeLanguage(e.target.value));
    this.elements.copyDataBtn.addEventListener('click', () => this.copyData());
    
    this.elements.voiceToggle.addEventListener('click', () => this.toggleVoice());
    this.elements.voiceToggleSettings.addEventListener('click', () => this.toggleVoice());
    this.elements.settingsBtn.addEventListener('click', () => this.showSettings());
    this.elements.closeSettings.addEventListener('click', () => this.hideSettings());
    this.elements.resetDataBtn.addEventListener('click', () => this.resetData());
    
    this.elements.loginBtn.addEventListener('click', () => Auth.showLoginModal());
    this.elements.logoutBtn.addEventListener('click', () => Auth.handleLogout());
    this.elements.closeAuthModal.addEventListener('click', () => Auth.hideLoginModal());
    this.elements.showSignupBtn.addEventListener('click', () => Auth.showSignupForm());
    this.elements.showLoginBtn.addEventListener('click', () => Auth.showLoginForm());
    this.elements.googleLoginBtn.addEventListener('click', () => Auth.handleGoogleLogin());
    
    this.elements.loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      Auth.handleLogin();
    });
    
    this.elements.signupForm.addEventListener('submit', (e) => {
      e.preventDefault();
      Auth.handleSignup();
    });
    
    this.elements.addWeightBtn.addEventListener('click', () => this.addWeight());
    this.elements.weightInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.addWeight();
    });
    this.elements.predictBtn.addEventListener('click', () => this.runPrediction());
    this.elements.exportPDFBtn.addEventListener('click', () => this.showReport());
    this.elements.closeReportModal.addEventListener('click', () => this.hideReport());
    this.elements.printReportBtn.addEventListener('click', () => window.print());
    this.elements.downloadPDFBtn.addEventListener('click', () => this.downloadPDF());
    
    this.elements.comparisonModal.addEventListener('click', (e) => {
      if (e.target === this.elements.comparisonModal) this.hideModal();
    });
    
    this.elements.settingsModal.addEventListener('click', (e) => {
      if (e.target === this.elements.settingsModal) this.hideSettings();
    });
    
    this.elements.authModal.addEventListener('click', (e) => {
      if (e.target === this.elements.authModal) Auth.hideLoginModal();
    });
    
    this.elements.reportModal?.addEventListener('click', (e) => {
      if (e.target === this.elements.reportModal) this.hideReport();
    });
    
    window.addEventListener('auth:login', () => this.loadData());
    window.addEventListener('auth:logout', () => this.loadData());
    window.addEventListener('sync:complete', () => this.loadData());
  },

  toggleVoice() {
    VoiceGuide.toggle();
    this.updateVoiceToggle();
  },

  showSettings() {
    this.elements.settingsModal.classList.remove('hidden');
    Auth.updateUI();
  },

  hideSettings() {
    this.elements.settingsModal.classList.add('hidden');
  },

  async resetData() {
    if (!confirm(I18n.t('resetConfirm'))) return;
    
    try {
      await Storage.clearAll();
      if (Auth.isLoggedIn) await Sync.clearCloudData();
      
      this.measurements = [];
      this.weights = [];
      this.baseline = null;
      
      this.loadData();
      this.hideSettings();
      this.showToast(I18n.t('resetSuccess'));
      UI.playSound('nav');
    } catch (error) {
      console.error('Reset failed:', error);
    }
  },

  showToast(message, duration = 3000) {
    this.elements.toastMessage.textContent = message;
    this.elements.toast.classList.remove('hidden');
    setTimeout(() => this.elements.toast.classList.add('hidden'), duration);
  },

  changeLanguage(lang) {
    I18n.setLanguage(lang);
    this.updatePoseIndicator(FaceMeshModule.getCurrentPose());
    this.updateDashboard();
    this.updateAnalytics();
    Visualization.updateChartLabels();
  },

  setupFaceMeshCallbacks() {
    FaceMeshModule.onLandmarksDetected = (landmarks) => {
      if (landmarks) {
        this.updateStatus('tracking');
      } else {
        this.updateStatus('searching');
        this.updatePoseIndicator(null);
      }
    };

    FaceMeshModule.onPoseDetected = (pose) => {
      this.updatePoseIndicator(pose);
      this.handleVoiceGuidance(pose);
    };
  },

  handleVoiceGuidance(pose) {
    if (!VoiceGuide.isEnabled()) return;
    
    if (pose && pose.isGoodPosition) {
      if (this.lastVoiceHint !== 'ready') {
        VoiceGuide.speakReady();
        this.lastVoiceHint = 'ready';
      }
      return;
    }

    const hintKey = VoiceGuide.getHintKeyFromPose(pose);
    if (hintKey && hintKey !== this.lastVoiceHint) {
      VoiceGuide.speakHint(hintKey);
      this.lastVoiceHint = hintKey;
    }
  },

  async loadData() {
    this.measurements = await Storage.getAllMeasurements();
    this.weights = await Storage.getAllWeights();
    this.baseline = await Storage.getBaseline();

    if (this.baseline && !this.isMeasurementVersionCompatible(this.baseline)) {
      this.baseline = null;
    }

    this.updateDashboard();
    this.updateAnalytics();
  },

  async initComputeBackend() {
    const configuredBackend = await this.getConfiguredComputeBackend();
    const requestedBackend = typeof configuredBackend === 'string'
      ? configuredBackend.trim().toLowerCase()
      : '';

    try {
      this.computeBackend = await this.createAndInitComputeBackend(configuredBackend);
      const actualBackend = this.getCurrentComputeBackendLabel();

      if (requestedBackend && requestedBackend !== 'cpu' && actualBackend === 'cpu') {
        this.recordComputeFallback('init');
      } else {
        this.updateComputeStatsUI();
      }
    } catch (error) {
      if (configuredBackend !== 'webgpu') {
        throw error;
      }

      this.computeBackend = await this.createAndInitComputeBackend('cpu');
      this.recordComputeFallback('init');
      this.updateComputeStatsUI();
    }
  },

  async createAndInitComputeBackend(backendName) {
    const root = typeof globalThis === 'object' && globalThis ? globalThis : {};
    const backendLabel = backendName || 'unknown';
    let backend = null;
    let initHandledByFactory = false;

    if (root.ComputeBackendFactory && typeof root.ComputeBackendFactory.createWithInit === 'function') {
      backend = await root.ComputeBackendFactory.createWithInit({ backend: backendName });
      initHandledByFactory = true;
    } else if (root.ComputeBackendFactory && typeof root.ComputeBackendFactory.create === 'function') {
      backend = root.ComputeBackendFactory.create({ backend: backendName });
    } else if (typeof root.createComputeBackend === 'function') {
      backend = root.createComputeBackend({ backend: backendName });
    }

    if (!backend) {
      throw new Error(`${backendLabel} backend is unavailable.`);
    }

    if (typeof backend.isAvailable === 'function') {
      const isAvailable = await backend.isAvailable();
      if (isAvailable === false) {
        throw new Error(`${backendLabel} backend is unavailable.`);
      }
    }

    if (!initHandledByFactory && typeof backend.init === 'function') {
      const initResult = await backend.init();
      if (initResult === null || initResult === false) {
        throw new Error(`${backendLabel} backend init returned unavailable state.`);
      }
    }

    return backend;
  },

  async fallbackComputeBackendToCpu() {
    const previousBackendName = this.getCurrentComputeBackendLabel();
    const cpuBackend = await this.createAndInitComputeBackend('cpu');
    if (!cpuBackend) {
      throw new Error('CPU backend is unavailable for runtime fallback.');
    }

    this.computeBackend = cpuBackend;

    if (previousBackendName !== 'cpu') {
      this.recordComputeFallback('runtime');
    } else {
      this.updateComputeStatsUI();
    }

    return this.computeBackend;
  },

  shouldRunMetricShadowComparison(currentBackendName) {
    if (currentBackendName !== 'webgpu') {
      return false;
    }

    const interval = Number.isFinite(this.METRIC_SHADOW_COMPARE_INTERVAL)
      ? Math.max(1, Math.floor(this.METRIC_SHADOW_COMPARE_INTERVAL))
      : 20;

    this.metricComputeCount = (this.metricComputeCount || 0) + 1;
    return this.metricComputeCount % interval === 0;
  },

  getMetricShadowComparator() {
    const root = typeof globalThis === 'object' && globalThis ? globalThis : {};
    const comparator = root.MetricShadowCompare;

    if (comparator && typeof comparator.withinTolerance === 'function') {
      return comparator;
    }

    return null;
  },

  createRuntimeFallbackError(originalError, fallbackError, backendName) {
    const originalMessage = originalError && originalError.message ? originalError.message : String(originalError);
    const fallbackMessage = fallbackError && fallbackError.message ? fallbackError.message : String(fallbackError);
    const message = `Runtime backend ${backendName || 'unknown'} failed: ${originalMessage}. CPU fallback also failed: ${fallbackMessage}`;

    let wrappedError;
    try {
      wrappedError = new Error(message, { cause: originalError });
    } catch (error) {
      wrappedError = new Error(message);
      wrappedError.cause = originalError;
    }

    wrappedError.originalError = originalError;
    wrappedError.fallbackError = fallbackError;
    return wrappedError;
  },

  async runMetricShadowComparisonGuard(landmarks, pose, backendMetrics) {
    const currentBackendName = this.computeBackend?.name;
    if (!this.shouldRunMetricShadowComparison(currentBackendName)) {
      return backendMetrics;
    }

    const root = typeof globalThis === 'object' && globalThis ? globalThis : {};
    const metricsModule = root.Metrics;

    if (!metricsModule || typeof metricsModule.calculateAllMetrics !== 'function') {
      return backendMetrics;
    }

    const comparator = this.getMetricShadowComparator();
    if (!comparator) {
      return backendMetrics;
    }

    const cpuMetrics = metricsModule.calculateAllMetrics(landmarks, pose);
    const withinTolerance = comparator.withinTolerance(cpuMetrics, backendMetrics, {
      absoluteTolerance: this.METRIC_SHADOW_ABSOLUTE_TOLERANCE,
      relativeTolerance: this.METRIC_SHADOW_RELATIVE_TOLERANCE
    });

    if (withinTolerance) {
      return backendMetrics;
    }

    await this.fallbackComputeBackendToCpu();
    return {
      ...cpuMetrics,
      backend: 'cpu'
    };
  },

  async getConfiguredComputeBackend() {
    const root = typeof globalThis === 'object' && globalThis ? globalThis : {};
    const configuredByGlobal = root.APP_CONFIG?.computeBackend;

    if (typeof configuredByGlobal === 'string' && configuredByGlobal.trim().length > 0) {
      return configuredByGlobal;
    }

    if (Storage && typeof Storage.getSetting === 'function') {
      const configuredByStorage = await Storage.getSetting('computeBackend');
      if (typeof configuredByStorage === 'string' && configuredByStorage.trim().length > 0) {
        return configuredByStorage;
      }
    }

    return 'cpu';
  },

  async computeMetrics(landmarks, pose) {
    if (this.computeBackend && typeof this.computeBackend.run === 'function') {
      try {
        const backendMetrics = await this.computeBackend.run({ landmarks, pose });
        return await this.runMetricShadowComparisonGuard(landmarks, pose, backendMetrics);
      } catch (error) {
        const currentBackendName = this.computeBackend?.name;
        if (currentBackendName === 'cpu') {
          throw error;
        }

        try {
          await this.fallbackComputeBackendToCpu();
          return await this.computeBackend.run({ landmarks, pose });
        } catch (fallbackError) {
          throw this.createRuntimeFallbackError(error, fallbackError, currentBackendName);
        }
      }
    }

    return Metrics.calculateAllMetrics(landmarks, pose);
  },

  async capture() {
    if (this.isCapturing) return;
    if (!FaceMeshModule.isPoseGood()) return;

    this.isCapturing = true;

    try {
      UI.playSound('capture');
      UI.animateButton(this.elements.captureBtn, 'capture');

      const sampleResult = await this.captureMetricSamples();
      if (!sampleResult) {
        this.showToast(I18n.t('holdSteady'));
        return;
      }

      const metrics = {
        ...sampleResult.metrics,
        version: this.METRICS_VERSION
      };

      const measurementData = {
        imageData: sampleResult.imageData,
        landmarks: sampleResult.landmarks,
        metrics,
        pose: sampleResult.pose,
        metricsVersion: this.METRICS_VERSION,
        isBaseline: !this.baseline
      };
      
      const id = await Storage.addMeasurement(measurementData);

      if (!this.baseline) {
        await Storage.setBaseline(id);
        this.baseline = await Storage.getBaseline();
        measurementData.isBaseline = true;
      }

      if (Auth.isLoggedIn) {
        Sync.syncMeasurementToCloud({
          timestamp: Date.now(),
          metrics,
          pose: measurementData.pose,
          metricsVersion: measurementData.metricsVersion,
          isBaseline: measurementData.isBaseline
        });
      }

      UI.playSound('success');
      UI.animateCaptureSuccess(this.elements.captureBtn);

      await this.loadData();
      this.showLastCapture(sampleResult.imageData, metrics);
    } catch (error) {
      console.error('Capture failed:', error);
      this.showToast(I18n.t('positionFace'));
    } finally {
      this.isCapturing = false;
    }
  },

  async captureMetricSamples() {
    const samples = [];
    let attempts = 0;

    while (samples.length < this.CAPTURE_SAMPLE_COUNT && attempts < this.CAPTURE_MAX_ATTEMPTS) {
      attempts += 1;

      if (FaceMeshModule.isPoseGood()) {
        const data = CameraModule.capture();
        const pose = data ? PoseEstimator.calculatePose(data.landmarks) : null;
        const metrics = data ? await this.computeMetrics(data.landmarks, pose) : null;

        if (data && pose?.isGoodPosition && this.isMetricsSnapshotValid(metrics)) {
          samples.push({
            imageData: data.imageData,
            landmarks: data.landmarks,
            pose: { yaw: pose.yaw, pitch: pose.pitch, roll: pose.roll },
            metrics
          });
        }
      }

      if (samples.length < this.CAPTURE_SAMPLE_COUNT) {
        await this.sleep(this.CAPTURE_SAMPLE_INTERVAL_MS);
      }
    }

    if (samples.length < this.CAPTURE_SAMPLE_COUNT) return null;

    const latest = samples[samples.length - 1];
    const averagedLandmarks = this.averageLandmarks(samples.map((sample) => sample.landmarks));
    const metrics = Metrics.averageMetrics(samples.map((sample) => sample.metrics));
    if (!averagedLandmarks || !this.isMetricsSnapshotValid(metrics)) return null;

    const pose = {
      yaw: samples.reduce((sum, sample) => sum + sample.pose.yaw, 0) / samples.length,
      pitch: samples.reduce((sum, sample) => sum + sample.pose.pitch, 0) / samples.length,
      roll: samples.reduce((sum, sample) => sum + sample.pose.roll, 0) / samples.length
    };

    return {
      imageData: latest.imageData,
      landmarks: averagedLandmarks,
      metrics,
      pose
    };
  },

  averageLandmarks(landmarkSamples) {
    if (!Array.isArray(landmarkSamples) || landmarkSamples.length === 0) return null;

    const sampleCount = landmarkSamples.length;
    const pointCount = landmarkSamples[0]?.length;
    if (!pointCount) return null;

    const averaged = [];

    for (let i = 0; i < pointCount; i++) {
      let sumX = 0;
      let sumY = 0;
      let sumZ = 0;

      for (let j = 0; j < sampleCount; j++) {
        const point = landmarkSamples[j]?.[i];
        if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
          return null;
        }

        const zValue = Number.isFinite(point.z) ? point.z : 0;

        sumX += point.x;
        sumY += point.y;
        sumZ += zValue;
      }

      averaged.push({
        x: sumX / sampleCount,
        y: sumY / sampleCount,
        z: sumZ / sampleCount
      });
    }

    return averaged;
  },

  isMetricsSnapshotValid(metrics) {
    if (!metrics) return false;

    return Number.isFinite(metrics.cheek?.left) &&
           Number.isFinite(metrics.cheek?.right) &&
           Number.isFinite(metrics.cheek?.width) &&
           Number.isFinite(metrics.cheek?.average) &&
           Number.isFinite(metrics.temple?.width) &&
           Number.isFinite(metrics.temple?.leftDepth) &&
           Number.isFinite(metrics.temple?.rightDepth) &&
           Number.isFinite(metrics.temple?.average) &&
           Number.isFinite(metrics.nasolabial?.left) &&
           Number.isFinite(metrics.nasolabial?.right) &&
           Number.isFinite(metrics.nasolabial?.average) &&
           Number.isFinite(metrics.overallIndex);
  },

  isMeasurementVersionCompatible(measurement) {
    if (!measurement) return false;

    const version = this.getMeasurementVersion(measurement);
    return version === this.METRICS_VERSION;
  },

  getMeasurementVersion(measurement) {
    if (!measurement) return 1;

    if (Number.isFinite(measurement.metricsVersion)) {
      return measurement.metricsVersion;
    }

    if (Number.isFinite(measurement.metrics?.version)) {
      return measurement.metrics.version;
    }

    return 1;
  },

  getComparableMeasurements() {
    if (!this.baseline) return [];

    const baselineVersion = this.getMeasurementVersion(this.baseline);
    return this.measurements.filter((measurement) => this.getMeasurementVersion(measurement) === baselineVersion);
  },

  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  },

  showLastCapture(imageData, metrics) {
    this.elements.lastCapture.classList.remove('hidden');
    this.elements.lastCaptureImg.src = imageData;
    this.elements.lastCaptureTime.textContent = Utils.formatDate(Date.now());
    const comparableMeasurements = this.getComparableMeasurements();
    
    if (this.baseline && comparableMeasurements.length > 1) {
      const change = Metrics.calculateChange(metrics, this.baseline.metrics);
      this.elements.lastCaptureChange.textContent = change ? Utils.formatChange(change.overall) : I18n.t('baselineSet');
    } else {
      this.elements.lastCaptureChange.textContent = I18n.t('baselineSet');
    }
  },

  updateDashboard() {
    if (!this.baseline) {
      this.elements.noBaseline.classList.remove('hidden');
      this.elements.dashboardContent.classList.add('hidden');
      return;
    }

    this.elements.noBaseline.classList.add('hidden');
    this.elements.dashboardContent.classList.remove('hidden');

    const comparableMeasurements = this.getComparableMeasurements();
    const latest = comparableMeasurements[comparableMeasurements.length - 1];
    const change = Metrics.calculateChange(latest?.metrics, this.baseline.metrics);
    const weeks = Utils.weeksBetween(this.baseline.timestamp, latest?.timestamp || this.baseline.timestamp);

    if (change) {
      this.elements.overallChange.textContent = Utils.formatChange(change.overall);
      this.elements.overallChange.className = `text-2xl font-bold ${change.overall >= 0 ? 'text-emerald-400' : 'text-red-400'}`;
      this.elements.cheekChange.textContent = Utils.formatChange(change.cheek);
      this.elements.templeChange.textContent = Utils.formatChange(change.temple);
    }
    
    if (latest?.metrics) {
      this.elements.cheekAbsolute.textContent = latest.metrics.cheek?.average?.toFixed(2) || '--';
      this.elements.templeAbsolute.textContent = latest.metrics.temple?.average?.toFixed(2) || '--';
      this.elements.nasolabialAbsolute.textContent = latest.metrics.nasolabial?.average?.toFixed(2) || '--';
      this.elements.overallAbsolute.textContent = latest.metrics.overallIndex?.toFixed(2) || '--';
    }
    
    this.elements.weeksTracked.textContent = weeks;

    if (!Visualization.chart) {
      Visualization.initChart(this.elements.trendChart);
    }
    Visualization.updateChart(comparableMeasurements, this.baseline);

    Visualization.renderHistoryList(
      this.elements.historyList,
      comparableMeasurements,
      this.baseline,
      (m) => this.showComparison(m),
      (id) => this.deleteMeasurement(id)
    );
  },

  updateAnalytics() {
    if (!this.baseline) {
      this.elements.analyticsNoBaseline?.classList.remove('hidden');
      this.elements.analyticsContent?.classList.add('hidden');
      return;
    }

    this.elements.analyticsNoBaseline?.classList.add('hidden');
    this.elements.analyticsContent?.classList.remove('hidden');

    const comparableMeasurements = this.getComparableMeasurements();

    this.updateHealthScore(comparableMeasurements);
    this.updateAlerts(comparableMeasurements);
    this.updateWeightDisplay();
    this.updateCorrelations(comparableMeasurements);
  },

  updateHealthScore(measurements) {
    const latest = measurements[measurements.length - 1];
    if (!latest) return;

    const score = Analytics.calculateHealthScore(latest, this.baseline);
    if (score === null) return;

    const status = Analytics.getHealthStatus(score);
    
    this.elements.healthScoreCircle.textContent = score;
    this.elements.healthScoreCircle.style.backgroundColor = status.color;
    this.elements.healthScoreCircle.style.color = '#fff';
    this.elements.healthStatusLabel.textContent = I18n.t(status.label);
    this.elements.healthStatusLabel.style.color = status.color;
    
    const latestChange = Metrics.calculateChange(latest.metrics, this.baseline.metrics);
    this.elements.healthScoreDesc.textContent = latestChange ? 
      `${I18n.t('overallChange')}: ${Utils.formatChange(latestChange.overall)}` : '--';
  },

  updateAlerts(measurements) {
    const alerts = Analytics.generateTrendAlert(measurements, this.baseline);
    
    if (!alerts || alerts.length === 0) {
      this.elements.alertsSection?.classList.add('hidden');
      return;
    }

    this.elements.alertsSection?.classList.remove('hidden');
    this.elements.alertsList.innerHTML = alerts.map(alert => `
      <div class="flex items-center gap-2 p-2 rounded ${alert.type === 'warning' ? 'bg-amber-900/30 text-amber-300' : 'bg-blue-900/30 text-blue-300'}">
        <span>${alert.type === 'warning' ? '⚠️' : 'ℹ️'}</span>
        <span class="text-sm">${alert.message}</span>
      </div>
    `).join('');
  },

  async addWeight() {
    const weight = parseFloat(this.elements.weightInput.value);
    if (!weight || weight <= 0) return;

    await Storage.addWeight(weight);
    this.weights = await Storage.getAllWeights();
    this.elements.weightInput.value = '';
    this.updateWeightDisplay();
    UI.playSound('success');
    this.showToast(I18n.t('addWeight') + ' ' + weight + ' kg');
  },

  updateWeightDisplay() {
    const latestWeight = this.weights[this.weights.length - 1];
    const firstWeight = this.weights[0];

    if (latestWeight) {
      this.elements.currentWeightDisplay.innerHTML = `${latestWeight.weight.toFixed(1)} <span class="text-sm font-normal">kg</span>`;
      
      if (firstWeight && this.weights.length > 1) {
        const change = latestWeight.weight - firstWeight.weight;
        const sign = change >= 0 ? '+' : '';
        this.elements.weightChangeDisplay.innerHTML = `${sign}${change.toFixed(1)} <span class="text-sm font-normal">kg</span>`;
        this.elements.weightChangeDisplay.className = `text-xl font-bold ${change <= 0 ? 'text-emerald-400' : 'text-red-400'}`;
      }
    }

    this.updateWeightChart();
    
    if (latestWeight && this.baseline) {
      this.elements.targetWeightInput.placeholder = `Current: ${latestWeight.weight.toFixed(1)} kg`;
    }
  },

  updateWeightChart() {
    if (!this.elements.weightChart) return;
    
    if (this.weightChart) {
      this.weightChart.destroy();
      this.weightChart = null;
    }

    if (this.weights.length === 0) {
      return;
    }

    const ctx = this.elements.weightChart.getContext('2d');
    const labels = this.weights.map(w => new Date(w.timestamp).toLocaleDateString());
    const data = this.weights.map(w => w.weight);

    this.weightChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: I18n.t('weight'),
          data,
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          fill: true,
          tension: 0.3,
          pointRadius: 3
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 0
        },
        resizeDelay: 100,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: {
            grid: { color: 'rgba(75, 85, 99, 0.3)' },
            ticks: { color: '#9ca3af', maxTicksLimit: 5 }
          },
          y: {
            grid: { color: 'rgba(75, 85, 99, 0.3)' },
            ticks: { color: '#9ca3af' }
          }
        }
      }
    });
  },

  runPrediction() {
    const targetWeight = parseFloat(this.elements.targetWeightInput.value);
    const currentWeight = this.weights[this.weights.length - 1]?.weight;

    if (!targetWeight || !currentWeight || !this.baseline) {
      this.showToast('Please enter current and target weight');
      return;
    }

    const prediction = Analytics.predictVolumeChange(currentWeight, targetWeight, this.baseline.metrics);
    
    if (!prediction) return;

    this.elements.predictionResult.classList.remove('hidden');
    this.elements.predictedVolumeChange.textContent = `-${prediction.predictedVolumeChange}%`;
    
    if (prediction.isRealistic) {
      this.elements.predictionStatus.textContent = I18n.t('realisticGoal');
      this.elements.predictionStatus.className = 'text-sm font-medium text-emerald-400';
    } else {
      this.elements.predictionStatus.textContent = I18n.t('unrealisticGoal');
      this.elements.predictionStatus.className = 'text-sm font-medium text-amber-400';
    }
  },

  updateCorrelations(measurements) {
    const correlations = Analytics.calculateCorrelations(measurements);
    
    if (!correlations) {
      this.elements.corrCheekTemple.textContent = '--';
      this.elements.corrCheekNasolabial.textContent = '--';
      this.elements.corrTempleNasolabial.textContent = '--';
      return;
    }

    const formatCorr = (val) => {
      const abs = Math.abs(val);
      if (abs > 0.7) return `<span class="text-red-400">${val.toFixed(2)}</span>`;
      if (abs > 0.4) return `<span class="text-amber-400">${val.toFixed(2)}</span>`;
      return `<span class="text-emerald-400">${val.toFixed(2)}</span>`;
    };

    this.elements.corrCheekTemple.innerHTML = formatCorr(correlations.cheekTemple);
    this.elements.corrCheekNasolabial.innerHTML = formatCorr(correlations.cheekNasolabial);
    this.elements.corrTempleNasolabial.innerHTML = formatCorr(correlations.templeNasolabial);
  },

  showReport() {
    this.generateReport();
    this.elements.reportModal?.classList.remove('hidden');
  },

  hideReport() {
    this.elements.reportModal?.classList.add('hidden');
  },

  generateReport() {
    const comparableMeasurements = this.getComparableMeasurements();
    const latest = comparableMeasurements[comparableMeasurements.length - 1];
    const change = latest ? Metrics.calculateChange(latest.metrics, this.baseline?.metrics) : null;
    const weeks = this.baseline ? Utils.weeksBetween(this.baseline.timestamp, Date.now()) : 0;
    const healthScore = latest ? Analytics.calculateHealthScore(latest, this.baseline) : null;
    const correlations = Analytics.calculateCorrelations(comparableMeasurements);
    const latestWeight = this.weights[this.weights.length - 1];

    this.elements.reportContent.innerHTML = `
      <div class="mb-6">
        <p class="text-sm text-gray-500" data-i18n="reportDate">Report Date</p>
        <p class="text-lg font-semibold">${new Date().toLocaleDateString()}</p>
      </div>

      <div class="mb-6">
        <h4 class="font-semibold mb-3 text-lg border-b pb-2" data-i18n="reportSummary">Summary</h4>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <p class="text-sm text-gray-500" data-i18n="weeksTracked">Weeks Tracked</p>
            <p class="text-xl font-bold">${weeks}</p>
          </div>
          <div>
            <p class="text-sm text-gray-500" data-i18n="overallChange">Overall Change</p>
            <p class="text-xl font-bold ${change?.overall >= 0 ? 'text-emerald-600' : 'text-red-600'}">${change ? Utils.formatChange(change.overall) : '--'}</p>
          </div>
          <div>
            <p class="text-sm text-gray-500" data-i18n="healthScore">Health Score</p>
            <p class="text-xl font-bold">${healthScore || '--'}/100</p>
          </div>
          <div>
            <p class="text-sm text-gray-500" data-i18n="currentWeight">Current Weight</p>
            <p class="text-xl font-bold">${latestWeight ? latestWeight.weight.toFixed(1) + ' kg' : '--'}</p>
          </div>
        </div>
      </div>

      <div class="mb-6">
        <h4 class="font-semibold mb-3 text-lg border-b pb-2" data-i18n="absoluteValues">Absolute Values</h4>
        <table class="w-full text-sm">
          <tr><td class="py-1 text-gray-600" data-i18n="cheekIndex">Cheek Index</td><td class="py-1 font-mono">${latest?.metrics?.cheek?.average?.toFixed(2) || '--'}</td></tr>
          <tr><td class="py-1 text-gray-600" data-i18n="templeIndex">Temple Index</td><td class="py-1 font-mono">${latest?.metrics?.temple?.average?.toFixed(2) || '--'}</td></tr>
          <tr><td class="py-1 text-gray-600" data-i18n="nasolabialIndex">Nasolabial Index</td><td class="py-1 font-mono">${latest?.metrics?.nasolabial?.average?.toFixed(2) || '--'}</td></tr>
          <tr><td class="py-1 text-gray-600" data-i18n="overallIndex">Overall Index</td><td class="py-1 font-mono">${latest?.metrics?.overallIndex?.toFixed(2) || '--'}</td></tr>
        </table>
      </div>

      ${correlations ? `
      <div class="mb-6">
        <h4 class="font-semibold mb-3 text-lg border-b pb-2" data-i18n="regionalCorrelation">Regional Correlation</h4>
        <table class="w-full text-sm">
          <tr><td class="py-1 text-gray-600" data-i18n="cheekTempleCorrelation">Cheek-Temple</td><td class="py-1">${correlations.cheekTemple.toFixed(2)}</td></tr>
          <tr><td class="py-1 text-gray-600" data-i18n="cheekNasolabialCorrelation">Cheek-Nasolabial</td><td class="py-1">${correlations.cheekNasolabial.toFixed(2)}</td></tr>
          <tr><td class="py-1 text-gray-600" data-i18n="templeNasolabialCorrelation">Temple-Nasolabial</td><td class="py-1">${correlations.templeNasolabial.toFixed(2)}</td></tr>
        </table>
      </div>
      ` : ''}

      <div class="mb-6">
        <h4 class="font-semibold mb-3 text-lg border-b pb-2" data-i18n="reportMeasurements">Measurements</h4>
        <p class="text-sm text-gray-500">Total measurements: ${comparableMeasurements.length}</p>
        <p class="text-sm text-gray-500">Baseline date: ${this.baseline ? Utils.formatDate(this.baseline.timestamp) : '--'}</p>
      </div>

      <div class="text-xs text-gray-400 mt-6">
        <p>Reference: Sharma RK et al. "Radiographic Midfacial Volume Changes in Patients on GLP-1 Agonists" (2025)</p>
        <p>Formula: 7% volume loss per 10kg weight loss</p>
      </div>
    `;
  },

  downloadPDF() {
    window.print();
  },

  async copyData() {
    const text = UI.formatDataForExport(this.measurements, this.baseline);
    const success = await UI.copyToClipboard(text);
    if (success) {
      UI.playSound('copy');
      UI.showCopyFeedback(this.elements.copyDataBtn);
    }
  },

  async deleteMeasurement(id) {
    if (confirm(I18n.t('delete') + '?')) {
      await Storage.deleteMeasurement(id);
      if (this.baseline?.id === id) {
        await Storage.setSetting('baselineId', null);
        this.baseline = null;
      }
      await this.loadData();
    }
  },

  showComparison(measurement) {
    if (!this.baseline) return;
    Visualization.showComparison(this.elements.comparisonModal, this.baseline, measurement);
  },

  hideModal() {
    this.elements.comparisonModal.classList.add('hidden');
  },

  showScreen(screen) {
    UI.playSound('nav');
    
    const screens = ['capture', 'dashboard', 'analytics'];
    const navBtns = [this.elements.navCapture, this.elements.navDashboard, this.elements.navAnalytics];
    const screenEls = [this.elements.captureScreen, this.elements.dashboardScreen, this.elements.analyticsScreen];

    screens.forEach((s, i) => {
      if (screen === s) {
        screenEls[i]?.classList.remove('hidden');
        navBtns[i]?.classList.remove('bg-gray-700');
        navBtns[i]?.classList.add('bg-emerald-600');
        UI.animateButton(navBtns[i], 'nav');
      } else {
        screenEls[i]?.classList.add('hidden');
        navBtns[i]?.classList.remove('bg-emerald-600');
        navBtns[i]?.classList.add('bg-gray-700');
      }
    });
  },

  updateStatus(state, message) {
    const states = {
      ready: { dot: 'bg-emerald-500', text: I18n.t('ready') },
      searching: { dot: 'bg-yellow-500', text: I18n.t('positionFace') },
      tracking: { dot: 'bg-emerald-500', text: I18n.t('faceDetected') },
      error: { dot: 'bg-red-500', text: message || 'Error' }
    };

    const config = states[state] || states.ready;
    this.elements.statusDot.className = `w-3 h-3 rounded-full ${config.dot}`;
    this.elements.statusText.textContent = config.text;
  },

  updatePoseIndicator(pose) {
    if (!pose) {
      this.elements.yawValue.textContent = '--';
      this.elements.pitchValue.textContent = '--';
      this.elements.rollValue.textContent = '--';
      this.elements.yawIcon.className = 'pose-icon text-gray-500';
      this.elements.pitchIcon.className = 'pose-icon text-gray-500';
      this.elements.rollIcon.className = 'pose-icon text-gray-500';
      this.elements.poseHint.textContent = I18n.t('alignFace');
      this.elements.poseReadyBadge.classList.add('hidden');
      this.elements.faceGuide.querySelector('div').className = 'w-64 h-80 border-2 border-dashed border-yellow-400/50 rounded-full';
      this.elements.captureBtn.disabled = true;
      return;
    }

    const status = PoseEstimator.getPoseStatus(pose);
    const hint = this.translateHint(PoseEstimator.getAdjustmentHint(pose));

    this.elements.yawValue.textContent = `${pose.yaw >= 0 ? '+' : ''}${pose.yaw.toFixed(0)}°`;
    this.elements.pitchValue.textContent = `${pose.pitch >= 0 ? '+' : ''}${pose.pitch.toFixed(0)}°`;
    this.elements.rollValue.textContent = `${pose.roll >= 0 ? '+' : ''}${pose.roll.toFixed(0)}°`;

    this.elements.yawIcon.className = `pose-icon ${status.yaw === 'ok' ? 'text-emerald-400' : 'text-red-400'}`;
    this.elements.pitchIcon.className = `pose-icon ${status.pitch === 'ok' ? 'text-emerald-400' : 'text-red-400'}`;
    this.elements.rollIcon.className = `pose-icon ${status.roll === 'ok' ? 'text-emerald-400' : 'text-red-400'}`;

    this.elements.poseHint.textContent = hint;
    this.elements.poseHint.className = `text-xs ${status.overall ? 'text-emerald-400' : 'text-yellow-400'}`;

    if (status.overall) {
      this.elements.poseReadyBadge.classList.remove('hidden');
      this.elements.faceGuide.querySelector('div').className = 'w-64 h-80 border-2 border-dashed border-emerald-400 rounded-full';
      this.elements.captureBtn.disabled = false;
    } else {
      this.elements.poseReadyBadge.classList.add('hidden');
      this.elements.faceGuide.querySelector('div').className = 'w-64 h-80 border-2 border-dashed border-yellow-400/50 rounded-full';
      this.elements.captureBtn.disabled = true;
    }
  },

  translateHint(hint) {
    const hintMap = {
      'Turn left': I18n.t('turnLeft'),
      'Turn right': I18n.t('turnRight'),
      'Tilt up': I18n.t('tiltUp'),
      'Tilt down': I18n.t('tiltDown'),
      'Rotate left': I18n.t('rotateLeft'),
      'Rotate right': I18n.t('rotateRight'),
      'Hold steady': I18n.t('holdSteady'),
      'Position face in guide': I18n.t('alignFace')
    };
    return hintMap[hint] || hint;
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
