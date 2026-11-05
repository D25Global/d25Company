document.addEventListener('DOMContentLoaded', () => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------------------
  // Footer year
  // ------------------------------------------------------------------
  const yearEl = document.getElementById('currentYear');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // ------------------------------------------------------------------
  // Mobile navigation
  // ------------------------------------------------------------------
  const menuToggle = document.getElementById('menuToggle');
  const navMenu = document.getElementById('navMenu');

  const setMenu = (open) => {
    if (!menuToggle || !navMenu) return;
    navMenu.classList.toggle('active', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('nav-open', open);
  };

  if (menuToggle && navMenu) {
    menuToggle.addEventListener('click', () => {
      setMenu(!navMenu.classList.contains('active'));
    });

    navMenu.querySelectorAll('a, button').forEach((el) => {
      el.addEventListener('click', () => setMenu(false));
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 1024) setMenu(false);
    });
  }

  // ------------------------------------------------------------------
  // Header state + hero parallax (single rAF-throttled scroll handler)
  // ------------------------------------------------------------------
  const header = document.querySelector('.site-header');
  const heroVisual = document.getElementById('heroVisual');
  const heroWrap = document.querySelector('.hero-visual-wrap');
  let ticking = false;

  const updateOnScroll = () => {
    if (header) header.classList.toggle('scrolled', window.scrollY > 8);

    if (heroVisual && heroWrap && !reduceMotion) {
      // Measure the wrapper (not the transformed card) to avoid feedback.
      const rect = heroWrap.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh - rect.top) / (vh * 0.9)));
      heroVisual.style.setProperty('--p', p.toFixed(3));
    }
    ticking = false;
  };

  const requestUpdate = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(updateOnScroll);
  };

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate);
  updateOnScroll();

  // ------------------------------------------------------------------
  // Active nav link while scrolling
  // ------------------------------------------------------------------
  const navLinks = Array.from(document.querySelectorAll('.nav-menu a[href^="#"]'));
  const sectionMap = navLinks
    .map((link) => ({ link, section: document.querySelector(link.getAttribute('href')) }))
    .filter((item) => item.section);

  if ('IntersectionObserver' in window && sectionMap.length) {
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        sectionMap.forEach(({ link, section }) => {
          link.classList.toggle('active', section === entry.target);
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });

    sectionMap.forEach(({ section }) => navObserver.observe(section));
  }

  // ------------------------------------------------------------------
  // Scroll reveal (with sibling stagger)
  // ------------------------------------------------------------------
  const revealSelectors = [
    '.hero-content > *',
    '.hero-visual-wrap',
    '.client-strip',
    '.metric-item',
    '.section-header',
    '.cap-card',
    '.chart-wrapper-box',
    '.workforce-chart-card',
    '.wf-stat-card',
    '.leadership-title',
    '.team-card',
    '.delivery-row',
    '.review-card',
    '.cta-box > *'
  ].join(',');

  const revealEls = Array.from(document.querySelectorAll(revealSelectors));

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('in'));
  } else {
    const groups = new Map();
    revealEls.forEach((el) => {
      const parent = el.parentElement;
      const index = groups.get(parent) || 0;
      groups.set(parent, index + 1);
      el.classList.add('reveal');
      el.style.transitionDelay = `${Math.min(index, 5) * 90}ms`;
    });

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        observer.unobserve(entry.target);

        // Clear the stagger delay after the entrance so hover transitions stay snappy.
        setTimeout(() => { entry.target.style.transitionDelay = ''; }, 1400);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    revealEls.forEach((el) => revealObserver.observe(el));
  }

  // ------------------------------------------------------------------
  // Count-up stats
  // ------------------------------------------------------------------
  const counters = document.querySelectorAll('[data-count]');

  const runCounter = (el) => {
    const target = parseFloat(el.dataset.count);
    const suffix = el.dataset.suffix || '';
    const duration = 1600;
    const start = performance.now();

    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      el.textContent = Math.round(target * eased) + (t === 1 ? suffix : '');
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  if (counters.length && !reduceMotion && 'IntersectionObserver' in window) {
    const counterObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        runCounter(entry.target);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.6 });

    counters.forEach((el) => {
      el.textContent = '0' + (el.dataset.suffix || '');
      counterObserver.observe(el);
    });
  }

  // ------------------------------------------------------------------
  // Consultation modal
  // ------------------------------------------------------------------
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalContent = document.getElementById('modalContent');
  const consultForm = document.getElementById('consultForm');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const successCloseBtn = document.getElementById('successCloseBtn');
  const modalTriggers = ['openModalBtn', 'heroCtaBtn', 'ctaModalBtn']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  let lastFocused = null;

  const getFocusable = () =>
    Array.from(modalContent.querySelectorAll(
      'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )).filter((el) => el.offsetParent !== null);

  const openModal = () => {
    if (!modalBackdrop) return;
    lastFocused = document.activeElement;
    modalContent.classList.remove('is-sent');
    modalBackdrop.classList.add('active');
    modalBackdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
      const first = document.getElementById('fieldName');
      if (first) first.focus();
    }, 150);
  };

  const closeModal = () => {
    if (!modalBackdrop) return;
    modalBackdrop.classList.remove('active');
    modalBackdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  };

  modalTriggers.forEach((btn) => btn.addEventListener('click', openModal));
  if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);
  if (successCloseBtn) successCloseBtn.addEventListener('click', closeModal);

  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modalBackdrop && modalBackdrop.classList.contains('active')) closeModal();
      else setMenu(false);
      return;
    }

    // Keep keyboard focus inside the modal while it is open
    if (e.key === 'Tab' && modalBackdrop && modalBackdrop.classList.contains('active')) {
      const focusable = getFocusable();
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  if (consultForm) {
    consultForm.addEventListener('submit', (e) => {
      e.preventDefault();
      consultForm.reset();
      modalContent.classList.add('is-sent');
      if (successCloseBtn) successCloseBtn.focus();
    });
  }

  // ------------------------------------------------------------------
  // Charts
  // ------------------------------------------------------------------
  const initCharts = () => {
    if (typeof Chart === 'undefined') return;

    Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.color = '#6E6A65';

    const RED = '#B81D34';
    const TAUPE = '#A09B94';

    const areaGradient = (rgb) => (context) => {
      const { chart } = context;
      const { ctx, chartArea } = chart;
      if (!chartArea) return `rgba(${rgb}, 0.12)`;
      const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
      gradient.addColorStop(0, `rgba(${rgb}, 0.24)`);
      gradient.addColorStop(1, `rgba(${rgb}, 0)`);
      return gradient;
    };

    const primarySeries = (label, data) => ({
      label,
      data,
      borderColor: RED,
      backgroundColor: areaGradient('184, 29, 52'),
      fill: true,
      tension: 0.4,
      borderWidth: 3,
      pointRadius: 0,
      pointHoverRadius: 7,
      pointHoverBackgroundColor: '#FFFFFF',
      pointHoverBorderColor: RED,
      pointHoverBorderWidth: 3
    });

    const baselineSeries = (label, data) => ({
      label,
      data,
      borderColor: TAUPE,
      borderDash: [6, 6],
      borderWidth: 2,
      fill: false,
      tension: 0.4,
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHoverBackgroundColor: '#FFFFFF',
      pointHoverBorderColor: TAUPE,
      pointHoverBorderWidth: 2
    });

    const views = {
      data: {
        unit: '%',
        data: {
          labels: ['Batch 01', 'Batch 02', 'Batch 03', 'Batch 04', 'Batch 05', 'Batch 06'],
          datasets: [
            primarySeries('Data Integrity Accuracy (%)', [98.2, 98.9, 99.1, 99.4, 99.6, 99.7]),
            baselineSeries('Raw Unsanitized Baseline (%)', [82.0, 83.5, 81.8, 84.0, 82.5, 83.1])
          ]
        }
      },
      model: {
        unit: ' ms',
        data: {
          labels: ['Prompt 1k', 'Prompt 4k', 'Prompt 8k', 'Prompt 16k', 'Prompt 32k'],
          datasets: [
            primarySeries('Quantized D25 Model Latency (ms)', [42, 65, 88, 105, 118]),
            baselineSeries('Standard FP16 Model Latency (ms)', [180, 290, 420, 580, 710])
          ]
        }
      }
    };

    const telemetryCtx = document.getElementById('telemetryChart');
    const btnChartData = document.getElementById('btnChartData');
    const btnChartModel = document.getElementById('btnChartModel');
    let telemetryChart = null;
    let currentUnit = views.data.unit;

    if (telemetryCtx) {
      telemetryChart = new Chart(telemetryCtx, {
        type: 'line',
        data: views.data.data,
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          animation: { duration: reduceMotion ? 0 : 900, easing: 'easeOutQuart' },
          plugins: {
            legend: {
              position: 'top',
              align: 'end',
              labels: {
                usePointStyle: true,
                pointStyle: 'circle',
                boxWidth: 8,
                boxHeight: 8,
                padding: 20,
                color: '#1D1D1F',
                font: { size: 12, weight: '500' }
              }
            },
            tooltip: {
              backgroundColor: '#1D1D1F',
              titleColor: '#FFFFFF',
              bodyColor: '#E5E1DB',
              padding: 14,
              cornerRadius: 14,
              boxPadding: 6,
              usePointStyle: true,
              titleFont: { weight: '600', size: 13 },
              bodyFont: { size: 12 }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              border: { display: false },
              ticks: { padding: 10 }
            },
            y: {
              grid: { color: 'rgba(29, 29, 31, 0.06)' },
              border: { display: false },
              ticks: {
                padding: 10,
                callback: (value) => value + currentUnit
              }
            }
          }
        }
      });
    }

    const setView = (key) => {
      if (!telemetryChart) return;
      currentUnit = views[key].unit;
      telemetryChart.data = views[key].data;
      telemetryChart.update();

      const isData = key === 'data';
      btnChartData.classList.toggle('active', isData);
      btnChartModel.classList.toggle('active', !isData);
      btnChartData.setAttribute('aria-pressed', String(isData));
      btnChartModel.setAttribute('aria-pressed', String(!isData));
    };

    if (btnChartData && btnChartModel) {
      btnChartData.addEventListener('click', () => setView('data'));
      btnChartModel.addEventListener('click', () => setView('model'));
    }

    // Workforce doughnut
    const workforceCtx = document.getElementById('workforceChart');
    if (workforceCtx) {
      new Chart(workforceCtx, {
        type: 'doughnut',
        data: {
          labels: ['AI & ML Engineers', 'Data Cleaning Specialists', 'Full-Stack Web Devs', 'DevOps & Systems'],
          datasets: [{
            data: [45, 35, 40, 20],
            backgroundColor: ['#B81D34', '#6E6862', '#A09B94', '#1D1D1F'],
            borderWidth: 0,
            borderRadius: 10,
            spacing: 4,
            hoverOffset: 8
          }]
        },
        options: {
          responsive: true,
          cutout: '72%',
          animation: { duration: reduceMotion ? 0 : 1100, easing: 'easeOutQuart' },
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                usePointStyle: true,
                pointStyle: 'circle',
                boxWidth: 8,
                boxHeight: 8,
                padding: 18,
                color: '#1D1D1F',
                font: { size: 12, weight: '500' }
              }
            },
            tooltip: {
              backgroundColor: '#1D1D1F',
              padding: 12,
              cornerRadius: 12,
              boxPadding: 6,
              usePointStyle: true
            }
          }
        }
      });
    }
  };

  // Chart.js is loaded with `defer`, so wait for it if it isn't ready yet.
  if (typeof Chart !== 'undefined') {
    initCharts();
  } else {
    window.addEventListener('load', initCharts);
  }
});