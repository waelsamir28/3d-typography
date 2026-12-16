// Copies the built single-file web app (../dist/index.html) into the desktop shell.
// NOTE: developer/ALGAMMAL-License-Manager.html is intentionally NOT copied — it never ships to end users.
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', 'dist', 'index.html');
if (!fs.existsSync(src)) { console.error('dist/index.html not found — run "npm run build" in the project root first.'); process.exit(1); }
fs.mkdirSync(path.join(__dirname, 'app'), { recursive: true });
fs.copyFileSync(src, path.join(__dirname, 'app', 'index.html'));
// app icon (window icon, installer icon, taskbar) — derived from the ALGAMMAL logo
for (const f of ['icon.ico', 'icon.png']) {
  const a = path.join(__dirname, 'assets', f);
  if (fs.existsSync(a)) { fs.copyFileSync(a, path.join(__dirname, 'app', f)); fs.copyFileSync(a, path.join(path.dirname(src), f)); }
}
console.log('App copied to desktop/app/index.html');
