#version 300 es
precision highp float;
//DEF
uniform vec2 uRes; uniform vec3 uSkin,uHair,uCloth,uCloth2,uLip; uniform float uFem,uAge,uYaw,uTilt,uJaw;
out vec4 o;
#define PI 3.14159265
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float ell(vec3 p,vec3 r){float k=length(p/r),j=length(p/(r*r));return k*(k-1.)/j;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
float tor(vec3 p,vec2 t){return length(vec2(length(p.xy)-t.x,p.z))-t.y;}
vec3 ax(vec3 p){return vec3(abs(p.x),p.yz);}
float headD(vec3 p){vec3 q=ax(p);
 float d=ell(p-vec3(0,.12,0),vec3(.82,.90,.80));
 d=smin(d,ell(p-vec3(0,-.44,.13),vec3(.55*uJaw,.45,.55)),.34);
 d=smin(d,ell(q-vec3(.37,-.30,.52),vec3(.24,.20,.22)),.16);
 d=smin(d,ell(q-vec3(.84,-.06,-.04),vec3(.13,.21,.10)),.05);
 d=smax(d,-ell(q-vec3(.90,-.05,.03),vec3(.06,.12,.05)),.05);
 float nw=mix(1.,.80,uFem);
 d=smin(d,ell(p-vec3(0,-.13,.83),vec3(.135*nw,.115*nw,.15)),.08);
 d=smin(d,cap(p,vec3(0,.12,.76),vec3(0,-.08,.84),.05*nw),.10);
 d=smax(d,-ell(q-vec3(.30,.05,.93),vec3(.15,.15,.12)),.14);
 return d;}
float neckD(vec3 p){return cap(p,vec3(0,-.5,-.12),vec3(0,-1.25,-.16),mix(.36,.29,uFem));}
float bodyD(vec3 p){vec3 q=ax(p);float w=mix(1.,.86,uFem);
 float d=ell(p-vec3(0,-1.86,-.10),vec3(1.12*w,.80,.62));
 return smin(d,ell(q-vec3(.86*w,-1.72,-.10),vec3(.42,.46,.42)),.25);}
float faceCut(vec3 p,vec3 c,vec3 r){return -ell(p-c,r);}
float hairD(vec3 p){vec3 q=ax(p);float d=1e3;
#if HAIR==1
 d=ell(p-vec3(0,.08,-.10),vec3(.93,.92,.88));                       // solo a los lados y detrás
 d=smax(d,p.y-.34-.10*noise(p*5.),.10);d=smax(d,p.z-.16+.35*(p.y+.1)*step(p.y,-.1),.08);d=max(d,-(p.y+.42));
 d+=.030*noise(p*vec3(9,5,9));
#elif HAIR==2
 float sw=.03*sin(p.y*7.+p.x*3.);
 d=ell(p-vec3(0,.20,-.08),vec3(.95,.95,.92));
 d=smax(d,faceCut(p,vec3(.10,-.26,.86),vec3(.66,.80,.66)),.10);
 float l=ell(p-vec3(0,-.62,-.34),vec3(.88,1.10,.46));
 l=smin(l,cap(q+vec3(sw,0,0),vec3(.80,.18,.18),vec3(.74,-1.18,.30),.20),.20);
 d=smin(d,l,.14);d=smax(d,-(p.y+1.42),.2);
 d+=.022*sin(atan(p.x,p.z+.2)*34.+p.y*3.)*smoothstep(1.2,.6,p.y);
#elif HAIR==3
 d=ell(p-vec3(.03,.27,-.08),vec3(.90,.88,.89));
 d=smax(d,faceCut(p,vec3(0,-.22,.80),vec3(.80,.74,.74)),.06);d=smax(d,-(p.y+.05+.35*smoothstep(-.1,-.7,p.z)*1.),.10);
 d=smin(d,ell(p-vec3(-.10,.98,.30),vec3(.52,.20,.40)),.20);
 d+=.020*sin(p.x*26.+p.z*8.+4.*noise(p*3.));
#elif HAIR==4
 d=ell(p-vec3(0,.22,-.22),vec3(1.10,1.06,.86));
 d=smin(d,ell(q-vec3(.78,-.42,-.12),vec3(.46,.62,.46)),.30);
 vec3 b=p*5.2;float c=sin(b.x+1.5*noise(p*2.5))*sin(b.y+.7)*sin(b.z+.3);
 d-=.085*c+.05*noise(p*9.);
 d=smax(d,faceCut(p,vec3(0,-.20,.92),vec3(.68,.74,.74)),.09);d=smax(d,-(p.y+1.05),.2);
#elif HAIR==5
 d=ell(p-vec3(0,.27,-.07),vec3(.89,.89,.89));
 d=smax(d,faceCut(p,vec3(0,-.25,.84),vec3(.82,.78,.76)),.035);d=max(d,-(p.y+.02+.3*smoothstep(.1,-.6,p.z)));
 d-=.016*noise(p*26.);
#elif HAIR==6
 d=ell(p-vec3(0,.20,-.08),vec3(.91,.92,.90));
 d=smax(d,faceCut(p,vec3(0,-.26,.84),vec3(.72,.82,.66)),.10);d=smax(d,-(p.y+.36),.14);
 d+=.016*sin(atan(p.x,p.y-1.1)*30.);
 float bn=length((p-vec3(0,1.16,-.22))/vec3(1.,.86,1.))-.36;bn+=.02*sin(atan(p.x,p.z+.22)*10.+p.y*16.);d=min(d,bn*.9);
#elif HAIR==7
 d=ell(p-vec3(0,.18,-.08),vec3(.97,.96,.94));
 float fr=smax(faceCut(p,vec3(0,-.52,.84),vec3(.70,.92,.70)),-.0+p.y*0.-1.,.01);
 d=smax(d,fr,.05);
 d=smin(d,cap(q,vec3(.80,.10,.12),vec3(.80,-.62,.20),.21),.14);d=smin(d,ell(p-vec3(0,-.2,-.35),vec3(.90,.72,.50)),.1);d=smax(d,-(p.y+.72),.05);
 d+=.010*sin(atan(p.x,p.z)*46.);
#elif HAIR==8
 d=ell(p-vec3(0,.08,-.10),vec3(.91,.90,.88));d=smax(d,p.y-.40,.05);d=smax(d,p.z-.18,.08);d=max(d,-(p.y+.40));d+=.015*noise(p*vec3(14,7,14));
#endif
#if BEARD==1
 float m=min(ell(vec3(q.x,p.yz)-vec3(.13,-.315,.79),vec3(.17,.070,.10)),ell(vec3(q.x,p.yz)-vec3(.28,-.345,.73),vec3(.10,.050,.08)));
 d=min(d,m+.006*sin(q.x*52.+p.y*46.)+.006*noise(p*20.));
#elif BEARD==2
 float m=ell(p-vec3(0,-.42,.14),vec3(.63*uJaw,.55,.62));
 m=smax(m,p.y+.16-.42*smoothstep(.35,.75,q.x),.07);m=smax(m,-ell(p-vec3(0,-.44,.82),vec3(.21,.085,.25)),.04);m=smax(m,-ell(p-vec3(0,-.12,.9),vec3(.24,.13,.3)),.04);m=max(m,-(p.z+.05));
 d=min(d,m-.012*noise(p*22.));
#endif
 return d;}
float browD(vec3 p){vec3 q=ax(p);float t=mix(.045,.028,uFem)+.012*THICK;float up=mix(0.,.03,uFem);
 float x=clamp((q.x-.16)/.30,0.,1.);float y=.318+up+.040*sin(.75+x*2.0)-.012*x;vec3 c=vec3(.16+.30*x,y,.785-.13*x*x);return (length((q-c)*vec3(1.,1.,.8))-t*(1.-.35*x))*.8;}
float eyeD(vec3 p){vec3 q=ax(p);return ell(q-vec3(.295,.045,.735),vec3(.088,.125,.070));}
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec2 map(vec3 p){vec3 q=ax(p);
 float sk=smin(headD(p),neckD(p),.10);vec2 r=vec2(sk,0.);
 float b=bodyD(p);
#if COLLAR==1
 float co=tor((p-vec3(0,-1.10,-.10)).xzy*vec3(1,1,1),vec2(.46,.10));co=smax(co,-(q.x-.05-(-p.y-1.0)*.9),.03);
 b=min(smax(b,-cap(p,vec3(0,-.9,.35),vec3(0,-1.32,.62),.13),.03),co);
#elif COLLAR==2
 b=smin(b,tor((p-vec3(0,-1.08,-.12)).xzy,vec2(.40,.11)),.05);
#elif COLLAR==3
 b=smax(b,-ell(p-vec3(0,-.98,.26),vec3(.46,.38,.52)),.05);
#elif COLLAR==4
 b=smin(b,tor((p-vec3(0,-1.02,-.22)).xzy*vec3(1.,.9,1.),vec2(.56,.17)),.10);
#endif
 r=U(r,vec2(b,2.));
 float h=hairD(p);
#if HAT==2
 h=smax(h,p.y-.34,.04);
#endif
 r=U(r,vec2(h*.8,1.));
 r=U(r,vec2(browD(p),9.));r=U(r,vec2(eyeD(p),3.));
#if GLASS==1
 vec3 g=q-vec3(.30,.03,.86);g.z+=.25*(q.x-.3)*(q.x-.3)*3.;float gl=tor(g*vec3(1.,1.06,1.),vec2(.215,.024));
 gl=min(gl,cap(q,vec3(0,.07,.90),vec3(.10,.06,.89),.022));gl=min(gl,cap(q,vec3(.51,.06,.80),vec3(.88,.06,.02),.022));r=U(r,vec2(gl,6.));
#endif
#if EARR==1
 r=U(r,vec2(tor((q-vec3(.90,-.40,.02)),vec2(.095,.022)),7.));
#elif EARR==2
 r=U(r,vec2(length(q-vec3(.89,-.28,.04))-.055,8.));
#endif
#if PEARL==1
 {float a=atan(p.x,p.z+.12);float k=PI/17.;a=mod(a+k,2.*k)-k;float R=.47;vec3 c=vec3(p.x,p.y+1.10+.16*cos(atan(p.x,p.z+.12)),p.z+.12);float rr=length(c.xz);r=U(r,vec2(length(vec3(rr-R,c.y,a*R))-.062,8.));}
#endif
#if HAT==1
 {vec3 k=p-vec3(0,.56,-.06);k.yz=mat2(cos(.10),-sin(.10),sin(.10),cos(.10))*k.yz;float rr=length(k.xz*vec2(1.,.94));
  float br=max(abs(k.y-.10*smoothstep(.8,1.35,rr)*1.2+.02)-.035,rr-1.30)-.02;
  float cr=max(length(k.xz*vec2(1.,.92))-(.86-.12*k.y),abs(k.y-.30)-.34);cr=smax(cr,-ell(k-vec3(0,.74,0),vec3(.42,.16,.62)),.10)-.03;
  float t=smin(br,cr,.05);t+=.006*sin(rr*70.)*step(k.y,.06)+.005*sin(k.y*70.)*step(.06,k.y);
  r=U(r,vec2(t*.8,(k.y>.05&&k.y<.22&&rr>.80&&rr<.95)?11.:10.));}
#elif HAT==2
 {vec3 k=p-vec3(0,.34,-.05);float dm=ell(k,vec3(.95,.88,.95));dm=max(dm,-(k.y+.02));dm=abs(dm+.03)-.04;
  vec3 v=k-vec3(0,.02,.98);v.y+=.35*v.x*v.x+.10*v.z;float vi=max(ell(v,vec3(.66,.055,.62)),-(v.z+.25));r=U(r,vec2(min(smin(dm,vi,.05),length(k-vec3(0,.90,0))-.07),10.));}
#endif
 return r;}
vec3 nor(vec3 p){vec2 e=vec2(.0015,-.0015);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
float shadow(vec3 p,vec3 l){float r=1.,t=.03;for(int i=0;i<36;i++){float d=map(p+l*t).x;r=min(r,9.*d/t);t+=clamp(d,.02,.14);if(r<.01||t>3.)break;}return smoothstep(0.,1.,clamp(r,0.,1.));}
float ao(vec3 p,vec3 n){float a=0.,s=1.;for(int i=1;i<6;i++){float d=.07*float(i);a+=(d-map(p+n*d).x)*s;s*=.72;}return clamp(1.-1.5*a,0.,1.);}
mat3 rot(float y,float x){float a=cos(y),b=sin(y),c=cos(x),d=sin(x);return mat3(a,0,-b,0,1,0,b,0,a)*mat3(1,0,0,0,c,d,0,-d,c);}
void main(){
 vec2 uv=(gl_FragCoord.xy/uRes*2.-1.)*VIEW+vec2(0,CY);mat3 M=rot(uYaw,uTilt);
 vec3 ro=vec3(uv*.12,9.),rd=normalize(vec3(uv,0.)-ro);vec3 R=transpose(M)*ro,D=transpose(M)*rd;
 float t=6.5;vec2 h=vec2(1.);bool hit=false;for(int i=0;i<150;i++){h=map(R+D*t);if(h.x<.0012){hit=true;break;}t+=h.x*.85;if(t>12.)break;}
 if(!hit){o=vec4(0);return;}
 vec3 p=R+D*t,n=nor(p),v=-D,l=normalize(transpose(M)*vec3(-.55,.62,.78));float mt=h.y;vec3 q=ax(p);
 vec3 alb=uSkin,sp=vec3(.035),wrap=vec3(.30,.16,.10);float g=22.;
 if(mt<.5){
  alb*=.97+.06*noise(p*6.);
  float bl=exp(-dot((q-vec3(.44,-.24,.62))*vec3(1.,1.2,.8),(q-vec3(.44,-.24,.62))*vec3(1.,1.2,.8))*16.);alb=mix(alb,alb*vec3(1.10,.70,.66),bl*(.45+.25*uFem));
  alb=mix(alb,alb*vec3(1.05,.80,.76),.45*exp(-dot(p-vec3(0,-.13,.95),p-vec3(0,-.13,.95))*40.));
  if(p.z>.2){float x=p.x,ax_=abs(x);
   float lo=-.545+1.55*x*x,up=-.435+.55*x*x;
#if MOUTH==1
   float in_=smoothstep(.0,.014,p.y-lo)*smoothstep(.0,.014,up-p.y)*step(ax_,.30);
   vec3 mc=mix(vec3(.93,.92,.88),vec3(.30,.05,.05),smoothstep(-.475,-.505,p.y));alb=mix(alb,mc,in_);
   float ed=min(abs(p.y-lo),abs(p.y-up));alb=mix(alb,uLip,(1.-smoothstep(.014,.034,ed))*step(ax_,.315)*step(lo-.02,p.y)*step(p.y,up+.02));
#elif MOUTH==2
   float y0=-.455+1.05*x*x;float hu=.045*(1.-pow(ax_/.20,2.))+.016*exp(-pow((ax_-.055)/.04,2.)),hd=.062*(1.-pow(ax_/.19,2.));
   float lip=smoothstep(-.008,.008,min(y0+hu-p.y,p.y-(y0-hd)))*step(ax_,.21);alb=mix(alb,uLip,lip*.92);
   alb=mix(alb,uLip*.35,(1.-smoothstep(.008,.022,abs(p.y-y0)))*step(ax_,.235));if(lip>.5){sp=vec3(.09);g=50.;}
#else
   float y0=-.47+1.35*x*x;alb=mix(alb,uLip*.5,(1.-smoothstep(.014,.032,abs(p.y-y0)))*(1.-smoothstep(.20,.235,ax_)));
#endif
#if FRECK==1
   {vec2 c=vec2(ax_,p.y)*26.;vec2 id=floor(c);float r=h3(vec3(id,sign(x)));vec2 f=fract(c)-.5;alb*=1.-.28*step(.62,r)*(1.-smoothstep(.16,.34,length(f)))*exp(-pow((ax_-.33)/.17,2.)-pow((p.y+.17)/.09,2.));}
#endif
   if(uAge>.5){float w=exp(-pow((p.y-.58-.03*cos(x*5.))/.013,2.))+exp(-pow((p.y-.68-.03*cos(x*5.))/.013,2.));alb*=1.-.13*w*smoothstep(.45,.2,ax_);
    float a=length((vec2(ax_,p.y)-vec2(.17,-.30))*vec2(1.,.8));alb*=1.-.15*exp(-pow((a-.20)/.016,2.))*step(.17,ax_)*step(p.y,-.2)*step(-.42,p.y);}
  }
 }else if(mt<1.5||(mt>8.5&&mt<9.5)){vec3 hc=mt>8.5?mix(uHair,uHair*.7,.5):uHair;float s=noise(vec3(p.x*16.,p.y*3.5,p.z*16.));
  alb=hc*(.72+.55*s);sp=hc*.30+.03;g=26.;wrap=vec3(.12);
#if HAIR==5
  if(mt<1.5){alb=hc*(.8+.4*noise(p*40.));sp=vec3(.012);}
#endif
 }else if(mt<2.5){alb=uCloth*(.94+.12*noise(p*9.));
#if KNIT==1
  alb*=.86+.20*sin(p.x*34.)*sin(p.y*24.+PI*step(0.,sin(p.x*34.)));
#elif KNIT==2
  {float yy=p.y;alb=mix(alb,uCloth2,(1.-smoothstep(.010,.024,abs(q.x-.05)))*step(yy,-1.18)*step(.0,p.z)*.6);float bt=length(vec2(p.x,mod(p.y+1.42,.26)-.13));alb=mix(alb,uCloth2,(1.-smoothstep(.028,.042,bt))*step(yy,-1.2)*step(0.,p.z));}
#elif KNIT==3
  alb=mix(alb,uCloth2,smoothstep(.02,-.02,abs(fract(p.y*3.2)-.5)-.17));
#endif
  sp=vec3(.012);wrap=vec3(.16);
 }else if(mt<3.5){alb=vec3(.035,.022,.018);sp=vec3(.25);g=90.;vec3 e=q-vec3(.295,.045,.735);vec2 hl=vec2(p.x-sign(p.x)*.295+.028,p.y-.092);if(length(hl)<.034)alb=vec3(1.6);if(length(vec2(p.x-sign(p.x)*.295-.03,p.y+.012))<.015)alb=vec3(.7);
 }else if(mt<6.5){alb=uCloth2*.0+vec3(.10,.055,.03);sp=vec3(.35);g=60.;}
 else if(mt<7.5){alb=vec3(.72,.46,.12);sp=vec3(1.,.8,.4);g=40.;}
 else if(mt<8.5){alb=vec3(.88,.85,.80);sp=vec3(.35);g=60.;}
 else if(mt<10.5){alb=uCloth2;
#if HAT==1
  vec3 k=p-vec3(0,.56,-.06);alb=vec3(.86,.70,.42)*(.86+.18*sin(atan(k.x,k.z)*90.)*sin(length(k.xz)*60.+k.y*50.));
#endif
  sp=vec3(.02);}
 else{alb=vec3(.16,.07,.05);sp=vec3(.03);}
 float sh=shadow(p+n*.012,l),a=ao(p,n),nl=dot(n,l);
 vec3 dif=clamp((vec3(nl)+wrap)/(1.+wrap),0.,1.),s3=mix(vec3(sh),vec3(1.),mt<.5?vec3(.26,.12,.09):vec3(.06));
 vec3 vn=M*n;vec3 key=vec3(1.05,.97,.88)*1.10,sky=vec3(.78,.86,1.)*.42,bou=vec3(1.,.86,.70)*.20;
 vec3 c=alb*(key*dif*s3+(sky*(.5+.5*vn.y)+bou*(.5-.5*vn.y))*mix(vec3(a),vec3(1.),alb*.3));
 vec3 hh=normalize(l+v);c+=sp*key*pow(max(dot(n,hh),0.),g)*sh*(g*.05+.4);
 float fr=pow(1.-max(dot(n,v),0.),3.);c+=(sp*1.2+.05*alb)*fr*a*vec3(.9,.97,1.1)*1.6;
 c=c/(1.+.12*c);c=pow(clamp(c,0.,1.),vec3(1./2.2));o=vec4(c,1.);}
