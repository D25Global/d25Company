document.addEventListener('DOMContentLoaded', () => {
  const ditherCanvas = document.querySelector('.hero-dither-canvas');
  const ditherSource = document.querySelector('.hero-dither-source');

  if (ditherCanvas && ditherSource) {
    const renderDitherImage = () => {
      const width = 320;
      const height = 180;
      const context = ditherCanvas.getContext('2d', { willReadFrequently: true });

      if (!context) {
        console.error('Unable to create the hero dither canvas context.');
        return;
      }

      ditherCanvas.width = width;
      ditherCanvas.height = height;

      const sourceAspect = ditherSource.naturalWidth / ditherSource.naturalHeight;
      const targetAspect = width / height;
      let sourceX = 0;
      let sourceY = 0;
      let sourceWidth = ditherSource.naturalWidth;
      let sourceHeight = ditherSource.naturalHeight;

      if (sourceAspect > targetAspect) {
        sourceWidth = ditherSource.naturalHeight * targetAspect;
        sourceX = (ditherSource.naturalWidth - sourceWidth) / 2;
      } else {
        sourceHeight = ditherSource.naturalWidth / targetAspect;
        sourceY = (ditherSource.naturalHeight - sourceHeight) / 2;
      }

      context.drawImage(
        ditherSource,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        width,
        height
      );

      const imageData = context.getImageData(0, 0, width, height);
      const pixels = imageData.data;
      const palette = [
        { level: 13, color: [11, 17, 32] },
        { level: 48, color: [24, 38, 61] },
        { level: 94, color: [49, 68, 99] },
        { level: 151, color: [99, 123, 164] },
        { level: 218, color: [177, 195, 225] }
      ];

      const addError = (pixelIndex, error, amount) => {
        for (let channel = 0; channel < 3; channel += 1) {
          pixels[pixelIndex + channel] = Math.max(
            0,
            Math.min(255, pixels[pixelIndex + channel] + error * amount)
          );
        }
      };

      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const index = (y * width + x) * 4;
          const luminance = (
            pixels[index] * 0.299
            + pixels[index + 1] * 0.587
            + pixels[index + 2] * 0.114
          );
          let paletteIndex = 0;
          for (let candidate = 1; candidate < palette.length; candidate += 1) {
            if (Math.abs(luminance - palette[candidate].level) < Math.abs(luminance - palette[paletteIndex].level)) {
              paletteIndex = candidate;
            }
          }
          const selected = palette[paletteIndex];
          const error = luminance - selected.level;

          pixels[index] = selected.color[0];
          pixels[index + 1] = selected.color[1];
          pixels[index + 2] = selected.color[2];
          pixels[index + 3] = 255;

          if (x + 1 < width) addError(index + 4, error, 7 / 16);
          if (y + 1 < height) {
            if (x > 0) addError(index + (width - 1) * 4, error, 3 / 16);
            addError(index + width * 4, error, 5 / 16);
            if (x + 1 < width) addError(index + (width + 1) * 4, error, 1 / 16);
          }
        }
      }

      context.putImageData(imageData, 0, 0);
      ditherCanvas.classList.add('hero-dither-ready');
    };

    if (ditherSource.complete) {
      if (ditherSource.naturalWidth > 0) {
        renderDitherImage();
      } else {
        console.error('Unable to load the hero dither source image:', ditherSource.src);
      }
    } else {
      ditherSource.addEventListener('load', renderDitherImage, { once: true });
      ditherSource.addEventListener('error', () => {
        console.error('Unable to load the hero dither source image:', ditherSource.src);
      }, { once: true });
    }
  }

  // Update Footer Year
  const yearEl = document.getElementById('currentYear');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  const videoPlayerDialog = document.getElementById('videoPlayerDialog');
  const videoPlayerFrame = document.getElementById('videoPlayerFrame');
  const videoPlayerTitle = document.getElementById('videoPlayerTitle');
  const closeVideoPlayer = document.getElementById('closeVideoPlayer');
  const canShowVideoDialog = videoPlayerDialog
    && typeof videoPlayerDialog.showModal === 'function'
    && typeof videoPlayerDialog.close === 'function';
  let activeVideoTrigger = null;

  if (canShowVideoDialog && videoPlayerFrame && videoPlayerTitle && closeVideoPlayer) {
    const closePlayer = () => {
      if (!videoPlayerDialog.open) return;
      videoPlayerFrame.replaceChildren();
      videoPlayerDialog.close();
    };

    closeVideoPlayer.addEventListener('click', closePlayer);
    videoPlayerDialog.addEventListener('click', (event) => {
      if (event.target === videoPlayerDialog) closePlayer();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !videoPlayerDialog.open) return;
      event.preventDefault();
      closePlayer();
    });
    videoPlayerDialog.addEventListener('close', () => {
      videoPlayerFrame.replaceChildren();
      if (activeVideoTrigger) activeVideoTrigger.focus();
      activeVideoTrigger = null;
    });
  }

  document.querySelectorAll('.video-preview[data-video-id]').forEach((preview) => {
    const playButton = preview.querySelector('.video-play-button');
    const videoId = preview.dataset.videoId;
    const videoTitle = preview.dataset.videoTitle;

    if (
      !playButton
      || !canShowVideoDialog
      || !videoPlayerFrame
      || !videoPlayerTitle
      || !closeVideoPlayer
      || !/^[A-Za-z0-9_-]{11}$/.test(videoId || '')
      || !videoTitle
    ) {
      console.error('Blog video preview is missing valid embed data:', preview);
      return;
    }

    preview.addEventListener('click', () => {
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
      iframe.title = `${videoTitle} video player`;
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.allowFullscreen = true;

      activeVideoTrigger = playButton;
      videoPlayerTitle.textContent = videoTitle;
      videoPlayerFrame.replaceChildren(iframe);
      videoPlayerDialog.showModal();
    });
  });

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
  const consultForm = document.getElementById('consultForm');
  const contactMessage = document.getElementById('fieldNotes');
  const messageCount = document.getElementById('messageCount');
  const contactFormStatus = document.getElementById('contactFormStatus');
  let modalTrigger = null;

  const openModal = (trigger) => {
    if (!modalBackdrop) return;
    modalTrigger = trigger;
    modalBackdrop.classList.add('active');
    modalBackdrop.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    const modalContent = modalBackdrop.querySelector('.modal-content');
    if (modalContent) modalContent.scrollTop = 0;
    modalBackdrop.focus();
    window.setTimeout(() => {
      if (modalBackdrop.classList.contains('active') && closeModalBtn) closeModalBtn.focus();
    }, 80);
  };

  const closeModal = () => {
    if (!modalBackdrop) return;
    modalBackdrop.classList.remove('active');
    modalBackdrop.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    if (modalTrigger) modalTrigger.focus();
  };

  [openModalBtn, heroCtaBtn, ctaModalBtn].forEach(btn => {
    if (btn) btn.addEventListener('click', () => openModal(btn));
  });

  if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);

  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }

  document.addEventListener('keydown', (event) => {
    if (!modalBackdrop || !modalBackdrop.classList.contains('active')) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
      return;
    }

    if (event.key !== 'Tab') return;
    const focusableElements = Array.from(modalBackdrop.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])'
    )).filter((element) => element.offsetParent !== null);
    if (focusableElements.length === 0) return;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];
    if (!modalBackdrop.contains(document.activeElement)) {
      event.preventDefault();
      (event.shiftKey ? lastElement : firstElement).focus();
    } else if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
    } else if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  });

  if (contactMessage && messageCount) {
    const updateMessageCount = () => {
      messageCount.textContent = String(contactMessage.value.length);
    };
    contactMessage.addEventListener('input', updateMessageCount);
    updateMessageCount();
  }

  if (consultForm && contactFormStatus) {
    consultForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!consultForm.reportValidity()) return;

      const formData = new FormData(consultForm);
      const name = String(formData.get('name') || '').trim();
      const email = String(formData.get('email') || '').trim();
      const topic = String(formData.get('topic') || '').trim();
      const message = String(formData.get('message') || '').trim();
      const subject = `D25 project inquiry: ${topic}`;
      const body = [
        `Name: ${name}`,
        `Email: ${email}`,
        `Topic: ${topic}`,
        '',
        message
      ].join('\n');
      const mailto = `mailto:contact@d25.live?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

      contactFormStatus.textContent = 'Your email app should open with this inquiry prefilled. Review it and press Send there.';
      window.location.href = mailto;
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