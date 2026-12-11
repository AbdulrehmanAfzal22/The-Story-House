(() => {
  const preference = window.matchMedia('(prefers-color-scheme: dark)');
  let saved;
  try { saved = localStorage.getItem('story-house-theme'); } catch {}
  document.documentElement.dataset.theme =
    saved === 'dark' || saved === 'light' ? saved : preference.matches ? 'dark' : 'light';
})();
