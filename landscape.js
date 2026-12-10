/* games are played sideways: on a phone held upright, ask to turn it */
(function(){
  var css='#rot{position:fixed;inset:0;z-index:9999;display:none;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;text-align:center;background:#1c0f2e;color:#fff;font:700 20px/1.5 Cairo,system-ui,sans-serif}'+
  '#rot .ph{width:70px;height:120px;border:6px solid #ffcf33;border-radius:16px;position:relative;animation:rt 2s ease-in-out infinite}'+
  '#rot .ph:after{content:"";position:absolute;bottom:6px;left:50%;width:14px;height:4px;margin-left:-7px;border-radius:2px;background:#ffcf33}'+
  '#rot b{font:400 34px/1.2 Lalezar,Cairo;color:#ffcf33}'+
  '@keyframes rt{0%,20%{transform:rotate(0)}50%,80%{transform:rotate(-90deg)}100%{transform:rotate(0)}}'+
  '@media (orientation:portrait) and (max-width:820px) and (pointer:coarse){#rot{display:flex}}'+
  '@media (orientation:landscape) and (max-height:520px){.screen,.panel{justify-content:flex-start!important;overflow-y:auto!important}.screen>:first-child,.panel>:first-child{margin-top:auto!important}.screen>:last-child,.panel>:last-child{margin-bottom:auto!important}h1{font-size:clamp(30px,11vh,54px)!important}}'+
  '@media (prefers-reduced-motion:reduce){#rot .ph{animation:none;transform:rotate(-90deg)}}';
  var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
  function add(){if(document.getElementById('rot'))return;var d=document.createElement('div');d.id='rot';d.setAttribute('role','alert');
    d.innerHTML='<div class="ph"></div><b>لفّ التلفون بالعرض</b><div>الألعاب بتنلعب والتلفون بالعرض ↔️</div>';document.body.appendChild(d)}
  if(document.body)add();else document.addEventListener('DOMContentLoaded',add);
})();
