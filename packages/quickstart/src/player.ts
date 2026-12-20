import { themes, fonts } from '@svgwire/core/design';
import { check, destination, type Guide } from './model.ts';

const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

// All authored content is escaped into text nodes. The controller reads only
// precomputed numeric destinations and never evaluates the commands.
const controller = `
const $=(s,root=document)=>root.querySelector(s)
const all=(s,root=document)=>Array.from(root.querySelectorAll(s))
const pages=all('section'), reset=$('#reset'), back=$('#back'), go=$('#go'), status=$('#status')
const trail=[]
let page, current, chosen, revealed=false
function select(i,show=false){
 chosen=i
 revealed=show
 const panels=all('article',page)
 current=panels[i]
 panels.forEach((p,j)=>p.hidden=i!==j)
 all('.choice',page).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
 const output=$('output',current)
 if(output)output.hidden=!show
 const done=Number(current.dataset.next)>=pages.length
 go.textContent=show?(done?'Replay':'Continue →'):$('code',current)?'Run simulation':output?'Show sample output':done?'Finish':'Continue →'
 status.textContent=show?(done?'Simulation complete':'Step complete'):''
 back.disabled=!trail.length&&!show
}
function visit(n,choice=0,focus=true){
 pages.forEach((p,i)=>p.hidden=i!==n)
 page=pages[n]
 select(choice)
 if(focus)$('h2',page).focus()
}
function restart(){trail.length=0;all('.copy').forEach(b=>b.textContent='Copy');visit(0)}
reset.onclick=restart
back.onclick=()=>{
 if(revealed){select(chosen);$('h2',page).focus();return}
 if(trail.length)visit(...trail.pop())
}
go.onclick=()=>{
 const next=Number(current.dataset.next)
 if(!revealed&&($('code',current)||$('output',current)||next>=pages.length)){select(chosen,true);return}
 if(next>=pages.length){restart();return}
 trail.push([pages.indexOf(page),chosen])
 visit(next)
}
pages.forEach(p=>all('.choice',p).forEach((b,i)=>b.onclick=()=>select(i)))
all('.copy').forEach(b=>b.onclick=async()=>{
 const code=$('code',b.parentElement)
 try{await navigator.clipboard.writeText(code.textContent)}
 catch{
 const sel=getSelection(),range=document.createRange()
 range.selectNodeContents(code);sel.removeAllRanges();sel.addRange(range)
 try{if(!document.execCommand('copy'))throw Error()}catch{b.textContent='Selected · copy manually';return}
 sel.removeAllRanges()
 }
 b.textContent='Copied'
 setTimeout(()=>b.textContent='Copy',1400)
})
visit(Number(document.body.dataset.start),Number(document.body.dataset.choice),false)
document.body.classList.add('playing')
`;

export function player(g: Guide, start = 0, accent = '', font = 'System', choice = 0) {
  check(g);
  const [bg, fg, base] = themes[g.theme];
  const color = /^#[a-f0-9]{6}$/i.test(accent) ? accent : base;
  const mono = Object.hasOwn(fonts, font) ? fonts[font as keyof typeof fonts] : fonts.System;
  const pages = g.steps
    .map(
      (s, i) => `<section>
 <small>Step ${i + 1}</small><h2 tabindex="-1">${escape(s.title || 'Untitled step')}</h2>
 ${s.explanation ? '<p>' + escape(s.explanation) + '</p>' : ''}
 ${s.actions.length > 1 ? '<nav aria-label="Choose a path">' + s.actions.map((a, j) => '<button class="choice"><span aria-hidden="true">✓ </span>' + escape(a.label || 'Choice ' + (j + 1)) + '</button>').join('') + '</nav>' : ''}
 ${s.actions
   .map((a, j) => {
     const next = destination(g, i, a);
     return `<article data-next="${next <= i ? i + 1 : next}">
 ${s.actions.length > 1 ? '<strong>' + escape(a.label || 'Choice ' + (j + 1)) + '</strong>' : ''}
 ${a.command ? '<div class="cmd"><span aria-hidden="true">$</span><code>' + escape(a.command) + '</code><button class="copy">Copy</button></div>' : ''}
 ${a.output ? '<output hidden>' + escape(a.output) + '</output>' : ''}
 <em>${next >= g.steps.length ? 'Finish' : 'Continue to step ' + (next + 1)}</em>
 </article>`;
   })
   .join('')}
 </section>`,
    )
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
 <title>${escape(g.title)} · Simulation</title>
 <style>
 *{box-sizing:border-box}body{margin:0;background:${bg};color:${fg};font:16px/1.5 system-ui,sans-serif;overflow-wrap:anywhere;--line:color-mix(in srgb,currentColor 21%,transparent);--accent:${color}}
 main{max-width:820px;margin:auto;padding:clamp(16px,5vw,38px)}
 header,footer,nav,.cmd{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
 header,footer{border-bottom:1px solid var(--line);padding-bottom:14px}
 header b{flex:1}header span,small,#status,.cmd span{color:var(--accent);font:14px ${mono}}
 h2{margin:6px 0;font-size:clamp(21px,4vw,28px);letter-spacing:-.04em;line-height:1.2;outline:none}
 section{margin:22px 0}p{margin:10px 0 18px;white-space:pre-wrap}
 button{font:inherit;font-size:14px;cursor:pointer;color:inherit;background:none;border:1px solid var(--line);border-radius:4px;min-height:40px;padding:7px 13px;overflow-wrap:anywhere}
 button:hover:enabled,button[aria-pressed=true]{border-color:var(--accent)}
 button[aria-pressed=true]{color:var(--accent)}button[aria-pressed=false] span{display:none}
 button:disabled{opacity:.5;cursor:default}
 #go{background:${fg};color:${bg};font-weight:600;margin-left:auto}
 .cmd,output{font:15px/1.6 ${mono};padding:13px 15px;border:1px solid var(--line);white-space:pre-wrap}
 .cmd{margin-top:16px;background:color-mix(in srgb,currentColor 5%,transparent);align-items:baseline}
 code{font:inherit;flex:1;min-width:100px}.copy,#reset{border:0;padding:4px;font-size:13px;text-decoration:underline;text-underline-offset:4px}
 output:not([hidden]),body:not(.playing) output{display:block}output{border:0;padding-left:0}
 footer{border:0;padding:0}#status{width:100%}#status:empty{display:none}
 em,strong{display:block;margin:12px 0}em{font-size:13px}
 body:not(.playing) button,.playing em,.playing strong{display:none}
 aside{font-size:13px;margin-top:18px;opacity:.8}
 </style></head><body data-choice="${Number.isInteger(choice) && g.steps[start]?.actions[choice] ? choice : 0}" data-start="${Number.isInteger(start) && g.steps[start] ? start : 0}"><main>
 <header><b>${escape(g.title)}</b><span>Simulation</span><button id="reset">Reset</button></header>
 ${pages}
 <footer><div id="status" role="status"></div><button id="back">Back</button><button id="go"></button></footer>
 <aside>Scripted example. Nothing runs here. Review commands before using them elsewhere.</aside>
 </main><script>${controller}</script></body></html>`;
}
