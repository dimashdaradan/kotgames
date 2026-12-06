// ============================================================
//  kotgames universal corner badge — 🐱🎮
//  Drop this into any game page to get the "leave to launcher"
//  button in the top-left corner (like Roblox's menu button).
// ============================================================
(function kotgamesBadge() {
  if (window.__kotgamesBadgeLoaded) return;
  window.__kotgamesBadgeLoaded = true;

  function inject() {
    if (document.getElementById('kbg-corner')) return;

    const style = document.createElement('style');
    style.textContent = `
      #kbg-corner {
        position: fixed; left: 14px; top: 14px;
        width: 52px; height: 52px;
        border-radius: 14px;
        border: 2px solid rgba(255,255,255,0.35);
        background: rgba(20,24,34,0.9);
        font-size: 22px; line-height: 1;
        cursor: pointer; z-index: 2147483000;
        box-shadow: 0 4px 16px rgba(0,0,0,0.45);
        user-select: none;
      }
      #kbg-corner:hover { transform: scale(1.07); background: rgba(40,48,66,0.96); }
      #kbg-overlay {
        position: fixed; inset: 0;
        background: rgba(5,10,20,0.92);
        backdrop-filter: blur(6px);
        display: flex; align-items: center; justify-content: center;
        z-index: 2147483001;
        font-family: 'Segoe UI', 'Helvetica Neue', sans-serif;
      }
      #kbg-overlay.hidden { display: none; }
      #kbg-leave {
        background: linear-gradient(135deg,#ef5350,#b71c1c);
        border: none; color: #fff;
        font-size: 20px; font-weight: 800;
        padding: 18px 46px; border-radius: 16px;
        cursor: pointer;
        box-shadow: 0 10px 34px rgba(183,28,28,0.45);
      }
      #kbg-leave:hover { transform: translateY(-2px); filter: brightness(1.12); }
    `;
    document.head.appendChild(style);

    const corner = document.createElement('button');
    corner.id = 'kbg-corner';
    corner.title = 'kotgames';
    corner.textContent = '🐱🎮';

    const overlay = document.createElement('div');
    overlay.id = 'kbg-overlay';
    overlay.className = 'hidden';

    const leave = document.createElement('button');
    leave.id = 'kbg-leave';
    leave.textContent = '🚪 LEAVE — back to launcher';
    overlay.appendChild(leave);

    document.body.appendChild(corner);
    document.body.appendChild(overlay);

    corner.addEventListener('click', (e) => {
      e.stopPropagation();
      overlay.classList.remove('hidden');
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.classList.add('hidden');
    });
    leave.addEventListener('click', (e) => {
      e.stopPropagation();
      // go up one level to the launcher
      location.href = '../launcher/index.html';
    });

    // stop keys/clicks from reaching the game while the overlay is open
    overlay.addEventListener('keydown', (e) => e.stopPropagation(), true);
    overlay.addEventListener('click', (e) => e.stopPropagation());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inject);
  } else {
    inject();
  }
})();
