(() => {
  const widgetIds = new WeakMap();

  window.onD25TurnstileLoad = () => {
    const config = window.D25_CONFIG;
    if (!config || !config.turnstileSiteKey || config.turnstileSiteKey.startsWith('replace_')) {
      return;
    }

    document.querySelectorAll('[data-turnstile-widget]').forEach((container) => {
      const form = container.closest('form');
      const tokenInput = form && form.querySelector('[name="cf-turnstile-response"]');
      if (!form || !tokenInput) return;

      const widgetId = window.turnstile.render(container, {
        sitekey: config.turnstileSiteKey,
        callback(token) {
          tokenInput.value = token;
        },
        'expired-callback'() {
          tokenInput.value = '';
        },
        'error-callback'() {
          tokenInput.value = '';
        }
      });

      widgetIds.set(form, widgetId);
    });
  };

  window.resetD25Turnstile = (form) => {
    const widgetId = widgetIds.get(form);
    const tokenInput = form.querySelector('[name="cf-turnstile-response"]');

    if (tokenInput) tokenInput.value = '';
    if (widgetId !== undefined && window.turnstile) {
      window.turnstile.reset(widgetId);
    }
  };
})();
