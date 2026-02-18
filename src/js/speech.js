const VoiceGuide = {
  enabled: false,
  lastSpokenKey: null,
  lastSpokenTime: 0,
  minInterval: 2000,

  LANG_MAP: {
    'en': 'en-US',
    'zh-TW': 'zh-TW',
    'ja': 'ja-JP'
  },

  init() {
    const saved = localStorage.getItem('glp1facetrack_voice');
    this.enabled = saved === 'true';
  },

  isEnabled() {
    return this.enabled;
  },

  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem('glp1facetrack_voice', this.enabled);
    return this.enabled;
  },

  getLangCode() {
    return this.LANG_MAP[I18n.getLanguage()] || 'en-US';
  },

  canSpeak(key) {
    if (!this.enabled) return false;
    if (!key) return false;
    
    const now = Date.now();
    if (this.lastSpokenKey === key && (now - this.lastSpokenTime) < this.minInterval) {
      return false;
    }
    
    return true;
  },

  speak(key) {
    if (!this.canSpeak(key)) return;

    if (!('speechSynthesis' in window)) {
      console.warn('Speech synthesis not supported');
      return;
    }

    window.speechSynthesis.cancel();

    const text = I18n.t(key);
    if (!text || text === key) return;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = this.getLangCode();
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 0.8;

    utterance.onerror = (e) => {
      if (e.error !== 'interrupted') {
        console.warn('Speech error:', e.error);
      }
    };

    this.lastSpokenKey = key;
    this.lastSpokenTime = Date.now();

    window.speechSynthesis.speak(utterance);
  },

  speakHint(hintKey) {
    const keyMap = {
      'turnLeft': 'voiceTurnLeft',
      'turnRight': 'voiceTurnRight',
      'tiltUp': 'voiceTiltUp',
      'tiltDown': 'voiceTiltDown',
      'rotateLeft': 'voiceRotateLeft',
      'rotateRight': 'voiceRotateRight',
      'holdSteady': 'voiceHoldSteady'
    };
    
    const speechKey = keyMap[hintKey];
    if (speechKey) {
      this.speak(speechKey);
    }
  },

  speakReady() {
    this.speak('voiceReady');
  },

  getHintKeyFromPose(pose) {
    if (!pose) return null;

    const t = PoseEstimator.TOLERANCE;

    if (pose.yaw > t.yaw) return 'turnRight';
    if (pose.yaw < -t.yaw) return 'turnLeft';
    if (pose.pitch > t.pitch) return 'tiltUp';
    if (pose.pitch < -t.pitch) return 'tiltDown';
    if (pose.roll > t.roll) return 'rotateRight';
    if (pose.roll < -t.roll) return 'rotateLeft';

    return null;
  },

  guideFromPose(pose) {
    if (!this.enabled) return;

    if (pose && pose.isGoodPosition) {
      this.speakReady();
      return;
    }

    const hintKey = this.getHintKeyFromPose(pose);
    if (hintKey) {
      this.speakHint(hintKey);
    }
  }
};
