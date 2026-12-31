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

  const noirScreenshotCarousel = document.querySelector('.noir-screenshot-carousel');
  if (noirScreenshotCarousel) {
    const screenshotViewport = noirScreenshotCarousel.querySelector('.noir-screenshot-viewport');
    const screenshotTrack = noirScreenshotCarousel.querySelector('.noir-screenshot-track');
    const screenshotSlides = screenshotTrack
      ? Array.from(screenshotTrack.querySelectorAll('.noir-screenshot-card'))
      : [];
    const previousScreenshot = noirScreenshotCarousel.querySelector('#noirScreenshotPrevious');
    const nextScreenshot = noirScreenshotCarousel.querySelector('#noirScreenshotNext');
    const screenshotStatus = noirScreenshotCarousel.querySelector('#noirScreenshotStatus');

    if (!screenshotViewport || !screenshotTrack || screenshotSlides.length === 0 || !previousScreenshot || !nextScreenshot || !screenshotStatus) {
      console.error('Noir screenshot carousel markup is incomplete.');
    } else {
      let activeScreenshot = 0;
      let scrollUpdateTimer;
      let navigationFallbackTimer;
      let scrollAnimationFrame;
      let isProgrammaticScroll = false;
      const originalScrollSnapType = screenshotViewport.style.scrollSnapType;

      const makeLoopClone = (slide) => {
        const clone = slide.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.removeAttribute('role');
        clone.removeAttribute('aria-roledescription');
        clone.removeAttribute('aria-label');
        const image = clone.querySelector('img');
        if (image) image.alt = '';
        return clone;
      };

      screenshotTrack.insertBefore(makeLoopClone(screenshotSlides[screenshotSlides.length - 1]), screenshotSlides[0]);
      screenshotTrack.appendChild(makeLoopClone(screenshotSlides[0]));
      const carouselSlides = Array.from(screenshotTrack.querySelectorAll('.noir-screenshot-card'));

      const updateControls = () => {
        screenshotStatus.textContent = `${activeScreenshot + 1} / ${screenshotSlides.length}`;
        previousScreenshot.disabled = isProgrammaticScroll;
        nextScreenshot.disabled = isProgrammaticScroll;
      };

      const getClosestScreenshot = () => {
        const viewportCenter = screenshotViewport.getBoundingClientRect().left + screenshotViewport.clientWidth / 2;
        let closestIndex = 0;
        let closestDistance = Infinity;

        carouselSlides.forEach((slide, index) => {
          const slideRect = slide.getBoundingClientRect();
          const slideCenter = slideRect.left + slideRect.width / 2;
          const distance = Math.abs(viewportCenter - slideCenter);
          if (distance < closestDistance) {
            closestIndex = index;
            closestDistance = distance;
          }
        });

        return closestIndex;
      };

      const centerScreenshot = (visualIndex, smooth = true) => {
        const viewportRect = screenshotViewport.getBoundingClientRect();
        const slideRect = carouselSlides[visualIndex].getBoundingClientRect();
        const left = screenshotViewport.scrollLeft
          + slideRect.left
          - viewportRect.left
          - (screenshotViewport.clientWidth - slideRect.width) / 2;

        if (!smooth || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          screenshotViewport.scrollTo({ left, behavior: 'auto' });
          return;
        }

        window.cancelAnimationFrame(scrollAnimationFrame);
        screenshotViewport.style.scrollSnapType = 'none';
        const start = screenshotViewport.scrollLeft;
        const distance = left - start;
        const startTime = performance.now();
        const animateScroll = (time) => {
          const progress = Math.min((time - startTime) / 420, 1);
          const easedProgress = 1 - Math.pow(1 - progress, 3);
          screenshotViewport.scrollLeft = start + distance * easedProgress;

          if (progress < 1) {
            scrollAnimationFrame = window.requestAnimationFrame(animateScroll);
          } else {
            screenshotViewport.style.scrollSnapType = originalScrollSnapType;
          }
        };
        scrollAnimationFrame = window.requestAnimationFrame(animateScroll);
      };

      const showNextScreenshot = () => {
        if (isProgrammaticScroll) return;
        const isLastScreenshot = activeScreenshot === screenshotSlides.length - 1;
        activeScreenshot = (activeScreenshot + 1) % screenshotSlides.length;
        navigateToScreenshot(isLastScreenshot ? screenshotSlides.length + 1 : activeScreenshot + 1);
      };

      const showPreviousScreenshot = () => {
        if (isProgrammaticScroll) return;
        const isFirstScreenshot = activeScreenshot === 0;
        activeScreenshot = (activeScreenshot - 1 + screenshotSlides.length) % screenshotSlides.length;
        navigateToScreenshot(isFirstScreenshot ? 0 : activeScreenshot + 1);
      };

      const syncAfterScroll = () => {
        const visualIndex = getClosestScreenshot();
        if (visualIndex === 0) {
          activeScreenshot = screenshotSlides.length - 1;
          updateControls();
          centerScreenshot(screenshotSlides.length, false);
        } else if (visualIndex === carouselSlides.length - 1) {
          activeScreenshot = 0;
          updateControls();
          centerScreenshot(1, false);
        } else {
          activeScreenshot = visualIndex - 1;
          updateControls();
        }
      };

      const finishNavigation = () => {
        window.clearTimeout(scrollUpdateTimer);
        window.clearTimeout(navigationFallbackTimer);
        screenshotViewport.style.scrollSnapType = originalScrollSnapType;
        isProgrammaticScroll = false;
        syncAfterScroll();
        updateControls();
      };

      const navigateToScreenshot = (visualIndex) => {
        if (isProgrammaticScroll) return;

        if (getClosestScreenshot() === visualIndex) {
          updateControls();
          return;
        }

        isProgrammaticScroll = true;
        updateControls();
        centerScreenshot(visualIndex);
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          finishNavigation();
          return;
        }
        navigationFallbackTimer = window.setTimeout(finishNavigation, 900);
      };

      previousScreenshot.addEventListener('click', showPreviousScreenshot);
      nextScreenshot.addEventListener('click', showNextScreenshot);

      screenshotViewport.addEventListener('scroll', () => {
        window.clearTimeout(scrollUpdateTimer);
        scrollUpdateTimer = window.setTimeout(() => {
          if (isProgrammaticScroll) {
            finishNavigation();
          } else {
            syncAfterScroll();
          }
        }, 120);
      }, { passive: true });

      screenshotViewport.addEventListener('keydown', (event) => {
        if (isProgrammaticScroll) return;

        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          showPreviousScreenshot();
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          showNextScreenshot();
        } else if (event.key === 'Home') {
          event.preventDefault();
          activeScreenshot = 0;
          updateControls();
          navigateToScreenshot(1);
        } else if (event.key === 'End') {
          event.preventDefault();
          activeScreenshot = screenshotSlides.length - 1;
          updateControls();
          navigateToScreenshot(screenshotSlides.length);
        }
      });

      window.addEventListener('resize', () => {
        if (!isProgrammaticScroll) centerScreenshot(activeScreenshot + 1, false);
      });
      updateControls();
      centerScreenshot(1, false);
    }
  }

  document.querySelectorAll('.video-preview[data-video-id]').forEach((preview) => {
    const playButton = preview.querySelector('.video-play-button');
    const videoId = preview.dataset.videoId;
    const videoTitle = preview.dataset.videoTitle;

    if (
      !playButton
      || !/^[A-Za-z0-9_-]{11}$/.test(videoId || '')
      || !videoTitle
    ) {
      console.error('Blog video preview is missing valid embed data:', preview);
      return;
    }

    playButton.addEventListener('click', () => {
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
      iframe.title = `${videoTitle} video player`;
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.allowFullscreen = true;

      preview.classList.add('is-playing');
      preview.replaceChildren(iframe);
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
        borderColor: '#526de5',
        backgroundColor: 'rgba(82, 109, 229, 0.1)',
        fill: true,
        tension: 0.32,
        borderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 5,
        pointBackgroundColor: '#526de5',
        pointBorderColor: '#fff',
        pointBorderWidth: 2
      },
      {
        label: 'Raw Unsanitized Baseline (%)',
        data: [82.0, 83.5, 81.8, 84.0, 82.5, 83.1],
        borderColor: '#aab4c3',
        borderDash: [5, 5],
        fill: false,
        tension: 0.32,
        borderWidth: 2,
        pointRadius: 2,
        pointHoverRadius: 4
      }
    ]
  };

  const chartModelLatency = {
    labels: ['Prompt 1k', 'Prompt 4k', 'Prompt 8k', 'Prompt 16k', 'Prompt 32k'],
    datasets: [
      {
        label: 'Quantized D25 Model Latency (ms)',
        data: [42, 65, 88, 105, 118],
        borderColor: '#526de5',
        backgroundColor: 'rgba(82, 109, 229, 0.1)',
        fill: true,
        tension: 0.32,
        borderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 5,
        pointBackgroundColor: '#526de5',
        pointBorderColor: '#fff',
        pointBorderWidth: 2
      },
      {
        label: 'Standard FP16 Model Latency (ms)',
        data: [180, 290, 420, 580, 710],
        borderColor: '#aab4c3',
        borderDash: [5, 5],
        fill: false,
        tension: 0.32,
        borderWidth: 2,
        pointRadius: 2,
        pointHoverRadius: 4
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
        animation: { duration: 450 },
        interaction: { intersect: false, mode: 'index' },
        plugins: {
          legend: {
            position: 'top',
            align: 'start',
            labels: {
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 7,
              boxHeight: 7,
              padding: 20,
              font: { family: 'Space Grotesk', size: 11 },
              color: '#596579'
            }
          },
          tooltip: {
            backgroundColor: '#172033',
            titleFont: { family: 'Space Grotesk', size: 11 },
            bodyFont: { family: 'JetBrains Mono', size: 11 },
            padding: 11,
            cornerRadius: 8,
            displayColors: true,
            usePointStyle: true
          }
        },
        scales: {
          x: {
            border: { display: false },
            grid: { display: false },
            ticks: {
              autoSkip: true,
              maxTicksLimit: 4,
              maxRotation: 0,
              minRotation: 0,
              font: { family: 'JetBrains Mono', size: 10 },
              color: '#7a8495'
            }
          },
          y: {
            border: { display: false },
            grid: { color: '#edf0f5', drawTicks: false },
            ticks: { padding: 10, font: { family: 'JetBrains Mono', size: 10 }, color: '#7a8495' }
          }
        }
      }
    });

    const btnChartData = document.getElementById('btnChartData');
    const btnChartModel = document.getElementById('btnChartModel');
    const telemetryChartPanel = document.getElementById('telemetryChartPanel');

    if (btnChartData && btnChartModel && telemetryChartPanel) {
      const selectChart = (selectedTab, data) => {
        const otherTab = selectedTab === btnChartData ? btnChartModel : btnChartData;
        selectedTab.classList.add('active');
        selectedTab.setAttribute('aria-selected', 'true');
        selectedTab.tabIndex = 0;
        otherTab.classList.remove('active');
        otherTab.setAttribute('aria-selected', 'false');
        otherTab.tabIndex = -1;
        telemetryChartPanel.setAttribute('aria-labelledby', selectedTab.id);
        telemetryChartInstance.data = data;
        telemetryChartInstance.update();
      };

      btnChartData.addEventListener('click', () => selectChart(btnChartData, chartDataCleaning));
      btnChartModel.addEventListener('click', () => selectChart(btnChartModel, chartModelLatency));

      [btnChartData, btnChartModel].forEach((tab, index, tabs) => {
        tab.addEventListener('keydown', (event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          const nextTab = tabs[(index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
          nextTab.focus();
          nextTab.click();
        });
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