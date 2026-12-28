const v = window.planner?.versions;
if (v) document.getElementById("info").textContent = `Electron ${v.electron} • Chromium ${v.chrome} • ${window.planner.platform}`;
