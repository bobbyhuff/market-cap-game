/* Market Cap crash screen and problem reports. Loads first, depends on nothing else. */
(function(){
  var VERSION='0.23.1';
  // Set this to a form or email link (for example 'https://forms.gle/...' or 'mailto:you@example.com') to add a "Send to developer" button.
  var FEEDBACK_URL='';
  var errors=[],shown=false;
  function g(k){try{return localStorage.getItem(k)}catch(e){return null}}
  function info(note){
    var day='?',save=g('marketcap-v13');
    try{if(typeof s!=='undefined'&&s)day=s.day}catch(e){}
    return ['MARKET CAP bug report','Version: '+VERSION,'Browser: '+navigator.userAgent,'Day in game: '+day,'Save size: '+(save?Math.round(save.length/1024)+' KB':'none'),'Time: '+new Date().toISOString(),'',note||'','Errors:',errors.slice(0,6).join('\n---\n')||'(none recorded)'].join('\n');
  }
  function copy(text,btn){
    function done(){btn.textContent='Copied'}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done,function(){fallback()})}else fallback();
    function fallback(){var t=document.createElement('textarea');t.value=text;document.body.appendChild(t);t.select();try{document.execCommand('copy');done()}catch(e){btn.textContent='Select and copy from the box'}document.body.removeChild(t)}
  }
  function download(name,text){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){document.body.removeChild(a)},500)}
  function panel(crash,note){
    if(document.getElementById('mc-report'))return;
    var d=document.createElement('div');d.id='mc-report';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
    d.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:16px;font:14px/1.45 system-ui,sans-serif';
    var st='style="margin:4px 6px 4px 0;padding:8px 14px;border-radius:8px;border:1px solid #888;background:#2a3140;color:#fff;cursor:pointer;font:inherit"';
    d.innerHTML='<div style="max-width:560px;width:100%;max-height:90vh;overflow:auto;background:#161b26;color:#e8ecf4;border-radius:12px;padding:20px;border:1px solid #3a4256"><h2 style="margin:0 0 8px">'+(crash?'Something broke':'Report a problem')+'</h2><p style="margin:0 0 10px;color:#aab3c5">'+(crash?'Your save is kept on this device. Try reloading first. If it breaks again, copy the report and send it to the developer.':'Describe what happened, then copy the report and send it along.')+'</p><textarea id="mc-note" rows="3" placeholder="What were you doing?" style="width:100%;box-sizing:border-box;background:#0e121a;color:#e8ecf4;border:1px solid #3a4256;border-radius:8px;padding:8px;font:inherit"></textarea><div style="margin-top:8px"><button id="mc-reload" '+st+'>Reload</button><button id="mc-copy" '+st+'>Copy report</button><button id="mc-save" '+st+'>Download my save</button>'+(FEEDBACK_URL?'<a href="'+FEEDBACK_URL+'" target="_blank" rel="noopener" style="color:#8ab4ff;margin-left:6px">Send to developer</a>':'')+'<button id="mc-close" '+st+'>'+(crash?'Keep going':'Close')+'</button></div><details style="margin-top:8px"><summary style="cursor:pointer;color:#aab3c5">Show report</summary><pre id="mc-pre" style="white-space:pre-wrap;word-break:break-word;font-size:12px;max-height:200px;overflow:auto"></pre></details></div>';
    document.body.appendChild(d);
    var pre=document.getElementById('mc-pre'),n=document.getElementById('mc-note');
    function refresh(){pre.textContent=info(n.value||note)}refresh();n.addEventListener('input',refresh);
    document.getElementById('mc-reload').onclick=function(){location.reload()};
    document.getElementById('mc-copy').onclick=function(){copy(info(n.value||note),this)};
    document.getElementById('mc-save').onclick=function(){var v=g('marketcap-v13');if(!v){this.textContent='No save found';return}download('market-cap-save-'+new Date().toISOString().slice(0,10)+'.json',v)};
    document.getElementById('mc-close').onclick=function(){d.remove();shown=false};
    shown=true;
  }
  function record(msg){
    errors.push(String(msg).slice(0,1500));
    if(errors.length>20)errors.shift();
    if(!shown)setTimeout(function(){panel(true)},60);
  }
  window.addEventListener('error',function(e){
    if(e.target&&e.target!==window&&(e.target.src||e.target.href)){record('File failed to load: '+(e.target.src||e.target.href));return}
    record((e.message||'Error')+' at '+(e.filename||'').split('/').pop()+':'+e.lineno+':'+e.colno+(e.error&&e.error.stack?'\n'+e.error.stack.split('\n').slice(0,5).join('\n'):''));
  },true);
  window.addEventListener('unhandledrejection',function(e){record('Unhandled promise: '+(e.reason&&e.reason.stack||e.reason))});
  window.addEventListener('load',function(){
    setTimeout(function(){
      var missing=[];try{if(typeof Engine==='undefined')missing.push('engine.js');if(typeof render==='undefined')missing.push('ui.js');if(typeof passTime==='undefined')missing.push('shell.js')}catch(e){}
      if(missing.length)record('These files did not load or are out of date: '+missing.join(', ')+'. Try a hard refresh (Ctrl+Shift+R).');
    },300);
    var f=document.querySelector('footer');
    if(f&&!document.getElementById('mc-reportlink')){var a=document.createElement('a');a.id='mc-reportlink';a.href='#';a.textContent='Report a problem';a.style.cssText='margin-left:8px;color:inherit;text-decoration:underline';a.onclick=function(ev){ev.preventDefault();panel(false)};f.appendChild(document.createTextNode(' · '));f.appendChild(a)}
  });
  window.MCReport=function(){panel(false)};
})();
