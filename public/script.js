document.addEventListener('DOMContentLoaded', () => {
  const apiBaseUrl = ((window.D25_CONFIG && window.D25_CONFIG.apiBaseUrl) || '').replace(/\/$/, '');
  const resetTurnstile = (form) => {
    if (typeof window.resetD25Turnstile === 'function') {
      window.resetD25Turnstile(form);
    }
  };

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

  const consultForm = document.getElementById('consultForm');
  const consultFormStatus = document.getElementById('consultFormStatus');

  if (consultForm && consultFormStatus) {
    consultForm.addEventListener('submit', async (event) => {
      event.preventDefault();

      const submitButton = consultForm.querySelector('button[type="submit"]');
      const formData = new FormData(consultForm);
      submitButton.disabled = true;
      consultFormStatus.textContent = 'Sending your request...';
      consultFormStatus.className = 'form-status';

      try {
        if (!formData.get('cf-turnstile-response')) {
          throw new Error('Please complete the security check and try again.');
        }

        const response = await fetch(`${apiBaseUrl}/api/discovery`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(formData.entries()))
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || 'Unable to send your request. Please try again.');
        }

        consultFormStatus.textContent = result.message;
        consultFormStatus.classList.add('form-status-success');
        consultForm.reset();
        resetTurnstile(consultForm);
      } catch (error) {
        console.error('Discovery request submission failed:', error);
        consultFormStatus.textContent = error.message || 'Unable to send your request. Please try again.';
        consultFormStatus.classList.add('form-status-error');
        resetTurnstile(consultForm);
      } finally {
        submitButton.disabled = false;
      }
    });
  }

  const applicationForm = document.getElementById('applicationForm');
  const applicationFormStatus = document.getElementById('applicationFormStatus');
  const applicationSuccess = document.getElementById('applicationSuccess');

  if (applicationForm && applicationFormStatus && applicationSuccess) {
    const roleField = applicationForm.elements.role;
    const requestedRole = new URLSearchParams(window.location.search).get('role');
    if (requestedRole && Array.from(roleField.options).some(option => option.value === requestedRole)) {
      roleField.value = requestedRole;
    }

    applicationForm.addEventListener('submit', async (event) => {
      event.preventDefault();

      const submitButton = applicationForm.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      applicationFormStatus.textContent = 'Sending your application...';
      applicationFormStatus.className = 'form-status';

      try {
        const formData = new FormData(applicationForm);
        if (!formData.get('cf-turnstile-response')) {
          throw new Error('Please complete the security check and try again.');
        }

        const response = await fetch(`${apiBaseUrl}/api/application`, {
          method: 'POST',
          body: formData
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || 'Unable to send your application. Please try again.');
        }

        applicationForm.closest('main').hidden = true;
        document.querySelector('.site-header').hidden = true;
        document.querySelector('.site-footer').hidden = true;
        applicationSuccess.hidden = false;
      } catch (error) {
        console.error('Job application submission failed:', error);
        applicationFormStatus.textContent = error.message || 'Unable to send your application. Please try again.';
        applicationFormStatus.classList.add('form-status-error');
        resetTurnstile(applicationForm);
        submitButton.disabled = false;
      }
    });
  }

  // Telemetry Line Chart Integration
  const telemetryCtx = document.getElementById('telemetryChart');
  let telemetryChartInstance = null;

  const chartDataCleaning = {
    labels: ['Batch 01', 'Batch 02', 'Batch 03', 'Batch 04', 'Batch 05', 'Batch 06'],
    datasets: [
      {
        label: 'Data Integrity Accuracy (%)',
        data: [98.2, 98.9, 99.1, 99.4, 99.6, 99.7],
        borderColor: '#B81D34',
        backgroundColor: 'rgba(184, 29, 52, 0.08)',
        fill: true,
        tension: 0.2,
        pointBackgroundColor: '#B81D34'
      },
      {
        label: 'Raw Unsanitized Baseline (%)',
        data: [82.0, 83.5, 81.8, 84.0, 82.5, 83.1],
        borderColor: '#6E6862',
        borderDash: [5, 5],
        fill: false,
        tension: 0.2
      }
    ]
  };

  const chartModelLatency = {
    labels: ['Prompt 1k', 'Prompt 4k', 'Prompt 8k', 'Prompt 16k', 'Prompt 32k'],
    datasets: [
      {
        label: 'Quantized D25 Model Latency (ms)',
        data: [42, 65, 88, 105, 118],
        borderColor: '#B81D34',
        backgroundColor: 'rgba(184, 29, 52, 0.08)',
        fill: true,
        tension: 0.2,
        pointBackgroundColor: '#B81D34'
      },
      {
        label: 'Standard FP16 Model Latency (ms)',
        data: [180, 290, 420, 580, 710],
        borderColor: '#6E6862',
        borderDash: [5, 5],
        fill: false,
        tension: 0.2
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
        plugins: {
          legend: {
            position: 'top',
            labels: {
              font: { family: 'Space Grotesk', size: 12 },
              color: '#F4F5F7'
            }
          }
        },
        scales: {
          x: {
            grid: { color: 'rgba(255, 255, 255, 0.12)' },
            ticks: { font: { family: 'JetBrains Mono', size: 11 }, color: '#D5DAE3' }
          },
          y: {
            grid: { color: 'rgba(255, 255, 255, 0.12)' },
            ticks: { font: { family: 'JetBrains Mono', size: 11 }, color: '#D5DAE3' }
          }
        }
      }
    });

    const btnChartData = document.getElementById('btnChartData');
    const btnChartModel = document.getElementById('btnChartModel');

    if (btnChartData && btnChartModel) {
      btnChartData.addEventListener('click', () => {
        btnChartData.classList.add('active');
        btnChartModel.classList.remove('active');
        telemetryChartInstance.data = chartDataCleaning;
        telemetryChartInstance.update();
      });

      btnChartModel.addEventListener('click', () => {
        btnChartModel.classList.add('active');
        btnChartData.classList.remove('active');
        telemetryChartInstance.data = chartModelLatency;
        telemetryChartInstance.update();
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