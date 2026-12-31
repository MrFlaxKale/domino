const D=Math.PI/180, lerp=(a,b,t)=>a+(b-a)*t;
const hex=h=>{const n=parseInt(h.slice(1),16);return [n>>16,(n>>8)&255,n&255].map(c=>Math.pow(c/255,2.2));};
// Personajes. seat: hacia dónde apunta la mano en pantalla (grados, 0 = arriba); mirror: zurdo.
// La luz viene siempre de arriba a la izquierda, así que hace falta un dibujo por cada sitio donde se siente (SITIOS)
const SITIOS={abuelo:[0,1,2,3],ana:[2,0,1,3],pepe:[1,0,2,3],carmen:[2,0,1,3],luis:[3,0,1,2],abuela:[0,1,2,3],sombrero:[0,1,2,3],gorra:[0,1,2,3],flequillo:[0,1,2,3]};   // 0 abajo, 1 derecha, 2 arriba, 3 izquierda. El primero es el que no lleva número
const CH={
 abuelo:{seat:0,skin:'#e2ad8b',fem:0,age:1,wide:1.0,vein:1,watch:1,ring:1,bracelet:0,polish:0,nail:'#ffffff',long:0,hair:{n:900,col:'#8d857b',a:.55},sleeve:1,sy:-7,piece:2,cloth:'#e9e6dc',cloth2:'#8fa7c4',tint:'#7fa0c8'},
 ana:{seat:180,skin:'#e8b393',fem:1,age:0,wide:1.0,vein:.12,watch:0,ring:1,bracelet:1,polish:1,nail:'#c81a2a',long:.55,hair:null,sleeve:1,sy:-12,piece:2,cloth:'#c8392f',cloth2:'#f0c0b4'},
 pepe:{seat:-90,skin:'#c98d63',fem:0,age:.45,wide:1.13,vein:.7,watch:0,ring:0,bracelet:0,polish:0,nail:'#ffffff',long:0,hair:{n:2300,col:'#1d120b',a:.66},sleeve:1,sy:-11,piece:2,cloth:'#6d44b0',cloth2:'#cdbbea'},
 carmen:{seat:180,skin:'#a96d47',fem:1,age:.25,wide:1.06,vein:.2,watch:0,ring:2,bracelet:0,polish:.85,nail:'#e9a9a0',long:.3,hair:null,sleeve:3,sy:-.6,piece:1,cloth:'#2f74c4',cloth2:'#ffffff'},
 luis:{seat:90,mirror:1,skin:'#6f4429',fem:0,age:0,wide:.98,vein:.35,watch:0,ring:0,bracelet:0,polish:0,nail:'#ffffff',long:0,hair:null,sleeve:2,sy:-1.2,piece:1,cloth:'#e07a1c',cloth2:'#ffffff'},
 abuela:{seat:0,skin:'#ecc0a2',fem:1,age:1,wide:1.0,vein:.75,watch:0,ring:2,bracelet:0,polish:.7,nail:'#d98aa0',long:.15,hair:null,sleeve:3,sy:-.6,piece:1,cloth:'#c07ab0',cloth2:'#f7e6f0'},
 sombrero:{seat:0,skin:'#b97a50',fem:0,age:1,wide:1.05,vein:1,watch:0,ring:1,bracelet:0,polish:0,nail:'#ffffff',long:0,hair:{n:1000,col:'#9c948a',a:.5},sleeve:1,sy:-9,piece:2,cloth:'#5fa889',cloth2:'#f4f7f0'},
 gorra:{seat:0,skin:'#f0c4a4',fem:0,age:0,wide:.94,vein:.25,watch:0,ring:0,bracelet:0,polish:0,nail:'#ffffff',long:0,hair:null,sleeve:2,sy:-1.2,piece:1,cloth:'#efbf2e',cloth2:'#ffffff'},
 flequillo:{seat:0,skin:'#f0caa6',fem:1,age:0,wide:.98,vein:.1,watch:0,ring:1,bracelet:0,polish:1,nail:'#1f9a90',long:.4,hair:null,sleeve:2,sy:-1.2,piece:1,stripe:1,cloth:'#22a39a',cloth2:'#e8fbf8'},
};
// Posturas: [separación, flexión nudillo, media, punta] por dedo (índice..meñique) y pulgar [ángulo1, ángulo2, bajada]
const POSE={
 abierta:{f:[[-9,4,12,8],[-1,3,12,8],[7,6,14,9],[17,9,16,10]],t:[-34,-20,8]},
 agarre:{f:[[-2,30,34,16],[0,33,37,18],[2,37,44,20],[5,40,48,22]],t:[2,24,16]},
 golpe:{f:[[-8,21,17,3],[-1,20,18,3],[6,22,20,5],[14,24,22,6]],t:[-18,-3,12]},
 suelta:{f:[[-7,-4,10,6],[-1,-6,10,6],[5,-3,12,7],[13,0,15,9]],t:[-23,-12,4]},
 floja:{f:[[-3,24,38,22],[0,28,44,25],[3,33,48,27],[8,36,50,28]],t:[-8,8,12]},
 puno:{puno:1,f:[[-3,78,97,58],[0,81,99,58],[2,81,99,58],[4,75,97,58]],t:[-8,30,40]},
};
function mix(a,b,t){return {f:a.f.map((r,i)=>r.map((v,j)=>lerp(v,b.f[i][j],t))),t:a.t.map((v,j)=>lerp(v,b.t[j],t))};}
function rig(c,p){
 const w=(c.fem?.86:1)*c.wide, th=(c.fem?.86:1.07)*Math.sqrt(c.wide), ln=c.fem?.97:1, J=[],R=[];
 const m=[[-2.72,8.6,.32],[-.62,9.15,.52],[1.42,8.65,.38],[3.22,7.6,.02]], L=[[4.3,2.6,2.0],[4.8,3.0,2.1],[4.4,2.8,2.1],[3.4,2.0,1.8]];
 const rr=[[.95,.85,.76,.60],[.97,.87,.78,.62],[.91,.81,.72,.58],[.78,.68,.61,.49]];
 const [a1,a2,dz]=p.t; const j1=[-3.95*w,4.7,-.75]; const dir=(a,z)=>[Math.sin(a*D)*Math.cos(z*D),Math.cos(a*D)*Math.cos(z*D),-Math.sin(z*D)];
 const add=(p,d,l)=>p.map((v,i)=>v+d[i]*l); const j2=add(j1,dir(a1-6,dz),3.5*ln), j3=add(j2,dir(a2-6,dz+6),2.45*ln);
 J.push([-1.45*w,1.4,-.5],j1,j2,j3); R.push(1.3*th,1.06*th,.93*th,.72*th);
 for(let i=0;i<4;i++){let q=[m[i][0]*w,m[i][1],m[i][2]],z=0;J.push(q);R.push(rr[i][0]*th);for(let k=0;k<3;k++){z+=p.f[i][k+1];q=add(q,dir(p.f[i][0]+m[i][0]*1.2,z),L[i][k]*ln);J.push(q);R.push(rr[i][k+1]*th);}}
 return {J,R,puno:p.puno,flex:[.3,...p.f.map(r=>Math.max(0,Math.min(1,r[2]/45)))]};
}
let gl,prog,cv,FS,progs={},log=[];
function init(fs){FS=fs;cv=document.createElement('canvas');gl=cv.getContext('webgl2',{premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false});return !!gl;}
function use(part,sleeve){const k=part+'-'+sleeve;if(!progs[k]){const t=performance.now();
 const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o)||'contexto perdido');return o;};
 const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,`#version 300 es
 void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`));
 gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS.replace('precision highp float;',`precision highp float;\n#define PART ${part}\n#define SLEEVE ${sleeve}\n`)));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p)||'contexto perdido');progs[k]=p;log.push(k+' '+Math.round(performance.now()-t)+'ms');}
 prog=progs[k];gl.useProgram(prog);}
function render(name,part,pose,box,ppc,ss=2){const c=CH[name];const slv=(part===c.piece||(c.piece===1&&part===2))?c.sleeve:0;use(part,slv);const W=Math.round((box[2]-box[0])*ppc),H=Math.round((box[3]-box[1])*ppc);cv.width=W*ss;cv.height=H*ss;gl.viewport(0,0,cv.width,cv.height);
 const u=n=>gl.getUniformLocation(prog,n),r=rig(c,pose);gl.uniform2f(u('uRes'),cv.width,cv.height);gl.uniform4f(u('uBox'),...box);gl.uniform3fv(u('J'),r.J.flat());gl.uniform1fv(u('R'),r.R);gl.uniform1fv(u('uFlex'),r.flex);gl.uniform1i(u('uPart'),part);
 // luz fija en la pantalla (arriba a la izquierda), pasada al giro de cada asiento
 const a=c.seat*D,lx=-.50,ly=.58,lz=.80;let x=lx*Math.cos(a)-ly*Math.sin(a),y=lx*Math.sin(a)+ly*Math.cos(a);if(c.mirror)x=-x;const n=Math.hypot(x,y,lz);gl.uniform3f(u('uL'),x/n,y/n,lz/n);
 gl.uniform3fv(u('uSkin'),hex(c.skin));gl.uniform3fv(u('uCloth'),hex(c.cloth));gl.uniform3fv(u('uCloth2'),hex(c.cloth2));gl.uniform3fv(u('uNail'),hex(c.nail));
 for(const [k,v] of [['uFem',c.fem],['uAge',c.age],['uWide',c.wide],['uPolish',c.polish],['uLongNail',c.long],['uVein',c.vein],['uSleeveY',c.sy],['uStripe',c.stripe||0],['uPuno',pose.puno?1:0]])gl.uniform1f(u(k),v);
if(c.piece===1&&part===2)gl.uniform1f(u('uSleeveY'),12);
 gl.uniform1i(u('uWatch'),c.watch);gl.uniform1i(u('uRing'),c.ring);gl.uniform1i(u('uBracelet'),c.bracelet);
 gl.enable(gl.SCISSOR_TEST);const T=160,px=new Uint8Array(4);for(let y0=0;y0<cv.height;y0+=T)for(let x0=0;x0<cv.width;x0+=T){gl.scissor(x0,y0,T,T);gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(x0,y0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);}
 let k=document.createElement('canvas');k.width=W;k.height=H;const x2=k.getContext('2d');x2.imageSmoothingQuality='high';x2.drawImage(cv,0,0,W,H);if(c.hair)hair(x2,c,part,box,ppc,r);return k;}
// vello: trazos finos y curvos, a favor del brazo
function hair(x,c,part,box,ppc,r){let s=7+part*31;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;const X=v=>(v-box[0])*ppc,Y=v=>(box[3]-v)*ppc;x.save();x.globalCompositeOperation='source-atop';x.lineCap='round';x.strokeStyle=c.hair.col;
 const one=(px,py,l,a,al)=>{const b=(rnd()-.5)*.9;x.globalAlpha=al*c.hair.a*(.45+.55*rnd());x.lineWidth=ppc*(.028+.022*rnd());x.beginPath();x.moveTo(X(px),Y(py));x.quadraticCurveTo(X(px+Math.sin(a)*l*.5),Y(py+Math.cos(a)*l*.5),X(px+Math.sin(a+b)*l),Y(py+Math.cos(a+b)*l));x.stroke();};
 if(part===0){for(let i=0;i<c.hair.n*.10;i++){const g=Math.sqrt(-2*Math.log(rnd()+1e-6))*Math.cos(6.283*rnd()),py=-2+Math.pow(rnd(),1.7)*8.5,px=1.1+g*1.25;if(Math.abs(px)>3)continue;one(px,py,.5+rnd()*.45,.35+.5*(rnd()-.3)+px*.12,.50*(1-Math.max(0,py)/9));}
  if(!r.puno)for(let f=1;f<5;f++)for(let i=0;i<Math.min(16,c.hair.n*.006);i++){const a=r.J[f*4],b=r.J[f*4+1],t=.25+.5*rnd();one(lerp(a[0],b[0],t)+(rnd()-.5)*.8,lerp(a[1],b[1],t),.45+rnd()*.3,.4*(rnd()-.3),.6);}}
 if(part===1)for(let i=0;i<c.hair.n;i++){const py=1-Math.pow(rnd(),.85)*30,wd=(2.9+1.4*Math.min(1,Math.max(0,-py)/15))*c.wide*(c.piece===2?1:1),u=rnd()*2-1,f=Math.min(1,.3+Math.max(0,-py)/7)*Math.min(1,(29+py)/5);if(f>0)one(u*wd,py,.7+rnd()*.7,.55+(rnd()-.5)*1.1+(u>0?.25:-.35),f);}
 if(part===2)for(let i=0;i<c.hair.n*.3;i++){const py=3-rnd()*(2.4-c.sy);one((rnd()*2-1)*4.4*c.wide,py,.6+rnd()*.5,(rnd()-.5)*1.4,.6*Math.min(1,(3.2-py)/3));}
 x.restore();}

// Recorrido de la mano: relajada -> suelta -> golpe -> agarre, en 9 pasos
const PASOS=()=>{const {floja:F,suelta:S,golpe:G,agarre:A}=POSE;return [F,mix(F,S,.33),mix(F,S,.66),S,mix(S,G,.5),G,mix(G,A,.36),mix(G,A,.7),A];};
window.PASOS=PASOS;

// Lámina de un personaje: 9 manos y el puño (5+5), antebrazo y brazo
const mixY=(a,b,t)=>a+(b-a)*t;
function lamina(n){const c=CH[n],P=PASOS(),k=document.createElement('canvas');k.width=2304;k.height=1152;const x=k.getContext('2d');
 // Ancho y centro del antebrazo en la muñeca (cm)
 const muneca=(()=>{const h=render(n,1,P[0],[-7,-31,7,4],20),d=h.getContext('2d').getImageData(0,4*20,h.width,1).data;let L=-1,R=-1;for(let i=0;i<h.width;i++)if(d[i*4+3]>127){if(L<0)L=i;R=i+1;}return {w:(R-L)/40,x:(L+R)/40-7};})();
 [...P,POSE.puno].forEach((q,i)=>{const h=render(n,0,q,[-8,-4,7,20],24),cx=h.getContext('2d');
  cx.globalCompositeOperation='destination-out';const X=v=>(v+8)*24,Y=v=>(20-v)*24;
  const hw=2.95*(c.fem?.79:1)*c.wide;
  // La base de la mano se estrecha, para que al doblar la muñeca no asome por los lados
  const estrecha=(y0,y1,k)=>{cx.fillStyle='#000';for(const s of [-1,1]){cx.beginPath();cx.moveTo(X(s*9),Y(y0));cx.lineTo(X(s*(hw+.25)),Y(y0));cx.quadraticCurveTo(X(s*hw*.95),Y(mixY(y0,y1,.35)),X(s*hw*k),Y(y1));cx.lineTo(X(s*9),Y(y1));cx.fill();}};
  if(c.piece===2){
   // Sin manga: fila a fila, la mano se va estrechando hasta medir lo mismo que el antebrazo en la muñeca, y acaba redonda.
   // Así los dos contornos se continúan aunque la muñeca se doble
   const copia=document.createElement('canvas');copia.width=h.width;copia.height=h.height;copia.getContext('2d').drawImage(h,0,0);
   const y0=2.6,top=Math.round(Y(y0)),H=h.height-top,px=cx.getImageData(0,top,h.width,H).data;
   cx.globalCompositeOperation='source-over';cx.clearRect(0,top,h.width,H);
   for(let j=0;j<H;j++){let L=-1,R=-1;for(let i=0;i<h.width;i++)if(px[(j*h.width+i)*4+3]>127){if(L<0)L=i;R=i+1;}
    if(L<0)continue;const y=y0-(j+.5)/24,k=Math.min(1,(y0-y)/y0),s=k*k*(3-2*k);
    const half=y>0?mixY((R-L)/2,muneca.w*24,s):y>-muneca.w?24*Math.sqrt(muneca.w*muneca.w-y*y):0;if(half<1)continue;
    const mid=mixY((L+R)/2,X(muneca.x),s),e=half/((R-L)/2);cx.drawImage(copia,L-2,top+j,R-L+4,1,mid-half-2*e,top+j,(R-L+4)*e,1);}
   cx.globalCompositeOperation='destination-out';const g=cx.createLinearGradient(0,Y(.7),0,Y(-1.6));g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,1)');cx.fillStyle=g;cx.fillRect(0,Y(.7),h.width,h.height);}
  else{ // manga larga: la muñeca entra en el puño y se estrecha por dentro, para poder doblarse sin asomar ni dejar hueco
   estrecha(-.5,-4.1,.62);
   cx.globalCompositeOperation='source-atop';const g=cx.createLinearGradient(0,Y(1.1),0,Y(-1.1));g.addColorStop(0,'rgba(20,8,4,0)');g.addColorStop(1,'rgba(20,8,4,.5)');cx.fillStyle=g;cx.fillRect(0,Y(1.1),h.width,h.height);}
  x.drawImage(h,(i%5)*360,(i/5|0)*576);});
 // El final del antebrazo se funde con el brazo: el codo no tiene borde, se doble como se doble
 {const h=render(n,1,P[0],[-7,-31,7,4],20),cx=h.getContext('2d'),g=cx.createLinearGradient(0,(4+24.3)*20,0,(4+28.6)*20);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,1)');cx.globalCompositeOperation='destination-out';cx.fillStyle=g;cx.fillRect(0,28.3*20,h.width,h.height);x.drawImage(h,1800,0);}
 x.drawImage(render(n,2,P[0],[-8,-44,8,6],14),2080,0);return k;}
function agarres(n){const c=CH[n],P=PASOS(),pt=(q,t)=>{const J=rig(c,q).J,m=(...a)=>[0,1].map(k=>a.reduce((s,i)=>s+J[i][k],0)/a.length);const A=m(3,7,11),G=m(7,11,15);A[1]+=1.1;G[1]-=.7;return [0,1].map(k=>+lerp(G[k],A[k],t).toFixed(2));};return P.map((q,i)=>i<=5?pt(P[5],0):pt(q,(i-5)/3));}
// Dónde toca la mesa el puño: en medio de los nudillos
function toque(n){const J=rig(CH[n],POSE.puno).J;return [0,1].map(k=>+((J[5][k]+J[9][k]+J[13][k])/3).toFixed(2));}
Object.assign(window,{lamina,agarres,toque});
