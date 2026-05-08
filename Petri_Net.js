

const PR = 28, TW = 62, TH = 36;




//if its too slow change to 800
const SIM_SPEED = 1100;

let nodes = {}, arcs = [], mode = 'select';

let arcStart = null, selected = null, idCtr = 0;


let simTokens = {};
let simRunning = false, simTimer = null;

let initialTokens = {};

function uid(p) { return p + (++idCtr); }











function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;'); }

function liveTokens(id) {

  return (id in simTokens) ? simTokens[id] : (nodes[id]?.tokens ?? 0);
}



function setMode(m) {
  mode = m; arcStart = null;


  document.getElementById('arc-prev').setAttribute('display','none');


  document.querySelectorAll('.toolbuttons').forEach(b => b.classList.remove('active'));
  
  
  
  const map = {select:'btn-select',place:'btn-place',transition:'btn-trans',arc:'btn-arc',biarc:'btn-biarc'};

  

  if(map[m]) document.getElementById(map[m]).classList.add('active');
  
  document.getElementById('mode-labell').textContent = 'mode: '+m;
}


function validate() {
	//check if place is in dictionary 
	//if not dont add to canvas
	
	}


function svgEl(tag, attrs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);

  for(const [k,v] of Object.entries(attrs)) el.setAttribute(k, v);

  return el;
}

function nodeCenter(n) {


  return n.type === 'place' ? {x:n.x, y:n.y} : {x:n.x+TW/2, y:n.y+TH/2};



}




function arcEndpoints(a, b) {


  const ac=nodeCenter(a), bc=nodeCenter(b);


  const dx=bc.x-ac.x, dy=bc.y-ac.y, d=Math.sqrt(dx*dx+dy*dy)||1;
  let sx,sy,ex,ey;

  if(a.type==='place'){sx=ac.x+dx/d*PR;sy=ac.y+dy/d*PR;}
  else{const t=Math.min((TW/2)/Math.abs(dx||.001),(TH/2)/Math.abs(dy||.001));sx=ac.x+dx*t;sy=ac.y+dy*t;}


  if(b.type==='place'){ex=bc.x-dx/d*(PR+7);ey=bc.y-dy/d*(PR+7);}

  else{const t=Math.min((TW/2+6)/Math.abs(dx||.001),(TH/2+6)/Math.abs(dy||.001));ex=bc.x-dx*t;ey=bc.y-dy*t;}
  return {sx,sy,ex,ey};


}







function getEnabledTransitions() {
  const result = [];


  for(const id in nodes) {


    const t = nodes[id];
    if(t.type !== 'transition' || !t.fire) continue;


    const inputs = arcs.filter(a => a.to === id);
    if(inputs.length === 0) continue;


    let ok = true;
    for(const arc of inputs) {
      if(liveTokens(arc.from) < (t.consume ?? 1)) { ok=false; break; }

    }
    if(ok) result.push(id);
  }
  return result;
}






function refreshAutoDisable() {


  for(const id in nodes) {

    const t = nodes[id];

    if(t.type !== 'transition') continue;

    const inputs = arcs.filter(a => a.to === id);

    t._autoDisabled = inputs.some(arc => liveTokens(arc.from) < (t.consume ?? 1));

  }
}







function pickFiringSet(enabled) {


  if(enabled.length === 0) return [];

  const sorted = [...enabled].sort((a,b) => (nodes[b].priority||0)-(nodes[a].priority||0));
  const topPrio = nodes[sorted[0]].priority || 0;


  const candidates = sorted.filter(id => (nodes[id].priority||0) === topPrio);
  const firing = [], reservations = {};

  for(const tid of candidates) {
    const inputs = arcs.filter(a => a.to === tid);
    const needed = nodes[tid].consume ?? 1;

    let conflict = false;
    for(const arc of inputs) {

      if((liveTokens(arc.from) - (reservations[arc.from]||0)) < needed) { conflict=true; break; }
      
    }
    if(!conflict) {


      firing.push(tid);
      for(const arc of inputs) reservations[arc.from] = (reservations[arc.from]||0) + needed;
    }
  }
  return firing;
}

function message(x) {
	
	//just use as print statment debugger probably idk
	
	}



function fireTransitions(toFire) {
  if(toFire.length === 0) return false;
  for(const tid of toFire) {

    const consume = nodes[tid].consume ?? 1;
    const deliver = nodes[tid].deliver ?? 1;



    for(const arc of arcs.filter(a => a.to === tid))   simTokens[arc.from] = liveTokens(arc.from) - consume;


    for(const arc of arcs.filter(a => a.from === tid)) simTokens[arc.to]   = liveTokens(arc.to)   + deliver;
    for(const arc of arcs.filter(a => a.bidir && (a.from===tid||a.to===tid))) {

      const other = arc.from===tid ? arc.to : arc.from;

      if(nodes[other]?.type==='place') simTokens[other] = liveTokens(other) + deliver;
    }
  }
  refreshAutoDisable();
  render();


  if(selected && nodes[selected]) showPanel(selected);
  return true;
}






function simStep() {


  const enabled = getEnabledTransitions();

  if(enabled.length === 0) { simPause(); return; }

  fireTransitions(pickFiringSet(enabled));
}





function simPlay() {


  if(simRunning) return;
  simRunning = true;


  document.getElementById('btn-play').disabled = true;

  document.getElementById('btn-pause').disabled = false;
  if(Object.keys(simTokens).length === 0) captureInitial();
  scheduleStep();

}





function scheduleStep() {


  if(!simRunning) return;

  simTimer = setTimeout(() => {
    const enabled = getEnabledTransitions();

    if(enabled.length === 0) { simPause(); return; }
    simStep();

    if(simRunning) scheduleStep();

  }, SIM_SPEED);
}





function simPause() {
  simRunning = false;

  clearTimeout(simTimer);

  document.getElementById('btn-play').disabled = false;

  document.getElementById('btn-pause').disabled = true;

}





function captureInitial() {
  initialTokens = {};
  for(const id in nodes) {
    if(nodes[id].type === 'place') initialTokens[id] = nodes[id].tokens ?? 0;
  }
}




function simReset() {

  simPause();


  simTokens = {};


  for(const id in nodes) {

    if(nodes[id].type === 'place' && id in initialTokens) nodes[id].tokens = initialTokens[id];
    if(nodes[id].type === 'transition') nodes[id]._autoDisabled = false;


  }
  render();
  if(selected && nodes[selected]) showPanel(selected);
}





function render() { renderArcs(); renderNodes(); }



function renderArcs() {
  const layer = document.getElementById('arcs-layer');
  layer.innerHTML = '';
  arcs.forEach(arc => {
    const s=nodes[arc.from], t=nodes[arc.to];


    if(!s||!t) return;

    const {sx,sy,ex,ey} = arcEndpoints(s,t);


    const line = svgEl('line',{x1:sx,y1:sy,x2:ex,y2:ey,stroke:'#555','stroke-width':1.5,'marker-end':'url(#arr)'});
    line.style.cursor = 'pointer';
    line.addEventListener('click',()=>{ if(mode==='select') deleteArc(arc); });

    layer.appendChild(line);


    if(arc.bidir) {
      const {sx:bsx,sy:bsy,ex:bex,ey:bey} = arcEndpoints(t,s);


      const back = svgEl('line',{x1:bsx+2.5,y1:bsy+2.5,x2:bex+2.5,y2:bey+2.5,stroke:'#555','stroke-width':1.5,'stroke-dasharray':'4,2','marker-end':'url(#arr)'});
      back.style.cursor = 'pointer';

      back.addEventListener('click',()=>{ if(mode==='select') deleteArc(arc); });
      layer.appendChild(back);



    }
  });
}




function deleteArc(arc) {


  if(confirm('Delete this arc?')) { arcs=arcs.filter(a=>a!==arc); render(); }
}




function renderNodes() {


  const layer = document.getElementById('nodes-layer');


  layer.innerHTML = '';
  const enabled = getEnabledTransitions();


  for(const id in nodes) {


    const n=nodes[id], isSel=selected===id;
    const g=svgEl('g',{}); g.style.cursor='pointer';


    if(n.type==='place') {

	//holy
      g.appendChild(svgEl('circle',{cx:n.x,cy:n.y,r:PR,fill:'#fff',stroke:isSel?'#000':'#444','stroke-width':isSel?2.5:1.5}));
      drawTokens(g, n.x, n.y, liveTokens(id));

      const lbl=svgEl('text',{x:n.x,y:n.y-PR-7,'text-anchor':'middle','font-size':13,fill:'#222','font-family':'system-ui,sans-serif'});
      lbl.textContent=n.name; g.appendChild(lbl);

    } else {
      const isEnabled=enabled.includes(id);

      const strokeCol = isSel ? '#000' : '#444';

      const strokeW = isSel ? 2.5 : 1.5;
      const fillCol = isEnabled ? '#e8e8e8' : '#f4f4f4';

      g.appendChild(svgEl('rect',{x:n.x,y:n.y,width:TW,height:TH,rx:3,fill:fillCol,stroke:strokeCol,'stroke-width':strokeW}));


      const lbl=svgEl('text',{x:n.x+TW/2,y:n.y+TH/2+5,'text-anchor':'middle','font-size':12,fill:'#222','font-family':'system-ui,sans-serif'});
      lbl.textContent=n.name; g.appendChild(lbl);


      if((n.priority||0) > 0) {


        const badge=svgEl('text',{x:n.x+4,y:n.y+10,'font-size':9,fill:'#777','font-family':'system-ui,sans-serif'});
        badge.textContent='p'+(n.priority||0); g.appendChild(badge);

      }


      const cd=svgEl('text',{x:n.x+TW/2,y:n.y+TH+11,'text-anchor':'middle','font-size':10,fill:'#999','font-family':'system-ui,sans-serif'});
      cd.textContent='-'+(n.consume??1)+'/+'+(n.deliver??1); g.appendChild(cd);



      const indX=n.x+TW-9, indY=n.y+5, indSize=6;

      if(isEnabled) {
        g.appendChild(svgEl('rect',{x:indX,y:indY,width:indSize,height:indSize,fill:'#333',rx:1}));
      } else {
        g.appendChild(svgEl('rect',{x:indX,y:indY,width:indSize,height:indSize,fill:'none',stroke:'#aaa','stroke-width':1,rx:1}));
      }
    }

    g.addEventListener('mousedown',e=>{e.stopPropagation();onNodeDown(id,e);});

    g.addEventListener('dblclick',e=>{e.stopPropagation();if(mode==='select')startInlineRename(id);});

    makeDraggable(g, id);
    layer.appendChild(g);
  }
}


function randInt(max) {
	return Math.floor(Math.random() * max);
	}


function drawTokens(g, cx, cy, t) {
	
	
	randInt(10);


  if(t<=0) return;


  const dots=[];
  if(t===1) dots.push([0,0]);


  else if(t===2) dots.push([-7,0],[7,0]);
  else if(t===3) dots.push([0,-7],[-7,5],[7,5]);

  else if(t===4) dots.push([-7,-7],[7,-7],[-7,7],[7,7]);
  else if(t===5) dots.push([0,-9],[-8,-2],[8,-2],[-5,7],[5,7]);
	


  if(t<=5) {


    dots.forEach(([dx,dy])=>g.appendChild(svgEl('circle',{cx:cx+dx,cy:cy+dy,r:4,fill:'#333'})));

  } else {
    const lbl=svgEl('text',{x:cx,y:cy+5,'text-anchor':'middle','font-size':15,fill:'#333','font-family':'system-ui,sans-serif','font-weight':600});
    lbl.textContent=t; g.appendChild(lbl);
  }




}






//

function onNodeDown(id, e) {



  clearInlineRename();
  if(mode==='select') {

    selected=id; render(); showPanel(id);

  } else if(mode==='arc'||mode==='biarc') {
    if(!arcStart) {
      arcStart=id;
    } else {


      if(arcStart===id){arcStart=null;return;}
      const s=nodes[arcStart],t=nodes[id];

      if(s.type===t.type){arcStart=null;document.getElementById('arc-prev').setAttribute('display','none');return;}
      if(!arcs.find(a=>a.from===arcStart&&a.to===id)) arcs.push({from:arcStart,to:id,bidir:mode==='biarc'});


      arcStart=null; document.getElementById('arc-prev').setAttribute('display','none');
      render();
    }


  }
}




let renameEl=null;

function startInlineRename(id) {



  clearInlineRename();
  const n=nodes[id], c=nodeCenter(n);


  const fo=svgEl('foreignObject',{x:c.x-56,y:c.y-(n.type==='place'?PR+36:TH/2+36),width:112,height:28});
  const inp=document.createElement('input');



  inp.value=n.name;
  inp.style.cssText='width:100%;font-size:13px;padding:3px 7px;border:1.5px solid #555;border-radius:5px;outline:none;font-family:system-ui,sans-serif;background:#fff;color:#222;';
  fo.appendChild(inp);


  document.getElementById('canvas').appendChild(fo);


  renameEl=fo;
  setTimeout(()=>{inp.focus();inp.select();},10);
  inp.addEventListener('keydown',ev=>{


    if(ev.key==='Enter'){n.name=inp.value.trim()||n.name;clearInlineRename();render();showPanel(id);}


    if(ev.key==='Escape')clearInlineRename();


    ev.stopPropagation();
  });
  inp.addEventListener('blur',()=>{n.name=inp.value.trim()||n.name;clearInlineRename();render();showPanel(id);});
}
function clearInlineRename(){if(renameEl){renameEl.remove();renameEl=null;}}






function showPanel(id) {
  const n=nodes[id];


  const body=document.getElementById('panel-body');

  if(!n){body.innerHTML='<p class="empty">select an element to edit</p>';return;}
  if(n.type==='place') {



    body.innerHTML=`

      <div class="prop-label">name</div>
      <input class="prop-input" id="pp-name" value="${esc(n.name)}">

      <div class="prop-label">initial tokens</div>
      <input class="prop-input" id="pp-tokens" type="number" min="0" max="999" value="${n.tokens||0}">

      <button class="prop-apply" onclick="applyPlace('${id}')">apply</button>
      <hr class="divider">

      <button class="prop-delete" onclick="deleteNode('${id}')">delete place</button>`;
  } else {
    const checked=n.fire?'checked':'';
    const autoWarn=n._autoDisabled?`<div class="disabled-warning">auto-disabled: not enough tokens in connected place</div>`:'';
    body.innerHTML=`
      <div class="prop-label">name</div>

      <input class="prop-input" id="tp-name" value="${esc(n.name)}">

      <div class="prop-label">fire order (priority)</div>
      <input class="prop-input" id="tp-prio" type="number" min="0" max="99" value="${n.priority||0}">

      <p class="hint">higher number fires first</p>
      <div class="prop-label">tokens to consume (per input)</div>

      <input class="prop-input" id="tp-consume" type="number" min="1" max="99" value="${n.consume??1}">



      <div class="prop-label">tokens to deliver (per output)</div>
      <input class="prop-input" id="tp-deliver" type="number" min="1" max="99" value="${n.deliver??1}">
      <div class="toggle-row">

        <span>fire enabled</span>

        <label class="toggle"><input type="checkbox" id="tp-fire" ${checked}><span class="toggle-slider"></span></label>

      </div>
      ${autoWarn}
      <button class="prop-apply" onclick="applyTrans('${id}')">apply</button>
      <hr class="divider">
      <button class="prop-delete" onclick="deleteNode('${id}')">delete transition</button>`;
  }
}





function applyPlace(id) {
  const n=nodes[id];



  const ne=document.getElementById('pp-name'), te=document.getElementById('pp-tokens');
  if(ne) n.name=ne.value.trim()||n.name;

  if(te) n.tokens=Math.max(0,parseInt(te.value)||0);

  render(); showPanel(id);

}




function applyTrans(id) {


  const n=nodes[id];
  const ne=document.getElementById('tp-name'),pe=document.getElementById('tp-prio'),



        ce=document.getElementById('tp-consume'),de=document.getElementById('tp-deliver'),fe=document.getElementById('tp-fire');
  if(ne) n.name=ne.value.trim()||n.name;
  if(pe) n.priority=Math.max(0,parseInt(pe.value)||0);


  if(ce) n.consume=Math.max(1,parseInt(ce.value)||1);

  if(de) n.deliver=Math.max(1,parseInt(de.value)||1);
  if(fe) n.fire=fe.checked;

  refreshAutoDisable(); render(); showPanel(id);
}




function deleteNode(id) {


  delete nodes[id];


  arcs=arcs.filter(a=>a.from!==id&&a.to!==id);
  selected=null;


  document.getElementById('panel-body').innerHTML='<p class="empty">select an element to edit</p>';
  render();
}





function deleteAll() {

  if(!confirm('Delete everything from the canvas?')) return;
  simPause();

  nodes={}; arcs=[]; selected=null; arcStart=null; simTokens={}; initialTokens={};
  clearInlineRename();

  document.getElementById('panel-body').innerHTML='<p class="empty">select an element to edit</p>';
  render();
}


const svg=document.getElementById('canvas');






svg.addEventListener('click',e=>{

  if(e.target.closest('g')) return;

  const r=svg.getBoundingClientRect();
  const mx=e.clientX-r.left, my=e.clientY-r.top;

  clearInlineRename();
  if(mode==='place') {


    const id=uid('P'), num=Object.values(nodes).filter(n=>n.type==='place').length+1;
    nodes[id]={type:'place',name:'P'+num,x:mx,y:my,tokens:0};
    if(simRunning) simTokens[id]=0;


    render();
  } else if(mode==='transition') {
    const id=uid('T'), num=Object.values(nodes).filter(n=>n.type==='transition').length+1;

    nodes[id]={type:'transition',name:'T'+num,x:mx-TW/2,y:my-TH/2,fire:false,priority:0,consume:1,deliver:1};

    render();
  } else if(mode==='select') {
    selected=null;

    document.getElementById('panel-body').innerHTML='<p class="empty">select an element to edit</p>';
    render();
  }
});




svg.addEventListener('mousemove',e=>{


  if((mode==='arc'||mode==='biarc')&&arcStart) {
    const r=svg.getBoundingClientRect();

    const sc=nodeCenter(nodes[arcStart]);

    const prev=document.getElementById('arc-prev');
    prev.setAttribute('display','');

    prev.setAttribute('x1',sc.x); prev.setAttribute('y1',sc.y);


    prev.setAttribute('x2',e.clientX-r.left); prev.setAttribute('y2',e.clientY-r.top);
  }
});




document.getElementById('canvas-wrap').addEventListener('contextmenu',e=>{


  e.preventDefault();

  if(mode!=='select'||!selected) return;


  if(confirm('Delete "'+nodes[selected].name+'"?')) deleteNode(selected);
});





function makeDraggable(g,id) {
  let dragging=false,ox=0,oy=0;



  g.addEventListener('mousedown',e=>{if(mode!=='select')return;dragging=true;ox=e.clientX;oy=e.clientY;e.preventDefault();});


  document.addEventListener('mousemove',e=>{if(!dragging)return;nodes[id].x+=e.clientX-ox;nodes[id].y+=e.clientY-oy;ox=e.clientX;oy=e.clientY;render();});

  document.addEventListener('mouseup',()=>{dragging=false;});
}


setMode('select');






