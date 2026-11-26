/* Sichuan Mahjong Connect: pure, testable rules. Coordinates include an empty outer border. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MahjongCore = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const key = (r, c) => `${r},${c}`;
  function makeGrid(rows, cols) { return Array.from({ length: rows + 2 }, () => Array(cols + 2).fill(null)); }
  function shuffle(array, random = Math.random) {
    const a = array.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function scan(grid, start, target) {
    const rows = grid.length - 2, cols = grid[0].length - 2;
    const queue = [{r:start.r,c:start.c,d:-1,t:0,path:[{r:start.r,c:start.c}]}];
    const seen = new Map(), targets = new Map();
    for (let index = 0; index < queue.length; index++) {
      const node = queue[index];
      for (let d = 0; d < 4; d++) {
        const turns = node.t + (node.d !== -1 && node.d !== d ? 1 : 0);
        if (turns > 2) continue;
        const r = node.r + DIRS[d][0], c = node.c + DIRS[d][1];
        if (r < 0 || c < 0 || r > rows + 1 || c > cols + 1) continue;
        if (r === start.r && c === start.c) continue;
        const path = node.path.concat({r,c});
        if (grid[r][c] !== null) {
          if (target && r === target.r && c === target.c) return path;
          if (!target) targets.set(key(r,c), {r,c});
          continue;
        }
        const sk = `${r},${c},${d}`;
        if (seen.has(sk) && seen.get(sk) <= turns) continue;
        seen.set(sk, turns);
        queue.push({r,c,d,t:turns,path});
      }
    }
    return target ? null : Array.from(targets.values());
  }
  function findPath(grid,a,b) { return scan(grid,a,b); }
  function availableMove(grid) {
    const groups = new Map();
    for (let r=1;r<grid.length-1;r++) for (let c=1;c<grid[0].length-1;c++) {
      const id=grid[r][c]; if (id===null) continue;
      if (!groups.has(id)) groups.set(id,[]);
      groups.get(id).push({r,c});
    }
    for (const points of groups.values()) for(let i=0;i<points.length;i++) for(let j=i+1;j<points.length;j++) {
      const path=findPath(grid,points[i],points[j]);
      if(path) return {a:points[i],b:points[j],path};
    }
    return null;
  }
  function arrangement(mask, values, random = Math.random) {
    const rows=mask.length-2, cols=mask[0].length-2;
    let tileCount=0; for(let r=1;r<=rows;r++) for(let c=1;c<=cols;c++) if(mask[r][c]!==null) tileCount++;
    if(tileCount!==values.length*2) throw new Error('Pair count does not match the board');
    for (let attempt=0;attempt<80;attempt++) {
      const working=makeGrid(rows,cols), occupied=[];
      for(let r=1;r<=rows;r++) for(let c=1;c<=cols;c++) if(mask[r][c]!==null){working[r][c]=1;occupied.push({r,c});}
      const solution=[];
      while(occupied.length) {
        const starts=shuffle(occupied,random); let chosen=null;
        for(const a of starts) {
          const targets=scan(working,a,null);
          if(targets.length) { chosen={a,b:targets[Math.floor(random()*targets.length)]}; break; }
        }
        if(!chosen) break;
        working[chosen.a.r][chosen.a.c]=null; working[chosen.b.r][chosen.b.c]=null;
        const akey=key(chosen.a.r,chosen.a.c), bkey=key(chosen.b.r,chosen.b.c);
        for(let i=occupied.length-1;i>=0;i--) if(key(occupied[i].r,occupied[i].c)===akey||key(occupied[i].r,occupied[i].c)===bkey) occupied.splice(i,1);
        solution.push(chosen);
      }
      if(!occupied.length) {
        const pairs=shuffle(values,random), output=makeGrid(rows,cols);
        solution.forEach(({a,b},i)=>{output[a.r][a.c]=pairs[i];output[b.r][b.c]=pairs[i];});
        return {grid:output,solution};
      }
    }
    return null;
  }
  function createGame(rows,cols,random=Math.random) {
    if(rows*cols%2) throw new Error('Board must contain an even number of tiles');
    const mask=makeGrid(rows,cols), vals=[];
    for(let r=1;r<=rows;r++) for(let c=1;c<=cols;c++) mask[r][c]=1;
    const types=Array.from({length:24},(_,i)=>i);
    while(vals.length<rows*cols/2) vals.push(...shuffle(types,random));
    return arrangement(mask,vals.slice(0,rows*cols/2),random);
  }
  function reshuffle(grid,random=Math.random) {
    const counts=new Map();
    for(let r=1;r<grid.length-1;r++)for(let c=1;c<grid[0].length-1;c++){const id=grid[r][c];if(id!==null)counts.set(id,(counts.get(id)||0)+1);}
    const vals=[];for(const [id,n] of counts){if(n%2)throw new Error('Unpaired tile');for(let i=0;i<n/2;i++)vals.push(id);}
    return arrangement(grid,vals,random);
  }
  return {makeGrid,shuffle,findPath,availableMove,createGame,reshuffle};
});
