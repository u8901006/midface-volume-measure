const UI = {
  audioContext: null,

  initAudio() {
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
  },

  playSound(type) {
    if (!this.audioContext) {
      this.initAudio();
    }

    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(this.audioContext.destination);

    const now = this.audioContext.currentTime;

    switch (type) {
      case 'capture':
        oscillator.frequency.setValueAtTime(880, now);
        oscillator.frequency.exponentialRampToValueAtTime(1320, now + 0.1);
        oscillator.type = 'sine';
        gainNode.gain.setValueAtTime(0.3, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        oscillator.start(now);
        oscillator.stop(now + 0.15);
        break;

      case 'nav':
        oscillator.frequency.setValueAtTime(523, now);
        oscillator.type = 'sine';
        gainNode.gain.setValueAtTime(0.15, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
        oscillator.start(now);
        oscillator.stop(now + 0.08);
        break;

      case 'success':
        oscillator.frequency.setValueAtTime(659, now);
        oscillator.frequency.setValueAtTime(784, now + 0.1);
        oscillator.frequency.setValueAtTime(1047, now + 0.2);
        oscillator.type = 'sine';
        gainNode.gain.setValueAtTime(0.25, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
        oscillator.start(now);
        oscillator.stop(now + 0.35);
        break;

      case 'copy':
        oscillator.frequency.setValueAtTime(1047, now);
        oscillator.type = 'sine';
        gainNode.gain.setValueAtTime(0.2, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        oscillator.start(now);
        oscillator.stop(now + 0.1);
        break;
    }
  },

  animateButton(button, type) {
    button.classList.add(`btn-${type}-anim`);
    setTimeout(() => {
      button.classList.remove(`btn-${type}-anim`);
    }, type === 'capture' ? 300 : 200);
  },

  animateCaptureSuccess(button) {
    const originalText = button.textContent;
    button.textContent = '✓';
    button.classList.add('capture-success');
    
    setTimeout(() => {
      button.textContent = originalText;
      button.classList.remove('capture-success');
    }, 1000);
  },

  showCopyFeedback(button) {
    const originalText = button.textContent;
    button.textContent = I18n.t('copied');
    button.classList.add('copy-success');
    
    setTimeout(() => {
      button.textContent = originalText;
      button.classList.remove('copy-success');
    }, 1500);
  },

  async copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      console.error('Copy failed:', err);
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        document.body.removeChild(textarea);
        return true;
      } catch (e) {
        document.body.removeChild(textarea);
        return false;
      }
    }
  },

  formatDataForExport(measurements, baseline) {
    const lines = [];
    const lang = I18n.getLanguage();
    
    lines.push(`GLP-1 Face Track - ${new Date().toISOString().split('T')[0]}`);
    lines.push('');
    lines.push(`${I18n.t('absoluteValues')} (${baseline ? 'Baseline: ' + Utils.formatDate(baseline.timestamp) : 'N/A'})`);
    lines.push('');
    
    if (baseline && baseline.metrics) {
      lines.push(`  ${I18n.t('cheekIndex')}: ${baseline.metrics.cheek?.average?.toFixed(2) || 'N/A'}`);
      lines.push(`  ${I18n.t('templeIndex')}: ${baseline.metrics.temple?.average?.toFixed(2) || 'N/A'}`);
      lines.push(`  ${I18n.t('nasolabialIndex')}: ${baseline.metrics.nasolabial?.average?.toFixed(2) || 'N/A'}`);
      lines.push(`  ${I18n.t('overallIndex')}: ${baseline.metrics.overallIndex?.toFixed(2) || 'N/A'}`);
    }
    
    lines.push('');
    lines.push(I18n.t('history'));
    lines.push('');
    
    measurements.forEach((m, idx) => {
      const change = baseline ? Metrics.calculateChange(m.metrics, baseline.metrics) : null;
      const date = Utils.formatDate(m.timestamp);
      
      lines.push(`[${idx + 1}] ${date}`);
      if (m.metrics) {
        lines.push(`    ${I18n.t('cheekIndex')}: ${m.metrics.cheek?.average?.toFixed(2) || 'N/A'}`);
        lines.push(`    ${I18n.t('templeIndex')}: ${m.metrics.temple?.average?.toFixed(2) || 'N/A'}`);
        lines.push(`    ${I18n.t('nasolabialIndex')}: ${m.metrics.nasolabial?.average?.toFixed(2) || 'N/A'}`);
        if (change) {
          lines.push(`    ${I18n.t('overallChange')}: ${Utils.formatChange(change.overall)}`);
        }
      }
      lines.push('');
    });
    
    return lines.join('\n');
  }
};
