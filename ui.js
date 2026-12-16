/* ألعابنا — shared bits for every game page: the exit button, and friends' invites and messages. */
(function () {
  // invites and chat messages pop up on every page
  if (!document.querySelector('script[src="social.js"]')) {
    const s = document.createElement('script'); s.type = 'module'; s.src = 'social.js'; document.head.appendChild(s);
  }
  const css = `
  .ex-btn{position:fixed;top:calc(8px + env(safe-area-inset-top));right:calc(8px + env(safe-area-inset-right));z-index:9990;display:flex;align-items:center;gap:6px;min-height:40px;padding:0 14px 0 10px;border-radius:99px;border:2px solid rgba(255,255,255,.85);background:rgba(20,10,30,.6);color:#fff;font:900 14px Cairo,system-ui,sans-serif;cursor:pointer;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:0 4px 14px rgba(0,0,0,.35)}
  .ex-btn:active{transform:scale(.95)}
  .ex-btn b{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#ff3b5c;font-size:13px}
  .ex-ov{position:fixed;inset:0;z-index:9995;display:grid;place-items:center;padding:20px;background:rgba(8,4,16,.72);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);direction:rtl;font-family:Cairo,system-ui,sans-serif;animation:exIn .2s}
  @keyframes exIn{from{opacity:0}}
  .ex-card{width:min(360px,100%);background:linear-gradient(160deg,#2a1745,#160b26);color:#fff;border:1px solid rgba(255,207,51,.35);border-radius:26px;padding:22px 18px 18px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.5)}
  .ex-card h3{margin:0 0 6px;font:400 30px Lalezar,Cairo,sans-serif;color:#ffcf33}
  .ex-card p{margin:0 0 16px;opacity:.85;font-size:15px}
  .ex-card .r{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .ex-card button{min-height:52px;border-radius:16px;border:0;font:900 17px Cairo,sans-serif;cursor:pointer}
  .ex-card .y{background:#ff3b5c;color:#fff}.ex-card .n{background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.25)}`;
  function init() {
    if (document.getElementById('ex-css')) return;
    const st = document.createElement('style'); st.id = 'ex-css'; st.textContent = css; document.head.appendChild(st);
    document.querySelectorAll('a.home').forEach(a => a.style.display = 'none');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ex-btn'; b.setAttribute('aria-label', 'اطلع من اللعبة');
    b.innerHTML = '<b>✕</b>خروج';
    b.addEventListener('click', ask);
    document.body.appendChild(b);
  }
  function ask() {
    if (document.querySelector('.ex-ov')) return;
    const o = document.createElement('div'); o.className = 'ex-ov';
    o.innerHTML = '<div class="ex-card" role="dialog" aria-modal="true"><h3>بدك تطلع؟</h3><p>رح ترجع لصفحة الألعاب' + (window.Net ? '، وبتطلع من الغرفة' : '') + '.</p><div class="r"><button class="y">اطلع</button><button class="n">خليني ألعب</button></div></div>';
    document.body.appendChild(o);
    const close = () => o.remove();
    o.addEventListener('click', e => { if (e.target === o) close(); });
    o.querySelector('.n').onclick = close;
    o.querySelector('.y').onclick = () => {
      try { window.Net && window.Net.leave(); } catch (e) {}
      location.href = 'index.html';
    };
  }
  if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);
})();
