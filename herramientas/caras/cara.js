const hex=h=>[1,3,5].map(i=>Math.pow(parseInt(h.substr(i,2),16)/255,2.2));
const G={
 abuelo:{skin:'#e2ad8b',hair:'#cfcac2',cloth:'#efeadb',cloth2:'#8fa7c4',lip:'#a8584c',fem:0,age:1,jaw:1,d:{HAIR:1,BEARD:1,GLASS:1,COLLAR:1,KNIT:2}},
 ana:{skin:'#e8b393',hair:'#6b3a1e',cloth:'#cf3a30',cloth2:'#f0c0b4',lip:'#c43a42',fem:1,age:0,jaw:.88,d:{HAIR:2,EARR:1,MOUTH:2,COLLAR:3}},
 pepe:{skin:'#c98d63',hair:'#1f1512',cloth:'#7a4cc4',cloth2:'#cdbbea',lip:'#94483a',fem:0,age:.4,jaw:1.08,d:{HAIR:3,BEARD:2,COLLAR:1,KNIT:2,THICK:1.5}},
 carmen:{skin:'#a96d47',hair:'#2a1712',cloth:'#2f74c4',cloth2:'#ffffff',lip:'#b8434a',fem:1,age:.2,jaw:.92,d:{HAIR:4,EARR:1,MOUTH:2,COLLAR:2,KNIT:1}},
 luis:{skin:'#6f4429',hair:'#15100e',cloth:'#ee8420',cloth2:'#ffffff',lip:'#5e2c22',fem:0,age:0,jaw:.98,d:{HAIR:5,MOUTH:1,COLLAR:4,THICK:1}},
 abuela:{skin:'#ecc0a2',hair:'#dcd8d2',cloth:'#c07ab0',cloth2:'#f7e6f0',lip:'#c25a62',fem:1,age:1,jaw:.95,d:{VIEW:1.62,CY:.03,HAIR:6,GLASS:1,EARR:2,PEARL:1,MOUTH:2,COLLAR:3,KNIT:1}},
 sombrero:{skin:'#b97a50',hair:'#e6e2da',cloth:'#5fa889',cloth2:'#f4f7f0',lip:'#8c4a38',fem:0,age:1,jaw:1.04,d:{VIEW:1.50,CY:-.06,HAIR:8,BEARD:1,HAT:1,COLLAR:1,KNIT:2,THICK:1}},
 gorra:{skin:'#f0c4a4',hair:'#c8702c',cloth:'#f2c330',cloth2:'#2d62b8',lip:'#b45a4c',fem:0,age:0,jaw:.94,d:{HAIR:3,HAT:2,MOUTH:1,COLLAR:2,FRECK:1}},
 flequillo:{skin:'#f0caa6',hair:'#1a1516',cloth:'#22a39a',cloth2:'#e8fbf8',lip:'#cc4a55',fem:1,age:0,jaw:.90,d:{HAIR:7,EARR:2,MOUTH:2,COLLAR:2,KNIT:3}},
};
let gl,cv,FS;const P={};
function init(fs){FS=fs;cv=document.createElement('canvas');gl=cv.getContext('webgl2',{premultipliedAlpha:false,preserveDrawingBuffer:true});return !!gl;}
function prog(n){if(P[n])return P[n];const D=Object.assign({HAIR:0,BEARD:0,GLASS:0,EARR:0,PEARL:0,HAT:0,COLLAR:2,MOUTH:0,KNIT:0,FRECK:0,THICK:0,VIEW:1.46,CY:-.10},G[n].d);const fl=['THICK','VIEW','CY'];
 const df=Object.entries(D).map(([k,v])=>`#define ${k} ${fl.includes(k)?Number(v).toFixed(3):v}`).join('\n');const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(n+': '+(gl.getShaderInfoLog(o)||'contexto perdido'));return o;};
 const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,`#version 300 es
 void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS.replace('//DEF',df)));gl.linkProgram(p);return P[n]=p;}
function cara(n,size,ss=2,yaw=.30,tilt=.04){const c=G[n],p=prog(n);gl.useProgram(p);cv.width=cv.height=size*ss;gl.viewport(0,0,cv.width,cv.height);const u=k=>gl.getUniformLocation(p,k);
 gl.uniform2f(u('uRes'),cv.width,cv.height);for(const [k,v] of [['uSkin',c.skin],['uHair',c.hair],['uCloth',c.cloth],['uCloth2',c.cloth2],['uLip',c.lip]])gl.uniform3fv(u(k),hex(v));
 for(const [k,v] of [['uFem',c.fem],['uAge',c.age],['uYaw',yaw],['uTilt',tilt],['uJaw',c.jaw]])gl.uniform1f(u(k),v);
 gl.enable(gl.SCISSOR_TEST);const T=128,px=new Uint8Array(4);for(let y=0;y<cv.height;y+=T)for(let x=0;x<cv.width;x+=T){gl.scissor(x,y,T,T);gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);}
 const k=document.createElement('canvas');k.width=k.height=size;const x=k.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(cv,0,0,size,size);return k.toDataURL('image/png');}
Object.assign(window,{G,init,cara});
