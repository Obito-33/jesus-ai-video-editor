/* Keeps the dedicated tool workspace open only for tools that own settings. */
(() => {
  const panel = document.getElementById('toolSettingsPanel');
  if (!panel) return;

  const closePanel = () => {
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
  };
  const openPanel = () => {
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
  };

  closePanel();

  document.addEventListener('click', (event) => {
    const tool = event.target.closest('#videoApp .tool[data-tool]');
    if (tool) {
      const key = tool.dataset.tool;
      if (key === 'media' || key === 'cut' || key === 'merge') closePanel();
      else openPanel();
      return;
    }

    const pageTab = event.target.closest('#pageDock .page-tab');
    if (pageTab && (pageTab.dataset.page === 'media' || pageTab.dataset.page === 'cut')) {
      closePanel();
    }
  });
})();
