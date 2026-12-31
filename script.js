document.addEventListener('DOMContentLoaded', () => {
  const headers = document.querySelectorAll('.site-header, .product-page-header');
  const updateHeaderScrollState = () => {
    const isScrolled = window.scrollY > 16;
    headers.forEach((header) => {
      header.classList.toggle('is-scrolled', isScrolled);
      header.classList.toggle('scrolled', isScrolled);
    });
  };

  updateHeaderScrollState();
  window.addEventListener('scroll', updateHeaderScrollState, { passive: true });

  const sectionLinks = Array.from(document.querySelectorAll('.site-header a[href*="#"]'));
  const sectionTargets = sectionLinks
    .map((link) => {
      const targetId = new URL(link.href, window.location.href).hash.slice(1);
      return targetId ? document.getElementById(targetId) : null;
    })
    .filter((target) => target && target.tagName !== 'HTML');

  if ('IntersectionObserver' in window && sectionTargets.length > 0) {
    const uniqueTargets = Array.from(new Set(sectionTargets));
    const activeSections = new Set();
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          activeSections.add(entry.target);
        } else {
          activeSections.delete(entry.target);
        }
      });

      const activeTarget = uniqueTargets
        .filter((target) => activeSections.has(target))
        .sort((left, right) => (
          Math.abs(left.getBoundingClientRect().top - 100)
          - Math.abs(right.getBoundingClientRect().top - 100)
        ))[0];
      sectionLinks.forEach((link) => {
        const targetId = new URL(link.href, window.location.href).hash.slice(1);
        const isActive = Boolean(activeTarget && activeTarget.id === targetId);
        link.classList.toggle('is-active', isActive);
        if (isActive) {
          link.setAttribute('aria-current', 'location');
        } else if (link.getAttribute('aria-current') === 'location') {
          link.removeAttribute('aria-current');
        }
      });
    }, {
      rootMargin: '-20% 0px -65% 0px',
      threshold: 0
    });

    uniqueTargets.forEach((target) => sectionObserver.observe(target));
  }

  const pixelMapCanvas = document.querySelector('.pixel-world-map');
  if (pixelMapCanvas) {
    const drawPixelMap = () => {
      const rect = pixelMapCanvas.getBoundingRect?.() || pixelMapCanvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      pixelMapCanvas.width = Math.max(1, Math.round(rect.width * ratio));
      pixelMapCanvas.height = Math.max(1, Math.round(rect.height * ratio));
      const context = pixelMapCanvas.getContext('2d');
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, rect.width, rect.height);

      const continents = [
        [0.10, 0.31, 0.16, 0.24], [0.25, 0.62, 0.09, 0.20],
        [0.43, 0.30, 0.16, 0.18], [0.54, 0.48, 0.11, 0.24],
        [0.68, 0.35, 0.20, 0.17], [0.82, 0.63, 0.09, 0.10]
      ];
      context.fillStyle = 'rgba(142, 174, 220, 0.52)';
      const size = rect.width < 500 ? 4 : 5;
      const gap = rect.width < 500 ? 7 : 8;

      continents.forEach(([x, y, width, height], continentIndex) => {
        for (let py = y * rect.height; py < (y + height) * rect.height; py += gap) {
          for (let px = x * rect.width; px < (x + width) * rect.width; px += gap) {
            const dx = (px - (x + width / 2) * rect.width) / ((width * rect.width) / 2);
            const dy = (py - (y + height / 2) * rect.height) / ((height * rect.height) / 2);
            const variation = ((Math.round(px / gap) * 17 + Math.round(py / gap) * 31 + continentIndex) % 5);
            if (dx * dx + dy * dy < 1 && variation !== 0) {
              context.fillRect(px, py, size, size);
            }
          }
        }
      });
    };

    drawPixelMap();
    window.addEventListener('resize', drawPixelMap);
  }

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReducedMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const spotlightCards = document.querySelectorAll('.cap-card, .product-card, .delivery-row, .job-card');

    spotlightCards.forEach((card) => {
      let frameRequested = false;
      let pointerX = 0;
      let pointerY = 0;

      card.addEventListener('pointermove', (event) => {
        pointerX = event.clientX;
        pointerY = event.clientY;

        if (frameRequested) return;
        frameRequested = true;

        window.requestAnimationFrame(() => {
          const bounds = card.getBoundingClientRect();
          card.style.setProperty('--mouse-x', `${pointerX - bounds.left}px`);
          card.style.setProperty('--mouse-y', `${pointerY - bounds.top}px`);
          frameRequested = false;
        });
      }, { passive: true });

      card.addEventListener('pointerleave', () => {
        card.style.removeProperty('--mouse-x');
        card.style.removeProperty('--mouse-y');
      }, { passive: true });
    });
  }

  const stackMap = document.querySelector('.stack-map');
  if (stackMap) {
    const stackNodes = stackMap.querySelectorAll('.stack-node');
    const stackLines = stackMap.querySelectorAll('.stack-connections line');

    const activateStackNode = (node, index) => {
      stackMap.classList.add('has-active-node');
      stackNodes.forEach((stackNode) => {
        stackNode.classList.toggle('is-active', stackNode === node);
      });
      stackLines.forEach((line, lineIndex) => {
        line.classList.toggle('is-active', lineIndex === index);
      });
    };

    const clearStackNode = () => {
      stackMap.classList.remove('has-active-node');
      stackNodes.forEach((node) => node.classList.remove('is-active'));
      stackLines.forEach((line) => line.classList.remove('is-active'));
    };

    stackNodes.forEach((node, index) => {
      node.addEventListener('pointerenter', () => activateStackNode(node, index));
      node.addEventListener('pointerleave', clearStackNode);
    });
  }

  // Refined viewport reveal motion.
  const revealElements = document.querySelectorAll(
    '.section-header, .cap-card, .product-card, .github-repo-card, .delivery-row, .office-card, .faq-item, .chart-wrapper-box, .world-map-card, .video-card, .job-card, .privacy-section, .noir-showcase-card, .noir-service-card, .noir-mode-card, .d25desk-feature-card, .product-comparison-card'
  );

  revealElements.forEach((element) => element.classList.add('reveal-ready'));

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('reveal-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px' });

    revealElements.forEach((element) => revealObserver.observe(element));
  } else {
    revealElements.forEach((element) => element.classList.add('reveal-visible'));
  }

  // Update Footer Year
  const yearEl = document.getElementById('currentYear');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // Animate benchmark values when they enter the viewport.
  const countUpElements = document.querySelectorAll('.count-up');
  const animateCount = (element) => {
    const target = Number(element.dataset.count);
    const decimals = Number(element.dataset.decimals || 0);

    if (!Number.isFinite(target)) {
      console.error('Invalid count-up target:', element);
      return;
    }

    const duration = 1400;
    const startTime = performance.now();

    const updateCount = (currentTime) => {
      const progress = Math.min((currentTime - startTime) / duration, 1);
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      element.textContent = (target * easedProgress).toFixed(decimals);

      if (progress < 1) {
        requestAnimationFrame(updateCount);
      }
    };

    requestAnimationFrame(updateCount);
  };

  if (countUpElements.length > 0) {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      countUpElements.forEach((element) => {
        const target = Number(element.dataset.count);
        const decimals = Number(element.dataset.decimals || 0);
        element.textContent = target.toFixed(decimals);
      });
    } else {
      const countObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.35 });

      countUpElements.forEach((element) => countObserver.observe(element));
    }
  }

  // Navigation Menu Toggle
  const menuToggle = document.getElementById('menuToggle');
  const navMenu = document.getElementById('navMenu');

  if (menuToggle && navMenu) {
    menuToggle.addEventListener('click', () => {
      const isActive = navMenu.classList.toggle('active');
      menuToggle.setAttribute('aria-expanded', isActive);
    });

    navMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navMenu.classList.remove('active');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Modal Handlers
  const modalBackdrop = document.getElementById('modalBackdrop');
  const openModalBtn = document.getElementById('openModalBtn');
  const heroCtaBtn = document.getElementById('heroCtaBtn');
  const ctaModalBtn = document.getElementById('ctaModalBtn');
  const closeModalBtn = document.getElementById('closeModalBtn');

  const openModal = () => {
    if (modalBackdrop) modalBackdrop.classList.add('active');
  };

  const closeModal = () => {
    if (modalBackdrop) modalBackdrop.classList.remove('active');
  };

  [openModalBtn, heroCtaBtn, ctaModalBtn].forEach(btn => {
    if (btn) btn.addEventListener('click', openModal);
  });

  if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);

  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }

  // Telemetry Line Chart Integration
  const telemetryCtx = document.getElementById('telemetryChart');
  let telemetryChartInstance = null;
  const telemetryGradient = (context) => {
    const { chart } = context;
    const { ctx, chartArea } = chart;
    if (!chartArea) return 'rgba(143, 168, 205, 0.12)';

    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    gradient.addColorStop(0, 'rgba(143, 168, 205, 0.30)');
    gradient.addColorStop(1, 'rgba(143, 168, 205, 0.015)');
    return gradient;
  };

  const telemetryCrosshair = {
    id: 'telemetryCrosshair',
    afterDraw(chart) {
      const activeElement = chart.tooltip && chart.tooltip.getActiveElements()[0];
      if (!activeElement) return;

      const { ctx, chartArea } = chart;
      const x = activeElement.element.x;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, chartArea.top);
      ctx.lineTo(x, chartArea.bottom);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(175, 194, 227, 0.38)';
      ctx.setLineDash([3, 5]);
      ctx.stroke();
      ctx.restore();
    }
  };

  const chartDataCleaning = {
    labels: ['Batch 01', 'Batch 02', 'Batch 03', 'Batch 04', 'Batch 05', 'Batch 06'],
    datasets: [
      {
        label: 'Data Integrity Accuracy (%)',
        data: [98.2, 98.9, 99.1, 99.4, 99.6, 99.7],
        borderColor: '#AFC2E3',
        backgroundColor: telemetryGradient,
        fill: true,
        tension: 0.35,
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHitRadius: 12,
        pointBackgroundColor: '#E8EEF8',
        pointBorderColor: '#AFC2E3',
        pointHoverBorderWidth: 2
      },
      {
        label: 'Raw Unsanitized Baseline (%)',
        data: [82.0, 83.5, 81.8, 84.0, 82.5, 83.1],
        borderColor: 'rgba(189, 199, 215, 0.58)',
        borderDash: [5, 5],
        fill: false,
        tension: 0.35,
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 3,
        pointHitRadius: 12,
        pointBackgroundColor: '#BDC7D7'
      }
    ]
  };

  const chartModelLatency = {
    labels: ['Prompt 1k', 'Prompt 4k', 'Prompt 8k', 'Prompt 16k', 'Prompt 32k'],
    datasets: [
      {
        label: 'Quantized D25 Model Latency (ms)',
        data: [42, 65, 88, 105, 118],
        borderColor: '#AFC2E3',
        backgroundColor: telemetryGradient,
        fill: true,
        tension: 0.35,
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHitRadius: 12,
        pointBackgroundColor: '#E8EEF8',
        pointBorderColor: '#AFC2E3',
        pointHoverBorderWidth: 2
      },
      {
        label: 'Standard FP16 Model Latency (ms)',
        data: [180, 290, 420, 580, 710],
        borderColor: 'rgba(189, 199, 215, 0.58)',
        borderDash: [5, 5],
        fill: false,
        tension: 0.35,
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 3,
        pointHitRadius: 12,
        pointBackgroundColor: '#BDC7D7'
      }
    ]
  };

  if (telemetryCtx && typeof Chart !== 'undefined') {
    telemetryChartInstance = new Chart(telemetryCtx, {
      type: 'line',
      data: chartDataCleaning,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: prefersReducedMotion ? 0 : 700,
          easing: 'easeOutQuart'
        },
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            position: 'top',
            labels: {
              usePointStyle: true,
              pointStyle: 'circle',
              padding: 18,
              font: { family: 'Space Grotesk', size: 11 },
              color: '#C6D0DF'
            }
          },
          tooltip: {
            mode: 'index',
            intersect: false,
            backgroundColor: 'rgba(13, 20, 33, 0.96)',
            borderColor: 'rgba(255, 255, 255, 0.14)',
            borderWidth: 1,
            titleColor: '#FFFFFF',
            bodyColor: '#D5DDEA',
            titleFont: { family: 'Space Grotesk', size: 12, weight: '600' },
            bodyFont: { family: 'JetBrains Mono', size: 10 },
            padding: 12,
            cornerRadius: 10,
            displayColors: false,
            caretSize: 5
          }
        },
        scales: {
          x: {
            grid: { color: 'rgba(255, 255, 255, 0.055)', drawTicks: false },
            border: { display: false },
            ticks: { padding: 10, font: { family: 'JetBrains Mono', size: 10 }, color: '#9DA8BA' }
          },
          y: {
            grid: { color: 'rgba(255, 255, 255, 0.055)', drawTicks: false },
            border: { display: false },
            ticks: { padding: 10, font: { family: 'JetBrains Mono', size: 10 }, color: '#9DA8BA' }
          }
        }
      },
      plugins: [telemetryCrosshair]
    });

    const btnChartData = document.getElementById('btnChartData');
    const btnChartModel = document.getElementById('btnChartModel');

    if (btnChartData && btnChartModel) {
      btnChartData.setAttribute('aria-pressed', 'true');
      btnChartModel.setAttribute('aria-pressed', 'false');

      const updateTelemetryChart = (data, activeButton, inactiveButton) => {
        btnChartData.classList.toggle('active', activeButton === btnChartData);
        btnChartModel.classList.toggle('active', activeButton === btnChartModel);
        btnChartData.setAttribute('aria-pressed', String(activeButton === btnChartData));
        btnChartModel.setAttribute('aria-pressed', String(activeButton === btnChartModel));
        telemetryChartInstance.options.animation.duration = prefersReducedMotion ? 0 : 700;
        telemetryChartInstance.data = data;
        telemetryChartInstance.update();
      };

      btnChartData.addEventListener('click', () => {
        updateTelemetryChart(chartDataCleaning, btnChartData, btnChartModel);
      });

      btnChartModel.addEventListener('click', () => {
        updateTelemetryChart(chartModelLatency, btnChartModel, btnChartData);
      });
    }
  }

  // Workforce Doughnut Chart Integration
  const workforceCtx = document.getElementById('workforceChart');
  if (workforceCtx && typeof Chart !== 'undefined') {
    new Chart(workforceCtx, {
      type: 'doughnut',
      data: {
        labels: ['AI & ML Engineers', 'Data Cleaning Specialists', 'Full-Stack Web Devs', 'DevOps & Systems'],
        datasets: [{
          data: [45, 35, 40, 20],
          backgroundColor: [
            '#B81D34',
            '#6E6862',
            '#4A4540',
            '#1A1816'
          ],
          borderWidth: 2,
          borderColor: '#FFFFFF'
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { family: 'Inter', size: 11 },
              color: '#1A1816'
            }
          }
        }
      }
    });
  }
});