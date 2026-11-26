(() => {
  'use strict';
  const C=window.MahjongCore;
  const $=id=>document.getElementById(id);
  const ui={board:$('board'),wrap:$('boardWrap'),path:$('pathLayer'),time:$('time'),score:$('score'),remaining:$('remaining'),level:$('levelTitle'),pause:$('pauseBtn'),pauseOverlay:$('pauseOverlay'),combo:$('comboLabel'),toast:$('toast'),music:$('musicBtn'),sound:$('soundBtn')};
  const LEVELS={easy:{rows:6,cols:8,title:'悠閒牌局'},classic:{rows:8,cols:8,title:'經典牌局'},challenge:{rows:10,cols:8,title:'挑戰牌局'}};
  const garden=[['🌸','櫻花'],['🌺','扶桑花'],['🌻','向日葵'],['🌼','小白花'],['🌷','鬱金香'],['🪷','蓮花'],['🍀','幸運草'],['🌿','綠葉'],['🍃','嫩葉'],['🍄','蘑菇'],['🌵','仙人掌'],['🌳','大樹'],['🌱','小芽'],['🍁','楓葉'],['🪻','風信子'],['🦋','蝴蝶'],['🐝','蜜蜂'],['🐞','瓢蟲'],['🐌','蝸牛'],['🐛','毛毛蟲'],['🐦','小鳥'],['🍓','草莓'],['🍒','櫻桃'],['🍑','水蜜桃']];
  const cosmos=[['🌙','月亮'],['☀️','太陽'],['⭐','金星星'],['🌟','閃亮星星'],['💫','流星'],['🌈','彩虹'],['☁️','白雲'],['⚡','閃電'],['🌞','太陽公公'],['🌛','彎月'],['🌍','地球'],['🌕','滿月'],['🪐','土星'],['🚀','火箭'],['🛸','幽浮'],['☄️','彗星'],['🌠','流星雨'],['🌌','銀河'],['🔭','望遠鏡'],['🛰️','衛星'],['👾','外星生物'],['💎','寶石'],['🔮','水晶球'],['✨','星光']];
  let state=null,selected=null,hinted=[],locked=false,gameToken=0,toastTimer=0,hintTimer=0,lastMatch=0,combo=0;
  const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
  let theme=store.get('moonlit-theme')||'classic'; if(!['classic','garden','cosmos'].includes(theme))theme='classic';
  const config={music:store.get('moonlit-music')!=='off',sound:store.get('moonlit-sound')!=='off'};

  class AudioBox {
    constructor(){this.ctx=null;this.next=0;this.step=0;this.timer=null;this.master=null;}
    unlock(){
      try {
        if(!this.ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;this.ctx=new AC();this.master=this.ctx.createGain();this.master.gain.value=.8;this.master.connect(this.ctx.destination);}
        if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
        if(config.music)this.startMusic();
      } catch(_) {}
    }
    note(freq,at,duration,volume,type='sine'){
      if(!this.ctx||!this.master)return;
      const oscillator=this.ctx.createOscillator(), gain=this.ctx.createGain();oscillator.type=type;oscillator.frequency.setValueAtTime(freq,at);gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(volume,at+.012);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);oscillator.connect(gain);gain.connect(this.master);oscillator.start(at);oscillator.stop(at+duration+.02);
    }
    midi(n){return 440*Math.pow(2,(n-69)/12);}
    startMusic(){if(!this.ctx||this.timer)return;this.next=this.ctx.currentTime+.09;this.timer=setInterval(()=>this.schedule(),100);this.schedule();}
    stopMusic(){if(this.timer){clearInterval(this.timer);this.timer=null;}}
    schedule(){if(!this.ctx||!config.music)return;while(this.next<this.ctx.currentTime+.16){this.playStep(this.step++,this.next);this.next+=.2727;}}
    playStep(step,t){
      const melody=[76,null,79,81,83,81,79,null,76,79,81,84,83,81,79,null,74,null,76,79,81,79,76,null,74,76,79,81,79,76,74,null,76,null,79,81,83,86,84,81,79,null,76,79,81,83,79,null,81,null,84,83,81,79,76,null,74,76,79,76,74,71,76,null];
      const n=melody[step%melody.length];if(n!==null){this.note(this.midi(n),t,.35,.027,'triangle');this.note(this.midi(n+12),t,.16,.006,'sine');}
      const chords=[[48,55,60],[45,52,57],[41,48,53],[43,50,55]];const chord=chords[Math.floor(step/8)%4];
      if(step%4===0)this.note(this.midi(chord[0]),t,.52,.023,'sine');
      if(step%2===1)this.note(this.midi(chord[1+(Math.floor(step/2)%2)]+12),t,.22,.012,'triangle');
    }
    effect(kind){if(!config.sound)return;this.unlock();if(!this.ctx)return;let t=this.ctx.currentTime+.015;
      if(kind==='pick'){this.note(660,t,.09,.08,'sine');this.note(990,t,.08,.022,'triangle');}
      if(kind==='match'){this.note(784,t,.17,.09,'sine');this.note(1047,t+.055,.28,.08,'triangle');this.note(1319,t+.11,.32,.055,'sine');}
      if(kind==='wrong'){this.note(230,t,.12,.055,'sine');this.note(190,t+.07,.15,.04,'sine');}
      if(kind==='hint'){this.note(880,t,.16,.06,'sine');this.note(1175,t+.09,.23,.05,'sine');}
      if(kind==='shuffle'){[0,1,2].forEach(i=>this.note(450+i*110,t+i*.06,.14,.045,'triangle'));}
      if(kind==='win'){[784,988,1175,1568].forEach((f,i)=>this.note(f,t+i*.11,.4,.065,'sine'));}
    }
  }
  const audio=new AudioBox();
  function updateAudioButtons(){ui.music.classList.toggle('off',!config.music);ui.music.setAttribute('aria-label',config.music?'關閉背景音樂':'開啟背景音樂');ui.music.title=config.music?'背景音樂：開啟':'背景音樂：關閉';ui.sound.classList.toggle('off',!config.sound);ui.sound.setAttribute('aria-label',config.sound?'關閉遊戲音效':'開啟遊戲音效');ui.sound.title=config.sound?'遊戲音效：開啟':'遊戲音效：關閉';}
  $('musicBtn').addEventListener('click',()=>{config.music=!config.music;store.set('moonlit-music',config.music?'on':'off');if(config.music)audio.unlock();else audio.stopMusic();updateAudioButtons();showToast(config.music?'背景音樂已開啟':'背景音樂已關閉');});
  $('soundBtn').addEventListener('click',()=>{config.sound=!config.sound;store.set('moonlit-sound',config.sound?'on':'off');updateAudioButtons();if(config.sound)audio.effect('hint');showToast(config.sound?'遊戲音效已開啟':'遊戲音效已關閉');});
  document.addEventListener('pointerdown',()=>{if(config.music)audio.unlock();},{passive:true});
  document.addEventListener('keydown',()=>{if(config.music)audio.unlock();});

  const numerals=['一','二','三','四','五','六'];
  const honors=[['東','green'],['南','blue'],['西','green'],['北','blue'],['中','red'],['發','green']];
  const patterns={1:[[24,30]],2:[[24,18],[24,42]],3:[[24,13],[24,30],[24,47]],4:[[15,19],[33,19],[15,41],[33,41]],5:[[14,16],[34,16],[24,30],[14,44],[34,44]],6:[[15,13],[33,13],[15,30],[33,30],[15,47],[33,47]]};
  function tileName(id){if(theme==='garden')return garden[id][1];if(theme==='cosmos')return cosmos[id][1];if(id<6)return `${numerals[id]}萬`;if(id<12)return `${numerals[id-6]}條`;if(id<18)return `${numerals[id-12]}筒`;return honors[id-18][0];}
  function art(id){
    if(theme!=='classic'){const item=(theme==='garden'?garden:cosmos)[id];return `<span class="tile-art emoji" aria-hidden="true">${item[0]}</span>`;}
    if(id<6)return `<span class="tile-art wan" aria-hidden="true"><span class="number">${numerals[id]}</span><span class="wan-char">萬</span></span>`;
    if(id>=18){const [character,color]=honors[id-18];return `<span class="tile-art honor ${color}" aria-hidden="true">${character}</span>`;}
    if(id<12){const count=id-5;const items=patterns[count].map(([x,y],i)=>{let h=count>=4?11:14;return `<g transform="translate(${x} ${y})"><rect x="-3" y="-${h}" width="6" height="${h*2}" rx="2.3" fill="${i%3===1?'#29785f':'#3d9365'}"/><path d="M-3 -2H3 M-3 5H3" stroke="#d3e4b5" stroke-width="1.4"/><path d="M-3 -6 l-4 -3 M3 3 l4 -3" stroke="#3a805c" stroke-width="2" stroke-linecap="round"/></g>`;}).join('');return `<span class="tile-art" aria-hidden="true"><svg viewBox="0 0 48 60">${items}</svg></span>`;}
    const count=id-11;const items=patterns[count].map(([x,y],i)=>{const color=['#3a8d70','#c05049','#47749c'][i%3];const rad=count>=4?7:8;return `<g><circle cx="${x}" cy="${y}" r="${rad}" fill="${color}"/><circle cx="${x}" cy="${y}" r="${rad-2.1}" fill="#f4e9cd"/><circle cx="${x}" cy="${y}" r="${rad-4}" fill="${color}"/><circle cx="${x}" cy="${y}" r="1.2" fill="#fff1c9"/></g>`;}).join('');return `<span class="tile-art" aria-hidden="true"><svg viewBox="0 0 48 60">${items}</svg></span>`;
  }
  function remaining(){let n=0;for(let r=1;r<=state.rows;r++)for(let c=1;c<=state.cols;c++)if(state.grid[r][c]!==null)n++;return n/2;}
  function currentElapsed(){return state.elapsedMs+(!state.paused&&!state.finished?Date.now()-state.runningSince:0);}
  function timeString(ms){const t=Math.floor(ms/1000),m=Math.floor(t/60);return `${String(m).padStart(2,'0')}:${String(t%60).padStart(2,'0')}`;}
  function save(){if(!state)return;store.set('moonlit-save',JSON.stringify({level:state.level,grid:state.grid,score:state.score,elapsedMs:currentElapsed(),paused:state.paused,finished:state.finished}));}
  function load(){try{const raw=JSON.parse(store.get('moonlit-save')||'null');if(!raw||!LEVELS[raw.level])return false;const cfg=LEVELS[raw.level];if(!Array.isArray(raw.grid)||raw.grid.length!==cfg.rows+2||raw.grid.some(row=>!Array.isArray(row)||row.length!==cfg.cols+2))return false;const counts=new Map();for(let r=0;r<cfg.rows+2;r++)for(let c=0;c<cfg.cols+2;c++){let v=raw.grid[r][c];if(r===0||c===0||r===cfg.rows+1||c===cfg.cols+1){if(v!==null)return false;}else if(v!==null){if(!Number.isInteger(v)||v<0||v>=24)return false;counts.set(v,(counts.get(v)||0)+1);}}if([...counts.values()].some(n=>n%2))return false;state={...cfg,level:raw.level,grid:raw.grid,score:Math.max(0,Number(raw.score)||0),elapsedMs:Math.max(0,Number(raw.elapsedMs)||0),paused:!!raw.paused,finished:!!raw.finished,runningSince:Date.now()};if(remaining()===0)state.finished=true;return true;}catch{return false;}}
  function showToast(message){ui.toast.textContent=message;ui.toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>ui.toast.classList.remove('show'),2200);}
  function updateStats(){if(!state)return;ui.time.textContent=timeString(currentElapsed());ui.score.textContent=state.score.toLocaleString('zh-TW');ui.remaining.textContent=remaining();ui.level.textContent=state.title;ui.pauseOverlay.hidden=!state.paused||state.finished;ui.pause.textContent=state.paused?'▶':'Ⅱ';ui.pause.setAttribute('aria-label',state.paused?'繼續遊戲':'暫停遊戲');ui.pause.title=state.paused?'繼續遊戲':'暫停遊戲';ui.pause.disabled=state.finished;}
  function updateThemes(){document.querySelectorAll('.theme-option').forEach(btn=>{const active=btn.dataset.theme===theme;btn.classList.toggle('active',active);btn.setAttribute('aria-pressed',String(active));});}
  function render(){if(!state)return;ui.board.style.setProperty('--cols',state.cols);ui.board.setAttribute('aria-rowcount',state.rows);ui.board.setAttribute('aria-colcount',state.cols);const frag=document.createDocumentFragment();
    for(let r=1;r<=state.rows;r++)for(let c=1;c<=state.cols;c++){const cell=document.createElement('div');cell.className='cell';cell.dataset.r=r;cell.dataset.c=c;cell.setAttribute('role','gridcell');const id=state.grid[r][c];if(id!==null){const b=document.createElement('button');b.type='button';b.className='tile';b.dataset.r=r;b.dataset.c=c;b.setAttribute('aria-label',`${tileName(id)}，第 ${r} 排第 ${c} 張`);b.setAttribute('aria-pressed',String(!!selected&&selected.r===r&&selected.c===c));if(selected&&selected.r===r&&selected.c===c)b.classList.add('selected');if(hinted.some(p=>p.r===r&&p.c===c))b.classList.add('hinted');b.innerHTML=art(id);cell.appendChild(b);}frag.appendChild(cell);}
    ui.board.replaceChildren(frag);updateStats();updateThemes();
  }
  function startGame(level){const cfg=LEVELS[level];const game=C.createGame(cfg.rows,cfg.cols);if(!game){showToast('牌局產生失敗，請再試一次');return;}gameToken++;locked=false;selected=null;hinted=[];clearTimeout(hintTimer);lastMatch=0;combo=0;ui.combo.textContent='慢慢玩，好運正在發生';ui.path.replaceChildren();state={...cfg,level,grid:game.grid,score:0,elapsedMs:0,runningSince:Date.now(),paused:false,finished:false};render();save();}
  function setPaused(value){if(!state||state.finished||state.paused===value)return;if(value){state.elapsedMs=currentElapsed();state.paused=true;}else{state.paused=false;state.runningSince=Date.now();}updateStats();save();}
  function drawPath(points){const wrap=ui.wrap.getBoundingClientRect();const first=ui.board.querySelector('.cell[data-r="1"][data-c="1"]');if(!first)return;const cell=first.getBoundingClientRect();const css=getComputedStyle(ui.board),gap=parseFloat(css.columnGap)||0;const left=cell.left-wrap.left,top=cell.top-wrap.top;const lastRight=left+(cell.width+gap)*state.cols-gap,lastBottom=top+(cell.height+gap)*state.rows-gap;
    const x=c=>c===0?Math.max(4,left*.35):c===state.cols+1?Math.min(wrap.width-4,lastRight+(wrap.width-lastRight)*.65):left+(c-1)*(cell.width+gap)+cell.width/2;
    const y=r=>r===0?Math.max(4,top*.35):r===state.rows+1?Math.min(wrap.height-4,lastBottom+(wrap.height-lastBottom)*.65):top+(r-1)*(cell.height+gap)+cell.height/2;
    ui.path.setAttribute('viewBox',`0 0 ${wrap.width} ${wrap.height}`);const poly=document.createElementNS('http://www.w3.org/2000/svg','polyline');poly.setAttribute('points',points.map(p=>`${x(p.c)},${y(p.r)}`).join(' '));ui.path.replaceChildren(poly);
  }
  function clearHints(){hinted=[];clearTimeout(hintTimer);}
  function onTile(r,c){if(locked||state.paused||state.finished)return;const id=state.grid[r][c];if(id===null)return;audio.effect('pick');clearHints();
    if(!selected){selected={r,c};render();return;}
    if(selected.r===r&&selected.c===c){selected=null;render();return;}
    if(state.grid[selected.r][selected.c]!==id){selected={r,c};combo=0;render();return;}
    const path=C.findPath(state.grid,selected,{r,c});if(!path){audio.effect('wrong');showToast('這兩張牌暫時連不起來，再找找看');selected={r,c};combo=0;render();return;}
    const a=selected,b={r,c},token=gameToken;locked=true;selected=null;drawPath(path);for(const p of [a,b])ui.board.querySelector(`.tile[data-r="${p.r}"][data-c="${p.c}"]`)?.classList.add('matching');audio.effect('match');
    setTimeout(()=>{if(token!==gameToken)return;state.grid[a.r][a.c]=null;state.grid[b.r][b.c]=null;ui.path.replaceChildren();const now=Date.now();combo=now-lastMatch<5000?combo+1:1;lastMatch=now;const bonus=Math.min(combo-1,9)*20;state.score+=100+bonus;ui.combo.textContent=combo>1?`連續配對 ×${combo}　＋${100+bonus} 分`:'配對成功 ＋100 分';locked=false;render();
      if(remaining()===0){state.elapsedMs=currentElapsed();state.finished=true;updateStats();save();$('winTime').textContent=timeString(state.elapsedMs);$('winScore').textContent=state.score.toLocaleString('zh-TW');audio.effect('win');setTimeout(()=>{if(token===gameToken)$('winDialog').showModal();},350);return;}
      if(!C.availableMove(state.grid)){const result=C.reshuffle(state.grid);if(result){state.grid=result.grid;render();showToast('暫時沒有配對，已幫你重新洗牌');audio.effect('shuffle');}else showToast('目前沒有可配對的牌，請開始新牌局');}save();
    },230);
  }
  ui.board.addEventListener('click',event=>{const tile=event.target.closest('.tile');if(tile)onTile(Number(tile.dataset.r),Number(tile.dataset.c));});
  $('hintBtn').addEventListener('click',()=>{if(state.paused||state.finished||locked)return;const move=C.availableMove(state.grid);if(!move){showToast('暫時沒有可配對的牌，試試洗牌');return;}selected=null;hinted=[move.a,move.b];state.score=Math.max(0,state.score-50);combo=0;ui.combo.textContent='找到一對囉！';audio.effect('hint');render();save();clearTimeout(hintTimer);hintTimer=setTimeout(()=>{hinted=[];render();},3500);});
  $('shuffleBtn').addEventListener('click',()=>{if(state.paused||state.finished||locked)return;const result=C.reshuffle(state.grid);if(!result){showToast('目前無法重新排列，請再試一次');return;}clearHints();selected=null;state.grid=result.grid;state.score=Math.max(0,state.score-150);combo=0;ui.combo.textContent='換個心情，繼續加油';audio.effect('shuffle');render();save();showToast('牌面已重新排列');});
  document.querySelectorAll('.theme-option').forEach(btn=>btn.addEventListener('click',()=>{theme=btn.dataset.theme;store.set('moonlit-theme',theme);audio.effect('pick');render();showToast(`已切換${btn.querySelector('strong').textContent}牌面`);}));
  $('pauseBtn').addEventListener('click',()=>setPaused(!state.paused));$('resumeBtn').addEventListener('click',()=>setPaused(false));
  function openDialog(dialog){dialog.dataset.resume=String(!state.paused&&!state.finished);if(!state.paused&&!state.finished)setPaused(true);dialog.showModal();}
  [$('helpDialog'),$('newDialog')].forEach(dialog=>{dialog.addEventListener('close',()=>{if(dialog.dataset.resume==='true'&&state&&!state.finished)setPaused(false);dialog.dataset.resume='false';});dialog.querySelectorAll('[data-close]').forEach(btn=>btn.addEventListener('click',()=>dialog.close()));});
  $('helpBtn').addEventListener('click',()=>openDialog($('helpDialog')));$('newGameBtn').addEventListener('click',()=>openDialog($('newDialog')));
  document.querySelectorAll('[data-level]').forEach(btn=>btn.addEventListener('click',()=>{$('newDialog').dataset.resume='false';$('newDialog').close();startGame(btn.dataset.level);audio.effect('hint');}));
  $('winAgain').addEventListener('click',()=>{$('winDialog').close();startGame(state.level);});$('winClose').addEventListener('click',()=>$('winDialog').close());
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')save();});
  window.addEventListener('pagehide',save);
  updateAudioButtons();if(!load())startGame('classic');else{render();if(!state.finished&&!C.availableMove(state.grid)){const result=C.reshuffle(state.grid);if(result){state.grid=result.grid;render();save();}}}
  setInterval(()=>{if(state&&!state.paused&&!state.finished)ui.time.textContent=timeString(currentElapsed());},250);
  setInterval(()=>{if(state&&!state.paused&&!state.finished)save();},5000);
})();
