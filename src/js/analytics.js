const Analytics = {
  VOLUME_LOSS_PER_10KG: 7,

  calculateHealthScore(metrics, baseline) {
    if (!metrics || !baseline) return null;

    const change = Metrics.calculateChange(metrics, baseline.metrics);
    if (!change) return null;

    const overallChange = Math.abs(change.overall);
    
    let score = 100;
    
    if (overallChange > 15) {
      score = 50;
    } else if (overallChange > 10) {
      score = 65;
    } else if (overallChange > 5) {
      score = 80;
    } else if (overallChange > 2) {
      score = 90;
    }

    const cheekImbalance = Math.abs(metrics.cheek?.left - metrics.cheek?.right);
    if (cheekImbalance > 1) {
      score -= 5;
    }

    const templeImbalance = Math.abs(metrics.temple?.leftDepth - metrics.temple?.rightDepth);
    if (templeImbalance > 1) {
      score -= 5;
    }

    return Math.max(0, Math.min(100, score));
  },

  getHealthStatus(score) {
    if (score >= 90) return { status: 'excellent', color: '#10b981', label: 'healthExcellent' };
    if (score >= 75) return { status: 'good', color: '#22c55e', label: 'healthGood' };
    if (score >= 60) return { status: 'fair', color: '#eab308', label: 'healthFair' };
    if (score >= 40) return { status: 'concern', color: '#f97316', label: 'healthConcern' };
    return { status: 'alert', color: '#ef4444', label: 'healthAlert' };
  },

  calculateCorrelations(measurements) {
    if (!measurements || measurements.length < 2) return null;

    const cheekValues = [];
    const templeValues = [];
    const nasolabialValues = [];
    const overallValues = [];

    measurements.forEach(m => {
      if (m.metrics) {
        cheekValues.push(m.metrics.cheek?.average || 0);
        templeValues.push(m.metrics.temple?.average || 0);
        nasolabialValues.push(m.metrics.nasolabial?.average || 0);
        overallValues.push(m.metrics.overallIndex || 0);
      }
    });

    return {
      cheekTemple: this.pearsonCorrelation(cheekValues, templeValues),
      cheekNasolabial: this.pearsonCorrelation(cheekValues, nasolabialValues),
      templeNasolabial: this.pearsonCorrelation(templeValues, nasolabialValues)
    };
  },

  pearsonCorrelation(x, y) {
    const n = Math.min(x.length, y.length);
    if (n < 2) return 0;

    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;

    for (let i = 0; i < n; i++) {
      sumX += x[i];
      sumY += y[i];
      sumXY += x[i] * y[i];
      sumX2 += x[i] * x[i];
      sumY2 += y[i] * y[i];
    }

    const numerator = n * sumXY - sumX * sumY;
    const denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));

    if (denominator === 0) return 0;
    return numerator / denominator;
  },

  predictVolumeChange(currentWeight, targetWeight, baselineMetrics) {
    if (!baselineMetrics) return null;

    const weightLoss = currentWeight - targetWeight;
    const predictedVolumeLoss = (weightLoss / 10) * this.VOLUME_LOSS_PER_10KG;

    return {
      weightLoss: weightLoss.toFixed(1),
      predictedVolumeChange: predictedVolumeLoss.toFixed(1),
      predictedCheekLoss: predictedVolumeLoss * 1.1 * (baselineMetrics.cheek?.average / (baselineMetrics.overallIndex || 1)),
      predictedTempleLoss: predictedVolumeLoss * 0.7 * (baselineMetrics.temple?.average / (baselineMetrics.overallIndex || 1)),
      isRealistic: weightLoss > 0 && weightLoss <= currentWeight * 0.3
    };
  },

  calculateWeightVolumeCorrelation(measurements, weights) {
    if (!measurements || !weights || measurements.length < 2) return null;

    const pairedData = [];
    
    measurements.forEach(m => {
      const mDate = new Date(m.timestamp).toDateString();
      const weight = weights.find(w => new Date(w.timestamp).toDateString() === mDate);
      if (weight && m.metrics) {
        pairedData.push({
          weight: weight.weight,
          volume: m.metrics.overallIndex
        });
      }
    });

    if (pairedData.length < 2) return null;

    const weights_arr = pairedData.map(d => d.weight);
    const volumes = pairedData.map(d => d.volume);

    return {
      correlation: this.pearsonCorrelation(weights_arr, volumes),
      dataPoints: pairedData.length,
      pairedData
    };
  },

  generateTrendAlert(measurements, baseline) {
    if (!measurements || measurements.length < 2 || !baseline) return null;

    const alerts = [];
    const recentMeasurements = measurements.slice(-4);
    const change = Metrics.calculateChange(recentMeasurements[recentMeasurements.length - 1]?.metrics, baseline.metrics);

    if (!change) return null;

    if (Math.abs(change.overall) > 15) {
      alerts.push({
        type: 'warning',
        key: 'alertRapidChange',
        message: I18n.t('alertRapidChange')
      });
    }

    if (change.overall < -10) {
      const weeksTracked = Utils.weeksBetween(baseline.timestamp, Date.now());
      if (weeksTracked < 4) {
        alerts.push({
          type: 'info',
          key: 'alertFastLoss',
          message: I18n.t('alertFastLoss')
        });
      }
    }

    const latestMetrics = recentMeasurements[recentMeasurements.length - 1]?.metrics;
    if (latestMetrics) {
      const cheekImbalance = Math.abs((latestMetrics.cheek?.left || 0) - (latestMetrics.cheek?.right || 0));
      if (cheekImbalance > 2) {
        alerts.push({
          type: 'info',
          key: 'alertAsymmetry',
          message: I18n.t('alertAsymmetry')
        });
      }
    }

    return alerts.length > 0 ? alerts : null;
  },

  getChangeRate(measurements, baseline) {
    if (!measurements || measurements.length < 2 || !baseline) return null;

    const firstMeasurement = measurements[0];
    const lastMeasurement = measurements[measurements.length - 1];

    const firstChange = Metrics.calculateChange(firstMeasurement.metrics, baseline.metrics);
    const lastChange = Metrics.calculateChange(lastMeasurement.metrics, baseline.metrics);

    if (!firstChange || !lastChange) return null;

    const weeksDiff = Utils.weeksBetween(firstMeasurement.timestamp, lastMeasurement.timestamp);
    if (weeksDiff === 0) return null;

    const volumeChangeRate = (lastChange.overall - firstChange.overall) / weeksDiff;

    return {
      weeklyRate: volumeChangeRate.toFixed(2),
      monthlyProjection: (volumeChangeRate * 4).toFixed(1),
      trend: volumeChangeRate < 0 ? 'decreasing' : 'stable'
    };
  }
};
