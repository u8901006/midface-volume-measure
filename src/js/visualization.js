const Visualization = {
  chart: null,

  initChart(canvas) {
    const ctx = canvas.getContext('2d');
    
    this.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: I18n.t('overallIndex'),
            data: [],
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            fill: true,
            tension: 0.3,
            pointRadius: 4,
            pointHoverRadius: 6
          },
          {
            label: I18n.t('cheekIndex'),
            data: [],
            borderColor: '#3b82f6',
            borderDash: [5, 5],
            fill: false,
            tension: 0.3,
            pointRadius: 3
          },
          {
            label: I18n.t('templeIndex'),
            data: [],
            borderColor: '#f59e0b',
            borderDash: [5, 5],
            fill: false,
            tension: 0.3,
            pointRadius: 3
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        interaction: {
          intersect: false,
          mode: 'index'
        },
        plugins: {
          legend: {
            display: true,
            position: 'bottom',
            labels: {
              color: '#9ca3af',
              usePointStyle: true,
              padding: 15
            }
          },
          tooltip: {
            backgroundColor: '#1f2937',
            titleColor: '#fff',
            bodyColor: '#9ca3af',
            callbacks: {
              label: (context) => {
                return `${context.dataset.label}: ${Utils.formatChange(context.parsed.y)}`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: {
              color: 'rgba(75, 85, 99, 0.3)'
            },
            ticks: {
              color: '#9ca3af'
            }
          },
          y: {
            grid: {
              color: 'rgba(75, 85, 99, 0.3)'
            },
            ticks: {
              color: '#9ca3af',
              callback: (value) => `${value > 0 ? '+' : ''}${value}%`
            }
          }
        }
      }
    });
  },

  updateChartLabels() {
    if (this.chart) {
      this.chart.data.datasets[0].label = I18n.t('overallIndex');
      this.chart.data.datasets[1].label = I18n.t('cheekIndex');
      this.chart.data.datasets[2].label = I18n.t('templeIndex');
      this.chart.update();
    }
  },

  updateChart(measurements, baseline) {
    if (!this.chart || !baseline) return;

    const labels = [];
    const overallData = [];
    const cheekData = [];
    const templeData = [];

    measurements.forEach(m => {
      const change = Metrics.calculateChange(m.metrics, baseline.metrics);
      if (change) {
        labels.push(new Date(m.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
        overallData.push(change.overall);
        cheekData.push(change.cheek);
        templeData.push(change.temple);
      }
    });

    this.chart.data.labels = labels;
    this.chart.data.datasets[0].data = overallData;
    this.chart.data.datasets[1].data = cheekData;
    this.chart.data.datasets[2].data = templeData;
    this.chart.update();
  },

  renderHistoryList(container, measurements, baseline, onCompare, onDelete) {
    container.innerHTML = '';

    measurements.slice().reverse().forEach((m, idx) => {
      const change = Metrics.calculateChange(m.metrics, baseline?.metrics);
      const div = document.createElement('div');
      div.className = 'p-3 flex items-center gap-3 hover:bg-gray-700 cursor-pointer';
      
      const dateStr = new Date(m.timestamp).toLocaleDateString(I18n.getLanguage() === 'ja' ? 'ja-JP' : I18n.getLanguage() === 'zh-TW' ? 'zh-TW' : 'en-US', { month: 'short', day: 'numeric' });
      
      div.innerHTML = `
        <div class="w-10 h-10 bg-gray-600 rounded flex items-center justify-center text-xs">
          ${dateStr}
        </div>
        <div class="flex-1">
          <p class="text-sm">${Utils.formatDate(m.timestamp)}</p>
          <p class="text-xs text-gray-400">
            ${change ? `${I18n.t('overallChange')}: ${Utils.formatChange(change.overall)}` : I18n.t('baseline')}
          </p>
        </div>
        <button class="delete-btn text-red-400 hover:text-red-300 p-2" data-id="${m.id}">✕</button>
      `;

      div.addEventListener('click', (e) => {
        if (!e.target.classList.contains('delete-btn')) {
          onCompare(m);
        }
      });

      const deleteBtn = div.querySelector('.delete-btn');
      deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onDelete(m.id);
      });

      container.appendChild(div);
    });
  },

  showComparison(modal, baseline, current) {
    const baselineImg = document.getElementById('compareBaseline');
    const currentImg = document.getElementById('compareCurrent');
    const metricsDiv = document.getElementById('comparisonMetrics');

    baselineImg.src = baseline.imageData;
    currentImg.src = current.imageData;

    const change = Metrics.calculateChange(current.metrics, baseline.metrics);

    metricsDiv.innerHTML = `
      <div class="grid grid-cols-3 gap-4 text-center">
        <div>
          <p class="text-xs text-gray-400">${I18n.t('overallIndex')}</p>
          <p class="text-lg font-bold ${change.overall >= 0 ? 'text-emerald-400' : 'text-red-400'}">
            ${Utils.formatChange(change.overall)}
          </p>
        </div>
        <div>
          <p class="text-xs text-gray-400">${I18n.t('cheekIndex')}</p>
          <p class="text-lg font-bold ${change.cheek >= 0 ? 'text-emerald-400' : 'text-red-400'}">
            ${Utils.formatChange(change.cheek)}
          </p>
        </div>
        <div>
          <p class="text-xs text-gray-400">${I18n.t('templeIndex')}</p>
          <p class="text-lg font-bold ${change.temple >= 0 ? 'text-emerald-400' : 'text-red-400'}">
            ${Utils.formatChange(change.temple)}
          </p>
        </div>
      </div>
      <p class="text-xs text-gray-400 mt-3 text-center">
        ${I18n.t('weeksApart')}: ${Utils.weeksBetween(baseline.timestamp, current.timestamp)}
      </p>
    `;

    modal.classList.remove('hidden');
  }
};
