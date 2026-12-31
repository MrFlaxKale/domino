#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes; uniform vec4 uBox;           // x0,y0,x1,y1 en cm
uniform vec3 J[20]; uniform float R[20]; uniform float uFlex[5];
#define uPart PART
uniform int uZero;                               // 0 mano, 1 antebrazo, 2 brazo
uniform vec3 uL;                                 // luz
uniform vec3 uSkin, uCloth, uCloth2, uNail;
uniform float uFem, uAge, uWide, uPolish, uLongNail, uVein, uPuno; // uPuno: puño cerrado, las uñas de los dedos quedan debajo
#define uSleeve SLEEVE
                            // 0 nada, 1 puño camisa, 2 sudadera, 3 punto
uniform float uSleeveY,uStripe;                          // dónde empieza la manga (en su pieza)
uniform int uWatch, uRing, uBracelet;
#define PI 3.14159265
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float dot2(vec3 v){return dot(v,v);}
float rc(vec3 p,vec3 a,vec3 b,float r1,float r2){
 vec3 ba=b-a;float l2=dot(ba,ba),rr=r1-r2,a2=l2-rr*rr,il2=1./l2;vec3 pa=p-a;float y=dot(pa,ba),z=y-l2;
 float x2=dot2(pa*l2-ba*y),y2=y*y*l2,z2=z*z*l2;float k=sign(rr)*rr*rr*x2;
 if(sign(z)*a2*z2>k)return sqrt(x2+z2)*il2-r2;
 if(sign(y)*a2*y2<k)return sqrt(x2+y2)*il2-r1;
 return (sqrt(x2*a2*il2)+y*rr)*il2-r1;}
float ell(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/k1;}
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));}
// medio ancho y grosor del antebrazo según y (0 = muñeca, negativo hacia el codo)
vec2 fore(float y){float t=clamp(-y/26.,0.,1.);
 float a=mix(2.75,3.05,smoothstep(0.,.18,t))+1.45*smoothstep(.12,.68,t)-.35*smoothstep(.78,1.,t);
 float b=1.85+1.9*smoothstep(.08,.7,t);return vec2(a,b)*mix(1.,.79,uFem)*uWide;}
vec2 upper(float y){float t=clamp(-y/34.,0.,1.);return vec2(4.05+1.2*sin(t*2.2),3.7+1.2*t)*mix(1.,.8,uFem)*uWide;}
float tube(vec3 p,vec2 r,float y0,float y1){float k=length(vec2(p.x/r.x,p.z/r.y));float d=(k-1.)*min(r.x,r.y);
 float c=max(p.y-y1,y0-p.y);return smin(-smin(-d,-c,.9),1e4,.01)*1.;}
float capTube(vec3 p,vec2 r,float y0,float y1){float yc=clamp(p.y,y0,y1);vec3 q=vec3(p.x,(p.y-yc),p.z);
 vec3 rr=vec3(r.x,min(r.x,r.y)*1.05,r.y);return (length(q/rr)-1.)*min(r.x,r.y);}
float fingerD(vec3 p,int i){int b=i*4;
 float d=rc(p,J[b],J[b+1],R[b],R[b+1]);d=smin(d,rc(p,J[b+1],J[b+2],R[b+1],R[b+2]),.14);d=smin(d,rc(p,J[b+2],J[b+3],R[b+2],R[b+3]),.14);
 float kk=mix(.985,1.035,uAge)-.02*uFem;d=smin(d,length(p-J[b+1]-vec3(0,0,.06))-R[b+1]*kk,.16);d=smin(d,length(p-J[b+2])-R[b+2]*kk,.12);return d;}
void nailFrame(int i,out vec3 t,out vec3 d,out vec3 n,out vec3 s){int b=i*4;t=J[b+3];d=normalize(J[b+3]-J[b+2]);
 vec3 up=(i==0)?normalize(vec3(-.35,0.,1.)):vec3(0,0,1);s=normalize(cross(d,up));n=cross(s,d);}
// máscara de la uña: 1 dentro
float nailMask(vec3 p,int i,out vec2 uv){vec3 t,d,n,s;nailFrame(i,t,d,n,s);float r=R[i*4+3];vec3 q=p-t;
 float a=dot(q,d),b=dot(q,s),h=dot(q,n);uv=vec2(b/(r*.80),(a+r*.12)/(r*1.12));if(h<r*.12||abs(uv.y)>1.3||abs(uv.x)>1.3)return 0.;
 float k=pow(pow(abs(uv.x),3.2)+pow(abs(uv.y),clamp(2.6+uv.y,1.8,3.6)),1./2.8);return 1.-smoothstep(.93,1.02,k);}
float skinBase(vec3 p){
 if(uPart==2)return capTube(p,upper(p.y),-40.,0.);
 float f=capTube(p,fore(p.y),-25.,uPart==0?1.2:.6);
 if(uPart==1)return f;
 float w=mix(1.,.86,uFem)*uWide,pd=1e4;
 for(int i=1;i<5;i++){int b=i*4;vec3 W=vec3(J[b].x*.50,.6,-.05);pd=smin(pd,rc(p,W,J[b],1.02*w,R[b]*1.03),.95);}
 pd=smin(pd,ell(p-vec3(.25*w,5.0,-.55),vec3(3.55*w,4.3,1.05)),.9);
 pd=smin(pd,rc(p,vec3(-1.45*w,1.4,-.5),J[1],1.3*w,R[1]*1.02),.9);                         // base del pulgar
 pd=smin(pd,rc(p,mix(vec3(-1.45*w,1.4,-.5),J[1],.72),mix(vec3(J[4].x*.5,.6,0.),J[4],.60)+vec3(0,0,-.5),.62,.62),1.1); // membrana
 pd=smin(pd,rc(p,vec3(2.35*w,1.6,-.45),J[16]+vec3(.15,-.6,-.25),1.05*w,.72*w),.9);          // canto de la mano
 pd=smin(pd,f,1.7);
 float th=rc(p,J[1],J[2],R[1],R[2]);th=smin(th,rc(p,J[2],J[3],R[2],R[3]),.15);th=smin(th,length(p-J[2])-R[2]*1.05,.25);
 float fd=fingerD(p,1);for(int i=2;i<5;i++)fd=smin(fd,fingerD(p,i),.10);
 return smin(smin(pd,fd,.62),th,.55);}
float vein(vec2 q){q+=.22*(vec2(noise(vec3(q*.9,1.)),noise(vec3(q*.9,5.)))-.5);
 float d=min(min(seg(q,vec2(-1.1,.6),vec2(-.9,3.2)),seg(q,vec2(-.9,3.2),vec2(.35,6.4))),seg(q,vec2(.35,6.4),vec2(.42,8.0)));
 d=min(d,min(seg(q,vec2(.9,1.2),vec2(1.3,4.2)),seg(q,vec2(1.3,4.2),vec2(2.35,7.0))));d=min(d,seg(q,vec2(-.9,3.2),vec2(-1.9,6.0)));d=min(d,seg(q,vec2(1.3,4.2),vec2(.3,5.6)));
 d=min(d,min(seg(q,vec2(-1.1,.6),vec2(-.4,-6.)),seg(q,vec2(-.4,-6.),vec2(1.2,-15.))));d=min(d,seg(q,vec2(1.4,-1.),vec2(.2,-9.)));return d;}
float skinD(vec3 p){if(uPart==1&&uSleeve>=2)return 1e4;float d=skinBase(p);if(d>.5)return d;
 float up=smoothstep(-.4,.6,p.z);
 if(uPart==0){
  // tendones y nudillos
  for(int i=1;i<5;i++){vec3 m=J[i*4];vec2 a=vec2(m.x*.32,1.2),b=m.xy;float s=seg(p.xy,a,b),y=smoothstep(2.2,5.5,p.y)*(1.-smoothstep(m.y-.9,m.y-.1,p.y));
   d-=up*y*mix(.13,.06,uFem)*(1.+uAge*.7)*exp(-s*s*9.);
   vec2 k=p.xy-m.xy-vec2(0,-.1);d-=up*mix(.17,.10,uFem)*exp(-dot(k,k)*1.5);}
  // arrugas en las articulaciones
  for(int i=0;i<5;i++)for(int j=1;j<3;j++){if(i==0&&j==1)continue;vec3 c=J[i*4+j],ax=normalize(J[i*4+j+1]-J[i*4+j-1]);float u=dot(p-c,ax);
   float ww=noise(p*2.6+float(i*7+j));float am=(j==1?.040:.026)*(1.+uAge*.7)*mix(1.,.55,uFem)*(1.-.55*uFlex[i]);
   d+=up*am*sin(u*13.+ww*3.2+length(p.xy-c.xy)*1.2)*exp(-u*u*5.5)*step(length(p-c),1.6);}
  // uñas
  for(int i=0;i<(uPuno>0.?1:5);i++){vec2 uv;float m=nailMask(p,i,uv);d-=.035*m;vec3 t,dd,n,s;nailFrame(i,t,dd,n,s);
   if(uLongNail>0.){vec3 q=p-(t+dd*(R[i*4+3]*.75+uLongNail*.35)+n*R[i*4+3]*.42);q=vec3(dot(q,s),dot(q,dd),dot(q,n)+.55*dot(q,s)*dot(q,s)+.10*dot(q,dd));
    d=min(d,ell(q,vec3(R[i*4+3]*.70,R[i*4+3]*.55+uLongNail*.55,.09)));}}
 }
 if(uVein>0.&&uPart<2){float v=vein(p.xy);d-=up*uVein*.075*exp(-v*v*13.);}
 {float t=noise(vec3(p.x*.5,p.y*.16,2.));d-=.10*(t-.5)*up*(uPart>=1?1.:smoothstep(1.,-3.,p.y));}
 return d;}
float flatTube(vec3 p,vec2 r,float y1){return max((length(vec2(p.x/r.x,p.z/r.y))-1.)*min(r.x,r.y),p.y-y1);}
float roundTube(vec3 p,vec2 r,float y0,float y1){float yc=clamp(p.y,y0,y1);vec3 rr=vec3(r.x,min(r.x,r.y),r.y);return (length(vec3(p.x,p.y-yc,p.z)/rr)-1.)*min(r.x,r.y);}
vec2 sleeveR(float y){return (uPart==2?upper(y):fore(y));}
float clothD(vec3 p){
 if(uSleeve==0||uPart==0)return 1e4;
 float y=p.y;vec2 r=sleeveR(y);float t=uSleeveY-y;float an=atan(p.x/r.x,p.z/r.y);
 float loose=(uSleeve==2?1.05:uSleeve==3?.55:.85);
 float w=.9*noise(vec3(p.x*.24,y*.17,1.));
 float fold=(sin(y*1.05+an*1.7+w*7.)*.5+.5);fold=pow(fold,1.6);float fold2=sin(y*2.3-an*2.6+w*9.+2.)*.5+.5;
 float amt=(uSleeve==3?.16:uSleeve==2?.42:.36)*smoothstep(uSleeve==1?3.8:2.4,8.,t);
 r+=(uSleeve==2?mix(.42,loose,smoothstep(3.,7.,t)):uSleeve==3?mix(.36,loose,smoothstep(2.5,5.5,t)):loose)+amt*fold+amt*.35*fold2+.9*smoothstep(.5,9.,t)*(uSleeve==2?.9:.45);
 float d;
 if(uSleeve==1){ // puño de camisa (o vuelta remangada)
  d=flatTube(p,r,uSleeveY-1.5);float cr=.30+.05*sin(an*3.+1.);vec2 c=sleeveR(uSleeveY-2.)+loose+cr;
  float k=(length(vec2(p.x/c.x,p.z/c.y))-1.)*min(c.x,c.y);float cy=abs(y-(uSleeveY-2.7))-2.55;float cuff=length(max(vec2(k,cy),0.)+.0)+min(max(k,cy),0.)-.16;d=min(d,cuff);
 }else if(uSleeve==2){ // sudadera con elástico
  d=uPart==1?max(roundTube(p,r,-24.6,90.),p.y-(uSleeveY-3.2)):roundTube(p,r,-90.,-.4);vec2 c=sleeveR(uSleeveY-1.5)+.42+.045*sin(an*46.)+.10*sin((t)*1.6);
  float k=(length(vec2(p.x/c.x,p.z/c.y))-1.)*min(c.x,c.y);float cy=abs(y-(uSleeveY-1.9))-1.75;d=min(d,length(max(vec2(k,cy),0.))+min(max(k,cy),0.)-.18);
 }else{ // punto fino
  r+=.035*sin(an*34.)*sin(y*9.);d=uPart==1?max(roundTube(p,r,-24.6,90.),p.y-(uSleeveY-2.4)):roundTube(p,r,-90.,-.4);vec2 c=sleeveR(uSleeveY-1.)+.42+.05*sin(an*40.);
  float k=(length(vec2(p.x/c.x,p.z/c.y))-1.)*min(c.x,c.y);float cy=abs(y-(uSleeveY-1.5))-1.4;d=min(d,length(max(vec2(k,cy),0.))+min(max(k,cy),0.)-.14);
 }
 return d*.72;}
float band(vec3 p,float yc,float hw,float th,vec2 add){vec2 r=fore(yc)+add;float k=(length(vec2(p.x/r.x,p.z/r.y))-1.)*min(r.x,r.y);vec2 q=vec2(abs(k)-th,abs(p.y-yc)-hw);return length(max(q,0.))+min(max(q.x,q.y),0.)-.05;}
// joyas y reloj: x distancia, y material
vec2 extra(vec3 p){vec2 r=vec2(1e4,0.);
 if(uPart==0&&uRing>0){int b=3*4;vec3 c=mix(J[b],J[b+1],.50),ax=normalize(J[b+1]-J[b]);vec3 q=p-c;float u=dot(q,ax);float rad=length(q-ax*u);float rr=mix(R[b],R[b+1],.5)+.03;
  float d=length(vec2(rad-rr,u*.75))-.13;if(d<r.x)r=vec2(d*.8,2.);
  if(uRing==2){d=length((p-c-vec3(0,0,rr+.12))*vec3(1.,.85,1.))-.30;if(d<r.x)r=vec2(d*.8,6.);}}
 if(uPart==1&&uWatch>0){float yc=-3.6;float d=band(p,yc,.78,.10,vec2(.16));if(d<r.x)r=vec2(d*.8,3.);
  vec3 q=p-vec3(.0,yc,fore(yc).y+.34);float rad=length(q.xy);d=max(rad-1.72,abs(q.z)-.30);d=length(max(vec2(rad-1.62,abs(q.z)-.22),0.))+min(max(rad-1.62,abs(q.z)-.22),0.)-.10;if(d<r.x)r=vec2(d*.8,2.);
  d=max(rad-1.38,abs(q.z-.24)-.12);if(d<r.x)r=vec2(d*.8,5.);
  d=length(p-vec3(1.85,yc,fore(yc).y+.30))-.2;if(d<r.x)r=vec2(d*.8,2.);}
 if(uPart==1&&uBracelet>0){for(int i=0;i<2;i++){float yc=-2.6-float(i)*1.15;vec3 q=p;q.y-=(.35-.5*float(i))*p.x*.35;vec2 rr=fore(yc)+.24;float k=(length(vec2(q.x/rr.x,q.z/rr.y))-1.)*min(rr.x,rr.y);
   float an=atan(q.x,q.z);float d=length(vec2(k,q.y-yc))-(uBracelet==2?.20+.10*abs(sin(an*13.)):.15+(i==1?.05*sin(an*40.):0.));if(d<r.x)r=vec2(d*.6,uBracelet==2?7.:2.);}}
 return r;}
vec2 map(vec3 p){vec2 r=vec2(skinD(p),0.);float c=clothD(p);if(c<r.x)r=vec2(c,1.);vec2 e=extra(p);if(e.x<r.x)r=e;return r;}
vec3 nor(vec3 p){vec3 n=vec3(0);for(int i=uZero;i<4;i++){vec3 e=.5773*(2.*vec3(((i+3)>>1)&1,(i>>1)&1,i&1)-1.);n+=e*map(p+e*.012).x;}return normalize(n);}
float shadow(vec3 p,vec3 l){float r=1.,t=.12;for(int i=uZero;i<30;i++){float d=map(p+l*t).x;r=min(r,9.*d/t);t+=clamp(d,.06,.5);if(r<.02||t>9.)break;}return smoothstep(0.,1.,clamp(r,0.,1.));}
float ao(vec3 p,vec3 n){float s=0.,w=1.;for(int i=uZero+1;i<6;i++){float h=.16*float(i);s+=w*(h-map(p+n*h).x);w*=.72;}return clamp(1.-.95*s,0.,1.);}
float spec(vec3 n,vec3 l,vec3 v,float g){vec3 h=normalize(l+v);float a=g*g,nh=max(dot(n,h),0.);float d=nh*nh*(a*a-1.)+1.;return a*a/(PI*d*d)*max(dot(n,l),0.)*.25/max(.1,max(dot(n,v),.1));}
void main(){
 vec2 q=mix(uBox.xy,uBox.zw,gl_FragCoord.xy/uRes);vec3 p=vec3(q,9.);float t=0.;vec2 m;bool hit=false;
 for(int i=uZero;i<140;i++){m=map(p);if(m.x<.004){hit=true;break;}p.z-=m.x*.85;if(p.z<-7.)break;}
 if(!hit){o=vec4(0);return;}
 vec3 n=nor(p),v=vec3(0,0,1),l=uL;float mt=m.y;
 float sh=shadow(p+n*.03,l),a=ao(p,n);vec3 alb=vec3(0),sp=vec3(.03);float g=.45;vec3 wrap=vec3(.05);
 if(mt<.5){ // piel
  alb=uSkin;float f=fbm(p*1.6),f2=fbm(p*6.);alb*=.90+.20*f;alb*=.96+.08*f2;wrap=vec3(.42,.20,.13);
  vec3 red=uSkin*vec3(1.10,.70,.64);float rd=0.;
  if(uPart==0){for(int i=0;i<5;i++){vec3 c=J[i*4+1];rd+=.55*exp(-dot2(p-c)*1.5)+.40*exp(-dot2(p-J[i*4+2])*2.)+.65*exp(-dot2(p-J[i*4+3])*1.5);if(i>0)rd+=.45*exp(-dot2(p-J[i*4])*.8);}}
  alb=mix(alb,red,clamp(rd,0.,1.)*.62);
  if(uVein>0.&&uPart<2){float vd=vein(p.xy);alb=mix(alb,alb*vec3(.80,.92,.98),uVein*.38*exp(-vd*vd*9.)*smoothstep(-.2,.6,p.z));}
  if(uAge>0.){float s=smoothstep(.70,.86,noise(p*2.3+3.))*smoothstep(.35,.7,noise(p*.7+9.));alb=mix(alb,uSkin*vec3(.62,.48,.38),s*.42*uAge);}
  float fine=noise(p*vec3(16.,16.,16.));n=normalize(n+.05*(vec3(noise(p*15.+1.),noise(p*15.+5.),0.)-.5)*(1.-.5*uFem));g=.50;sp=vec3(.028);
  if(uPart==0)for(int i=0;i<(uPuno>0.?1:5);i++){vec2 uv;float k=nailMask(p,i,uv);bool lng=uLongNail>0.&&dot(p-J[i*4+3],normalize(J[i*4+3]-J[i*4+2]))>R[i*4+3]*.72&&length(p-J[i*4+3])<2.2;
    if(lng){k=1.;vec3 t0,d0,n0,s0;nailFrame(i,t0,d0,n0,s0);n=normalize(mix(n,normalize(n0+vec3(0,0,.5)),.75));sh=mix(sh,1.,.6);a=mix(a,1.,.6);}
    if(k>0.){vec3 nat=mix(uSkin*vec3(1.12,.92,.90)+.05,vec3(.93,.86,.80),smoothstep(.72,.86,uv.y)*.75);nat=mix(nat,vec3(.95,.87,.84),(1.-smoothstep(.28,.36,length(uv-vec2(0,-1.02))))*.45);
     alb=mix(alb,mix(nat,uNail,uPolish),k);g=mix(g,mix(.28,.16,uPolish),k);sp=mix(sp,vec3(.05),k);}
    vec2 e=uv;float rim=smoothstep(.95,1.03,pow(pow(abs(e.x),3.2)+pow(abs(e.y),2.6),1./2.8))*(1.-smoothstep(1.03,1.22,pow(pow(abs(e.x),3.2)+pow(abs(e.y),2.6),1./2.8)));
    vec3 tt,dd,nn,ss;nailFrame(i,tt,dd,nn,ss);if(dot(p-tt,nn)>R[i*4+3]*.1&&!lng)alb*=1.-.28*rim;}
 }else if(mt<1.5){ // tela
  float an=atan(p.x,p.z);alb=uCloth*(.93+.14*fbm(p*2.));
  if(uSleeve==1){float wv=sin(p.x*38.)*sin(p.y*38.);alb*=1.+.030*wv;float ty=uSleeveY-p.y;float st=min(abs(ty-.62),abs(ty-4.75));alb=mix(alb,uCloth2,(1.-smoothstep(.03,.07,st))*step(.35,fract(p.x*2.2))*.7);
   alb=mix(alb,uCloth*.86,.35*step(.5,fract((p.x+uFem)*1.4))*uFem);}
  if(uSleeve==2){alb*=.95+.10*noise(p*24.);if(uSleeveY-p.y<3.8)alb*=.86+.16*sin(an*46.);else alb=mix(alb,uCloth2,uStripe*smoothstep(.02,-.02,abs(fract(p.y/3.4)-.5)-.17));}
  if(uSleeve==3){alb*=.90+.16*sin(p.x*17.)*sin(p.y*12.+3.1415*step(0.,sin(p.x*17.)));}
  g=.75;sp=vec3(.02);wrap=vec3(.16);
 }else if(mt<2.5){alb=vec3(.10,.065,.02);sp=vec3(1.0,.74,.33);g=.24;}
 else if(mt<3.5){alb=vec3(.16,.075,.035)*(.8+.4*noise(p*9.));g=.5;float yy=p.y+3.6;alb=mix(alb,vec3(.55,.38,.22),(1.-smoothstep(.02,.06,abs(abs(yy)-.62)))*step(.4,fract(p.x*2.6))*.8);}
 else if(mt<5.5){vec2 c=p.xy-vec2(0.,-3.6);float rr=length(c),an=atan(c.x,c.y);alb=vec3(.90,.87,.78);float k=fract(an/(2.*PI)*12.+.5)-.5;alb=mix(alb,vec3(.06),step(.98,rr)*step(rr,1.22)*step(abs(k),.06));
   alb=mix(alb,vec3(.05),1.-smoothstep(.05,.09,seg(c,vec2(0),vec2(.42,.45))));alb=mix(alb,vec3(.05),1.-smoothstep(.035,.07,seg(c,vec2(0),vec2(-.72,.62))));alb=mix(alb,vec3(.5,.1,.06),1.-smoothstep(.06,.1,rr));g=.12;sp=vec3(.05);n=normalize(mix(n,vec3(0,0,1),.8));}
 else if(mt<6.5){alb=vec3(.05,.16,.34);sp=vec3(.45);g=.12;}
 else{float an=atan(p.x,p.z);alb=mix(vec3(.12,.06,.03),vec3(.03),step(.5,fract(an*2.05)));g=.35;sp=vec3(.05);}
 float nl=dot(n,l);vec3 dif=clamp((vec3(nl)+wrap)/(1.+wrap),0.,1.);vec3 s3=mix(vec3(sh),vec3(1.),vec3(.14,.05,.03)*step(mt,.5));
 vec3 key=vec3(1.0,.955,.89)*1.12,sky=vec3(.80,.84,.88)*.30,fel=vec3(.20,.36,.24)*.22;
 vec3 c=alb*(key*dif*s3+(sky*(.5+.5*n.z)+fel*(.5-.5*n.z))*mix(vec3(a),vec3(1.),alb*.35));
 c+=sp*key*spec(n,l,v,g)*sh*2.2;c+=sp*2.0*pow(1.-max(n.z,0.),3.)*a;
 if(mt>1.5&&mt<2.5){vec3 r=reflect(-v,n);float e=smoothstep(-.2,.9,r.y+.5*r.x)*.8+.25+.5*pow(max(dot(r,l),0.),12.);c=sp*e*(.45+.55*sh)*a;}
 c*=mix(.72,1.,smoothstep(0.,.55,n.z));                     // borde algo más oscuro, para que se recorte sobre la mesa
 {float L=max(c.r,max(c.g,c.b));c*=L>.62?(.62+.38*(1.-exp(-(L-.62)/.38)))/L:1.;}c=pow(clamp(c,0.,1.),vec3(1./2.2));
 o=vec4(c,1.);}
