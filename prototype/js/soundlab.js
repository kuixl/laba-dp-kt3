(() => {
  'use strict';
  const root = document.querySelector('.soundlab');
  if (!root) return;
  const play = root.querySelector('.lab-play');
  const status = root.querySelector('.lab-status');
  const tape = root.querySelector('.lab-tape');
  const dots = [...root.querySelectorAll('.lab-progress i')];
  const layers = { drums:true, bass:true, melody:true, voice:false };
  const styles = {
    kids: { name:'МУЛЬТИК', bpm:104, wave:'sine', bass:'triangle', swing:0, tone:2300 },
    brand: { name:'БРЕНД', bpm:116, wave:'triangle', bass:'sine', swing:.015, tone:1600 },
    hiphop: { name:'ХИП-ХОП', bpm:88, wave:'triangle', bass:'sine', swing:.045, tone:850 }
  };
  let ctx, master, buses, noise, timer, frame, playing=false, starting=false, style='kids', pending=null, step=0, next=0, lastDot=-1;
  let queue=[];
  const activeSources = new Set();
  let mode='beat', loadedTape=null, startVersion=0;
  let savedMix={...layers}, savedStyle='kids';
  const panel=root.querySelector('.soundlab__desk');
  const modeText={
    beat:['Собери свой бит.','Четыре слоя. Ты решаешь, что звучит.','Все слои дружат между собой. Здесь невозможно нажать не туда.'],
    styles:['Мелодия одна. Вайб разный.','Переключай аранжировки и слушай, как меняется характер.','Мультик, бренд или хип-хоп — одна тема в трёх прочтениях.'],
    tapes:['Что поставим?','Нажми на кассету: она попадёт в магнитофон и заиграет.','Три демонстрационные кассеты. Звук синтезируется в браузере.'],
    story:['Сначала — одна мелодия.','Пройди три шага и послушай, как появляется трек.','Учебное демо: мелодия → ритм и бас → полная аранжировка.']
  };
  const idleLabel=()=>mode==='tapes' && !loadedTape?'Выбери кассету':mode==='beat'?'Включить бит':'Слушать';
  function setLayers(values) {
    Object.assign(layers,values);
    root.querySelectorAll('[data-layer]').forEach(b=>{
      b.setAttribute('aria-pressed',String(layers[b.dataset.layer]));
      b.querySelector('.pad-state').textContent=layers[b.dataset.layer]?'В миксе':'Добавить';
    });
    if(ctx)Object.keys(layers).forEach(k=>buses[k].gain.setTargetAtTime(layers[k]?1:0,ctx.currentTime,.025));
  }
  function switchMode(key) {
    if(key===mode)return;
    if(mode==='beat') { savedMix={...layers}; savedStyle=style; }
    pending=null; startVersion++; stop('Выбери звук и нажми play.');
    mode=key; root.dataset.mode=key;
    root.querySelectorAll('[role=tab]').forEach(b=>{
      const on=b.dataset.mode===key;
      b.setAttribute('aria-selected',String(on)); b.tabIndex=on?0:-1;
    });
    panel.setAttribute('aria-labelledby',`lab-tab-${key}`);
    root.querySelector('.lab-mode-intro h3').textContent=modeText[key][0];
    root.querySelector('.lab-mode-intro p').textContent=modeText[key][1];
    root.querySelector('.lab-hint').textContent=modeText[key][2];
    ['.lab-styles','.lab-style-label'].forEach(sel=>root.querySelector(sel).hidden=!(key==='beat'||key==='styles'));
    ['.lab-pads','.lab-layer-label'].forEach(sel=>root.querySelector(sel).hidden=key!=='beat');
    root.querySelector('.lab-cassettes').hidden=key!=='tapes';
    root.querySelector('.lab-story').hidden=key!=='story';
    root.querySelector('.lab-eject').hidden=key!=='tapes'||!loadedTape;
    root.classList.toggle('is-empty',key==='tapes'&&!loadedTape);
    if(key==='beat') {applyStyle(savedStyle);setLayers(savedMix);}
    else if(key==='story') {
      applyStyle('brand'); setLayers({drums:false,bass:false,melody:true,voice:false});
      root.querySelectorAll('[data-stage]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stage==='idea')));
    } else {applyStyle(key==='tapes'?(loadedTape||'kids'):style);setLayers({drums:true,bass:true,melody:true,voice:true});}
    play.disabled=key==='tapes'&&!loadedTape;
    play.querySelector('span').textContent=idleLabel();
    status.textContent=key==='tapes'&&!loadedTape?'Магнитофон пуст. Выбери любую кассету.':'Нажми play, чтобы послушать.';
    panel.classList.remove('is-switching'); void panel.offsetWidth; panel.classList.add('is-switching');
  }

  const midi = n => 440 * 2 ** ((n-69)/12);
  function init() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error('unsupported');
    ctx = new Audio();
    master=ctx.createGain(); master.gain.value=.65;
    const comp=ctx.createDynamicsCompressor(); comp.threshold.value=-16; comp.ratio.value=5;
    master.connect(comp); comp.connect(ctx.destination);
    buses={};
    Object.keys(layers).forEach(k => { buses[k]=ctx.createGain(); buses[k].gain.value=layers[k]?1:0; buses[k].connect(master); });
    noise=ctx.createBuffer(1,ctx.sampleRate*.3,ctx.sampleRate);
    const data=noise.getChannelData(0); for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
  }
  function tone(freq,time,duration,volume,type,bus,cutoff=2500,endFreq=null) {
    const o=ctx.createOscillator(), g=ctx.createGain(), f=ctx.createBiquadFilter();
    o.type=type; o.frequency.setValueAtTime(freq,time);
    if(endFreq) o.frequency.exponentialRampToValueAtTime(endFreq,time+duration*.75);
    f.type='lowpass'; f.frequency.value=cutoff;
    g.gain.setValueAtTime(0,time); g.gain.linearRampToValueAtTime(volume,time+.007); g.gain.exponentialRampToValueAtTime(.0001,time+duration);
    o.connect(f); f.connect(g); g.connect(buses[bus]); o.start(time); o.stop(time+duration+.01);
    activeSources.add(o);
    o.onended=()=>{activeSources.delete(o); o.disconnect(); f.disconnect(); g.disconnect();};
  }
  function hiss(time,duration,volume,cutoff) {
    const s=ctx.createBufferSource(), f=ctx.createBiquadFilter(), g=ctx.createGain();
    s.buffer=noise; f.type='highpass'; f.frequency.value=cutoff;
    g.gain.setValueAtTime(volume,time); g.gain.exponentialRampToValueAtTime(.0001,time+duration);
    s.connect(f); f.connect(g); g.connect(buses.drums); s.start(time); s.stop(time+duration);
    activeSources.add(s);
    s.onended=()=>{activeSources.delete(s); s.disconnect(); f.disconnect(); g.disconnect();};
  }
  // Distinct compositions per activity; only the comparison keeps one theme.
  const scores = {
    beat: {notes:[60,null,63,67,null,70,null,67,65,null,63,null,58,null,60,null], roots:[36,41], kick:[0,6,10], snare:[4,12]},
    styles: {notes:[72,null,76,null,79,null,76,74,null,72,null,69,67,null,69,null], roots:[48,45], kick:[0,8,10], snare:[4,12]},
    story: {notes:[64,null,null,67,71,null,69,null,67,null,64,null,62,null,59,null], roots:[40,45], kick:[0,8], snare:[4,12]},
    kids: {notes:[72,76,79,null,81,79,76,null,74,77,81,null,79,77,74,null], roots:[48,50], kick:[0,8], snare:[4,12]},
    brand: {notes:[69,null,76,73,null,69,null,66,68,null,75,71,null,68,null,64], roots:[45,44], kick:[0,4,8,12], snare:[4,12]},
    hiphop: {notes:[62,null,null,65,null,69,null,null,67,null,65,null,60,null,null,62], roots:[38,34], kick:[0,7,10], snare:[4,12]}
  };
  function schedule(s,t) {
    const cfg=styles[style], pos=s%32, beat=60/cfg.bpm, bar=Math.floor(pos/16);
    const score=scores[mode==='tapes'?style:mode], note=score.notes[pos%16];
    if(score.kick.includes(s%16)) tone(145,t,.22,.8,'sine','drums',1200,45);
    if(score.snare.includes(s%16)) { hiss(t,.14,.23,1000); tone(185,t,.10,.16,'triangle','drums',1500); }
    if(s%2===0 || style==='brand') hiss(t,s%4===2?.07:.035,style==='kids'?.065:.10,6500);
    if(pos%4===0 || (style==='hiphop' && pos%8===7)) tone(midi(score.roots[bar]),t,beat*.8,.34,cfg.bass,'bass',500);
    if(note!==null) {
      const freq=midi(note-(mode==='styles' && style==='hiphop'?12:0));
      tone(freq,t,beat*.7,.15,cfg.wave,'melody',cfg.tone);
      if(style==='kids') tone(freq*2,t,.12,.045,'sine','melody',6000);
      if(style==='brand') tone(freq/2,t,beat*.9,.055,'triangle','melody',1800);
    }
    // Synthetic vowel texture, not a client recording or a sampled voice.
    if(pos===6 || pos===22 || pos===28) {
      const f=midi(score.roots[bar]+24);
      [1,2,3,5].forEach((harm,i)=>tone(f*harm,t,.28,[.10,.065,.028,.01][i],'sine','voice',1800));
    }
    queue.push({time:t,step:s%16});
  }
  function applyStyle(key) {
    style=key; pending=null;
    root.dataset.style=key; root.style.setProperty('--beat',`${60/styles[key].bpm}s`);
    root.querySelector('.lab-tempo').textContent=`${styles[key].bpm} BPM`;
    root.querySelector('.lab-tape__name').textContent=mode==='tapes'?({kids:'СОЛНЕЧНЫЙ ДЕНЬ',brand:'НА СВОЕЙ ВОЛНЕ',hiphop:'ПОСЛЕ ПОЛУНОЧИ'}[key]):styles[key].name;
    root.querySelectorAll('[data-mix]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mix===key)));
    tape.classList.remove('is-changing'); void tape.offsetWidth; tape.classList.add('is-changing');
  }
  function scheduler() {
    while(playing && next<ctx.currentTime+.10) {
      if(pending && step%16===0) { applyStyle(pending); status.textContent='Новый характер. Та же мелодия.'; }
      const cfg=styles[style];
      schedule(step,next+(step%2?cfg.swing:0));
      next+=60/cfg.bpm/4; step++;
    }
  }
  function paint() {
    if(!playing)return;
    let current=-1;
    while(queue.length && queue[0].time<=ctx.currentTime) current=queue.shift().step;
    if(current>=0 && current!==lastDot) { dots.forEach((d,i)=>d.classList.toggle('is-current',i===current)); lastDot=current; }
    frame=requestAnimationFrame(paint);
  }
  function stop(message='На паузе. Твой микс сохранён.') {
    playing=false; clearInterval(timer); cancelAnimationFrame(frame); queue=[];
    if(ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0,ctx.currentTime,.02); }
    if(ctx) {
      for(const source of activeSources) source.stop(ctx.currentTime+.03);
      activeSources.clear();
    }
    root.classList.remove('is-playing'); play.setAttribute('aria-pressed','false');
    play.querySelector('use').setAttribute('href','#i-play'); play.querySelector('span').textContent=idleLabel();
    dots.forEach(d=>d.classList.remove('is-current')); lastDot=-1; status.textContent=message;
    if(pending)applyStyle(pending);
  }
  async function start() {
    if(starting || (mode==='tapes'&&!loadedTape))return;
    const version=++startVersion;
    starting=true; play.disabled=true;
    try {
      if(!ctx)init(); await ctx.resume();
      if(document.hidden || version!==startVersion)return;
      document.querySelectorAll('audio').forEach(a=>a.pause());
      master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(.65,ctx.currentTime,.03);
      playing=true; step=0; next=ctx.currentTime+.12; queue=[];
      root.classList.add('is-playing'); play.setAttribute('aria-pressed','true');
      play.querySelector('use').setAttribute('href','#i-pause'); play.querySelector('span').textContent='Пауза';
      status.textContent=mode==='beat'?'Бит играет. Добавляй и убирай слои.':mode==='tapes'?'Кассета внутри. Слушай или выбирай следующую.':'Слушай и переключай варианты.';
      scheduler(); timer=setInterval(scheduler,25); paint();
    } catch(e) { stop('Не удалось включить звук. Попробуй другой браузер.'); }
    finally {starting=false;play.disabled=mode==='tapes'&&!loadedTape;}
  }
  play.addEventListener('click',()=>{if(playing)stop();else start();});
  root.querySelectorAll('[data-layer]').forEach(b=>b.addEventListener('click',()=>{
    const key=b.dataset.layer; layers[key]=!layers[key]; b.setAttribute('aria-pressed',String(layers[key]));
    b.querySelector('.pad-state').textContent=layers[key]?'В миксе':'Добавить';
    if(ctx)buses[key].gain.setTargetAtTime(layers[key]?1:0,ctx.currentTime,.025);
    status.textContent=Object.values(layers).some(Boolean)?(playing?'Твой микс звучит. Меняй его как хочешь.':'Микс готов. Нажми play, чтобы послушать.'):'Все слои выключены. Добавь любой — начни с него.';
  }));
  root.querySelectorAll('[data-mix]').forEach(b=>b.addEventListener('click',()=>{
    if(playing) {pending=b.dataset.mix;status.textContent=`${styles[pending].name} включится с нового такта.`;}
    else applyStyle(b.dataset.mix);
  }));
  const tabs=[...root.querySelectorAll('[role=tab]')];
  tabs.forEach((b,i)=>{
    b.addEventListener('click',()=>switchMode(b.dataset.mode));
    b.addEventListener('keydown',e=>{
      let j;
      if(e.key==='ArrowRight')j=(i+1)%tabs.length;
      if(e.key==='ArrowLeft')j=(i+tabs.length-1)%tabs.length;
      if(e.key==='Home')j=0;
      if(e.key==='End')j=tabs.length-1;
      if(j!==undefined){e.preventDefault();tabs[j].focus();switchMode(tabs[j].dataset.mode);}
    });
  });
  root.querySelectorAll('[data-cassette]').forEach(b=>b.addEventListener('click',()=>{
    pending=null; stop(); loadedTape=b.dataset.cassette; applyStyle(loadedTape);
    root.classList.remove('is-empty');
    root.querySelectorAll('[data-cassette]').forEach(c=>c.setAttribute('aria-pressed',String(c===b)));
    root.querySelector('.lab-eject').hidden=false;
    tape.classList.remove('is-inserting'); void tape.offsetWidth; tape.classList.add('is-inserting');
    play.disabled=false; start();
  }));
  root.querySelector('.lab-eject').addEventListener('click',()=>{
    startVersion++; pending=null; stop('Кассета снаружи. Поставим другую?'); loadedTape=null;
    root.classList.add('is-empty'); play.disabled=true; play.querySelector('span').textContent=idleLabel();
    root.querySelector('.lab-eject').hidden=true;
    root.querySelectorAll('[data-cassette]').forEach(b=>b.setAttribute('aria-pressed','false'));
  });
  root.querySelectorAll('[data-stage]').forEach(b=>b.addEventListener('click',()=>{
    const stage=b.dataset.stage;
    setLayers({drums:stage!=='idea',bass:stage!=='idea',melody:true,voice:stage==='full'});
    root.querySelectorAll('[data-stage]').forEach(c=>c.setAttribute('aria-pressed',String(c===b)));
    status.textContent=stage==='idea'?'Всё начинается с мелодии.':stage==='groove'?'Появились бас и ударные.':'Все слои вместе — готовая аранжировка.';
    if(!playing)start();
  }));
  // Reuse the exact five-stripe hover treatment from the rest of the site.
  root.querySelectorAll('.lab-tab,.lab-style,.lab-pad,.lab-cassette,.lab-eject,.lab-story button,.lab-play').forEach(el=>{
    el.classList.add('fx-host');
    el.insertAdjacentHTML('beforeend','<b class="fx" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></b>');
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden && playing)stop();});
  document.addEventListener('play',e=>{if(e.target.tagName==='AUDIO' && playing)stop();},true);
  window.addEventListener('pagehide',()=>{if(playing)stop();});
  if('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>entries.forEach(e=>e.target.classList.toggle('is-outside',!e.isIntersecting)));
    document.querySelectorAll('.door,.eq-field,.eq-strip').forEach(el=>observer.observe(el));
  }
})();
