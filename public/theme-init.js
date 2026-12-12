// Sets the saved theme, or the system one, before the first paint so dark visits never flash light.
// A separate file (not inline) so the Content-Security-Policy can forbid inline scripts. App.tsx keeps the theme in step afterwards.
try {
  var saved = JSON.parse(localStorage.getItem('gitowl.progress') || 'null');
  var theme = saved && (saved.theme === 'light' || saved.theme === 'dark') ? saved.theme : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
} catch (e) {}
