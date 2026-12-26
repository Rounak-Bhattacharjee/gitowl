// Sets the saved theme, or the system one, before the first paint so dark visits never flash light.
// The build puts it inside the page (build/boot.js), where the Content-Security-Policy allows exactly this text. App.tsx keeps the theme in step afterwards.
try {
  var saved = JSON.parse(localStorage.getItem('gitowl.progress') || 'null');
  var theme = saved && (saved.theme === 'light' || saved.theme === 'dark') ? saved.theme : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
} catch (e) {}
