/* Hanzi 2.6.0 — full-sentence retyping with known characters only. */
(()=>{
'use strict';
const S=()=>window.HanziStore;
const COUNT=10;
const norm=s=>String(s||'').normalize('NFC').replace(/[\p{P}\p{Z}\s]/gu,'');
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function pool(){
 const store=S();if(!store)return[];
 const rows=new Map();
 for(const [zh,py,en] of window.HanziRewriteSentences||[]){
  const chars=[...norm(zh)];
  if(chars.length<2||!py||!en||!chars.every(h=>store.byH[h]&&(store.state.mastered?.[h]||(store.state.seen?.[h]&&(store.state.skills?.[h]?.mistakes||0)<2))))continue;
  rows.set(norm(zh),{zh,py,en});
 }
 return [...rows.values()];
}
function pick(){
 const p=pool(),st=S().state;
 if(p.length<COUNT)return[];
 const history=Array.isArray(st.sentenceRewriteHistory)?st.sentenceRewriteHistory:[];
 const pos=new Map(history.map((z,i)=>[z,i]));
 const fresh=shuffle(p.filter(x=>!pos.has(norm(x.zh))));
 return [...fresh,...p.filter(x=>pos.has(norm(x.zh))).sort((a,b)=>pos.get(norm(a.zh))-pos.get(norm(b.zh)))].slice(0,COUNT);
}
function record(item){
 const st=S().state,z=norm(item.zh),history=Array.isArray(st.sentenceRewriteHistory)?st.sentenceRewriteHistory:[];
 st.sentenceRewriteHistory=[...history.filter(x=>x!==z),z];S().save();
}
function ui(){
 const wrap=document.getElementById('exploreTestWrap');if(!wrap)return;
 let b=document.getElementById('exploreSentenceRewriteBtn');
 if(!b){b=document.createElement('button');b.id='exploreSentenceRewriteBtn';b.className='exploreTestBtn secondary';wrap.appendChild(b)}
 const n=pool().length;b.disabled=n<COUNT;b.textContent=n>=COUNT?'Rewrite sentences · 10 questions':`Rewrite sentences · ${n}/10 ready`;b.onclick=start;
}
function styles(){
 if(document.getElementById('sentenceRewriteStyles'))return;
 const s=document.createElement('style');s.id='sentenceRewriteStyles';s.textContent=`
 #exploreTestWrap{grid-template-columns:repeat(2,minmax(0,1fr))!important}
 #sentenceRewriteOverlay .srPrompt{font-family:"PingFang SC","Songti SC",serif;font-size:clamp(28px,8vw,48px);line-height:1.55;text-align:center;margin:20px 0;color:var(--ink);overflow-wrap:anywhere}
 #sentenceRewriteOverlay .erInput{font-size:21px;min-height:90px;resize:vertical;font-family:"PingFang SC",system-ui,sans-serif}
 #sentenceRewriteOverlay .srResult{font-size:14px;font-weight:750;margin-bottom:8px}
 #sentenceRewriteOverlay .srCorrect{color:var(--green)} #sentenceRewriteOverlay .srWrong{color:#e85b90}
 #sentenceRewriteOverlay .erCard{overflow-y:auto}
 `;document.head.appendChild(s)
}
let session;
function close(){document.getElementById('sentenceRewriteOverlay')?.remove()}
function shell(label){
 close();document.getElementById('exploreReviewOverlay')?.remove();document.getElementById('exploreWriteOverlay')?.remove();
 const o=document.createElement('div');o.id='sentenceRewriteOverlay';o.className='erOverlay';
 o.innerHTML='<div class="erTop"><button class="erClose" aria-label="Close">⌄</button><b>'+esc(label)+'</b><span style="width:40px"></span></div><div class="erCard"></div>';
 o.querySelector('.erClose').onclick=close;document.body.appendChild(o);return o.querySelector('.erCard');
}
function start(){const list=pick();if(list.length<COUNT)return;session={list,score:0,missed:[]};render(0)}
function render(i){
 if(i===session.list.length)return results();
 const x=session.list[i];record(x);
 const card=shell(`Sentence ${i+1} of ${COUNT}`);
 card.innerHTML=`<div class="erEyebrow">Hanzi → Hanzi</div><div class="erTitle">Rewrite the sentence</div><div class="erSub">Type the same sentence using your Chinese keyboard. Punctuation is optional.</div><div class="srPrompt" lang="zh-Hans">${esc(x.zh)}</div><textarea class="erInput" lang="zh-Hans" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Type the Chinese sentence" placeholder="Type in Chinese"></textarea><button class="erSubmit" disabled>Check answer</button><div class="erCorrection" aria-live="polite"><div class="srResult"></div><b>Correct sentence</b><span lang="zh-Hans">${esc(x.zh)}</span><span class="erPy">${esc(x.py)}</span><span>${esc(x.en)}</span></div><button class="erNext" style="display:none">${i===COUNT-1?'See results':'Next'}</button>`;
 const input=card.querySelector('.erInput'),submit=card.querySelector('.erSubmit'),next=card.querySelector('.erNext');
 let composing=false;
 const update=()=>{submit.disabled=composing||!norm(input.value)};
 input.addEventListener('input',update);input.addEventListener('compositionstart',()=>{composing=true;update()});
 input.addEventListener('compositionend',()=>{composing=false;update()});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&!composing&&e.keyCode!==229){e.preventDefault();submit.click()}});
 submit.onclick=()=>{
  if(card.dataset.answered||composing||!norm(input.value))return;
  card.dataset.answered='1';const ok=norm(input.value)===norm(x.zh);
  if(ok)session.score++;else session.missed.push(x);
  input.readOnly=true;input.blur();input.style.borderColor=ok?'#22c55e':'#ec4899';
  const feedback=card.querySelector('.srResult');feedback.textContent=ok?'Correct ✓':'Not quite';feedback.classList.add(ok?'srCorrect':'srWrong');
  card.querySelector('.erCorrection').classList.add('on');submit.style.display='none';next.style.display='block';
 };
 next.onclick=()=>render(i+1);
}
function results(){
 const st=S().state;st.lastSentenceRewrite={score:session.score,total:COUNT,date:Date.now()};S().save();
 const card=shell('Sentence rewrite complete');
 card.innerHTML=`<div class="erEyebrow">Sentence rewrite complete</div><div class="erTitle">${session.score===COUNT?'Perfect!':'Keep practicing'}</div><div class="erScore">${session.score}/${COUNT}</div>${session.missed.length?`<div class="erMissed">${session.missed.map(x=>`<div class="erMiss">${esc(x.zh)}<br><span style="color:var(--green)">${esc(x.py)}</span><br>${esc(x.en)}</div>`).join('')}</div>`:''}<button class="erNext">Done</button>`;
 card.querySelector('.erNext').onclick=close;
}
function refresh(){styles();ui()}
 window.addEventListener('hanzi:data-ready',()=>setTimeout(refresh,0));
 window.addEventListener('hanzi:state',()=>setTimeout(refresh,0));
 document.addEventListener('DOMContentLoaded',()=>setTimeout(refresh,220));
 // Pure helpers for regression testing.
 window.HanziSentenceRewrite={pool,pick,norm};
})();
