// Peisajul viu din meniu. Întâi se calculează o singură dată munții, copacii și cetatea (bucată cu bucată, ca să nu sacadeze),
// apoi la fiecare cadru se mișcă ieftin ce e viu: norii, apa cu oglindirea, ceața, razele, păsările, zăpada sau scânteile.
const VISTA = (() => {
  const cv2 = document.createElement('canvas'); cv2.id = 'live'; let gl = null, tried = false, dead = false, pb, pl, ub, ul, cur = null, job = null, w = 0, h = 0, q = 1, slow = 0, lastT = 0, seen = false; const pics = {};
  // munți (înălțime, linia zăpezii), copaci (desime, fel: 0 brad, 1 rotund, 2 cristal), cetate, vulcan, dune, nori, stele, iarbă vie
  const B = [
    { a: 820, sn: 560, d: .8, k: 0, tr: '#24482a', c: .5 }, { a: 760, sn: 640, d: .42, k: 0, tr: '#33283a', cas: 1, c: .62, st: 1 }, { a: 1000, sn: 60, d: .55, k: 0, tr: '#3b5a5c', c: .42 }, { a: 520, sn: 9e3, d: .12, k: 0, tr: '#2a1614', vol: 1, c: .7, st: .5 },
    { a: 420, sn: 9e3, d: .72, k: 1, tr: '#2f4a30', c: .55, st: .5 }, { a: 780, sn: 9e3, d: .3, k: 2, tr: '#3fd0d8', c: .4, st: 1 }, { a: 420, sn: 9e3, d: .0, k: 1, tr: '#6a7a40', dune: 1, c: .25 }, { a: 620, sn: 190, d: .5, k: 1, tr: '#c2487e', c: .5, cream: 1 },
    { a: 560, sn: 9e3, d: .7, k: 1, tr: '#5a4a90', c: .5, st: 1, gl: 1 }, { a: 600, sn: 9e3, d: .34, k: 0, tr: '#2c2a30', cas: 1, c: .66, st: 1 }, { a: 330, sn: 9e3, d: .72, k: 1, tr: '#2a5a34', c: .42, isl: 1 }, { a: 560, sn: 9e3, d: .1, k: 0, tr: '#3a3230', cas: 2, c: .66 }];
  const AMB = { leaf: 1, snow: 2, ember: 3, firefly: 4, spark: 4, dust: 5, sugar: 2, spore: 4 };
  const lin = s => { const n = parseInt(s.slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.pow(v / 255, 2.2)); }, mx = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const VS = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;
  const COM = `#version 300 es
precision highp float; precision highp int;
uniform vec4 view; // lățime, orizont, scară, deplasare
uniform vec2 org; uniform vec3 s0,s1,s2,sun,sd; uniform float seed;
float hs(ivec2 p){ uint n=uint(p.x)*1597334677u^uint(p.y)*3812015801u; n^=n>>15; n*=2246822519u; n^=n>>13; n*=3266489917u; n^=n>>16; return float(n>>8)/16777215.; }
vec3 nd(vec2 x){ vec2 f=floor(x); ivec2 i=ivec2(f); vec2 w=x-f,u=w*w*w*(w*(w*6.-15.)+10.),du=30.*w*w*(w*(w-2.)+1.); float a=hs(i),b=hs(i+ivec2(1,0)),c=hs(i+ivec2(0,1)),d=hs(i+ivec2(1,1)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx)); }
float ns(vec2 x){ return nd(x).x; }
const mat2 M=mat2(.8,-.6,.6,.8);
float fb(vec2 p,int n){ float a=0.,k=.5; for(int i=0;i<n;i++){ a+=k*ns(p); p=M*p*2.03; k*=.5; } return a; }
vec3 skyc(vec3 r){ float y=max(r.y,0.); vec3 c=mix(s2,s1,smoothstep(0.,.13,y)); c=mix(c,s0,smoothstep(.10,.40,y)); float d=max(dot(r,sd),0.); return c+sun*(.16*pow(d,10.)+.30*pow(d,80.)); }
`;
  const BAKE = COM + `
uniform vec4 P0,P1,P2; uniform vec3 cg,cr,ct,cw,cs; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
// P0: munți, zăpadă, desime copaci, fel copaci; P1: cetate, vulcan, dune, insule; P2: x cetate, frișcă, licurici, lavă
const float CZ=640.;
float ter(vec2 p,int n){
  float ax=sqrt(p.x*p.x+9000.),sh=p.y*.0017+ax*.0010-.70+.75*(ns(p*.0043+seed)-.5)+.16*(ns(p*.021+seed)-.5); if(P1.w>.5) sh=sh*.6-.55+1.35*smoothstep(.52,.8,ns(p*.0016+seed*3.1));
  float R=length(p*vec2(.62,1.)); sh=min(sh,(R-165.)*.007);
  float f=smoothstep(0.,1.9,sh),a=0.,b=1.; vec2 d=vec2(0.),q=p*.00092+seed*7.3; for(int i=0;i<n;i++){ vec3 v=nd(q); d+=v.yz; a+=b*v.x/(1.+dot(d,d)); b*=.5; q=M*q*2.; }
  float far=smoothstep(600.,3000.,p.y+ax*.45),y=clamp(sh,-.4,1.)*20.+f*a*95.;
  if(P1.z>.5){ float u=p.y*.006+p.x*.0022+1.4*ns(p*.0021+seed),t=fract(u); y=clamp(sh,-.4,1.)*20.+f*(46.*(t<.72?t/.72:(1.-t)/.28)*(.5+ns(p*.003))+30.*a); float m=smoothstep(.55,.62,ns(p*.0011+seed*2.))*far; y+=m*(P0.x*.7+40.*floor(a*4.)/4.); y+=far*a*P0.x*.3; }
  else y+=far*P0.x*a*a*.72;
  if(P1.x>.5){ vec2 e=p-vec2(P2.x,CZ); y=mix(y,62.,exp(-dot(e,e)/17000.)); }
  if(P1.y>.5){ vec2 e=p-vec2(P2.x*4.6,3000.); float r=length(e)*(1.+.12*(ns(e*.004)-.5)); y=max(y,860.*exp(-r/560.)*(1.+.25*(a-.6))-smoothstep(150.,40.,r)*170.-14.); }
  if(y>60.){ float k=y/(.40*R+20.); y/=sqrt(1.+k*k); } return y; }
float tree(vec2 p,float y,out float id){ id=0.; float cs=P0.w>1.5?21.:P0.w>.5?12.5:11.,best=0.; if(P0.z<=0.||y<1.6||y>min(P0.y+90.,470.)) return 0.; vec2 q=p/cs-.5; ivec2 c=ivec2(floor(q));
  float m=smoothstep(1.-P0.z,1.2-P0.z,ns(p*.0075+seed)*.75+ns(p*.031)*.25+.12)*(1.-smoothstep(250.,470.,y)); if(m<=0.) return 0.;
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){ ivec2 k=c+ivec2(i,j); float r1=hs(k),r2=hs(k+77),r3=hs(k+177); if(r3>m) continue; vec2 e=p-(vec2(k)+.5+.7*vec2(r1-.5,r2-.5))*cs; float d=length(e),v=0.;
    if(P0.w>1.5){ float R=2.+2.6*r3; e+=vec2(r1-.5,r2-.5)*3.; d=max(abs(e.x)*.87+abs(e.y)*.5,abs(e.y)); v=(12.+30.*r1)*max(0.,1.-d/R); v=min(v,(9.+24.*r1)); }
    else if(P0.w>.5){ float R=5.2+2.6*r1; d+=.9*(ns(p*.9)-.5); v=d<R?(1.+4.*r2)+R*1.05*sqrt(1.-d*d/R/R)+1.3*ns(p*1.1):0.; }
    else { float H=11.+9.*r2,R=4.2+1.9*r1; d+=.55*sin(atan(e.y,e.x)*7.+r1*9.)*d/R; v=H*max(0.,1.-d/R); v-=.55*fract(v*.55)*step(.1,v); }
    if(v>best){ best=v; id=r1+.001; } } return best; }
// cetatea
float cyl(vec3 p,float r,float h){ vec2 d=abs(vec2(length(p.xz),p.y-h*.5))-vec2(r,h*.5); return min(max(d.x,d.y),0.)+length(max(d,0.)); }
float bx(vec3 p,vec3 b){ vec3 d=abs(p)-b; return min(max(d.x,max(d.y,d.z)),0.)+length(max(d,0.)); }
vec2 cas(vec3 p){ p-=vec3(P2.x,56.,CZ); vec2 r=vec2(1e5,0.); vec4 T[8]=vec4[8](vec4(-46.,-14.,8.5,44.),vec4(-21.,8.,10.,74.),vec4(6.,16.,14.,104.),vec4(29.,2.,9.,62.),vec4(52.,-14.,8.5,42.),vec4(-6.,-20.,7.,38.),vec4(17.,-20.,7.,40.),vec4(18.,24.,6.,122.));
  for(int i=0;i<8;i++){ vec4 t=T[i]; vec3 q=p-vec3(t.x,0.,t.y); float d; if(P1.x>1.5){ q.xz*=1.+.0035*q.y; d=cyl(q,t.z*.8,t.w)*.8; d=min(d,cyl(q-vec3(0.,t.w-5.,0.),t.z*.8+1.4,4.)); }
      else { d=cyl(q,t.z,t.w); d=min(d,cyl(q-vec3(0.,t.w-6.,0.),t.z+1.7,6.)); vec3 k=q-vec3(0.,t.w,0.); float H=t.z*2.9,c=max(dot(vec2(length(k.xz),k.y-H),normalize(vec2(H,t.z+2.6))),-k.y); if(c<r.x) r=vec2(c,2.); }
      if(d<r.x) r=vec2(d,1.); }
  float an=mod(p.x,5.)-2.5,w=bx(p-vec3(3.,11.,-16.),vec3(50.,15.,3.5)); w=min(w,max(bx(p-vec3(3.,27.,-19.),vec3(50.,2.,1.)),1.3-abs(an))); w=min(w,bx(p-vec3(4.,20.,4.),vec3(26.,32.,13.))); w=max(w,-bx(p-vec3(5.,4.,-18.),vec3(5.,10.,8.))); if(w<r.x) r=vec2(w,1.); return r; }
float shd(vec3 p,vec3 l){ float r=1.,t=8.; for(int i=0;i<30;i++){ vec3 q=p+l*t; float d=q.y-ter(q.xz,6); r=min(r,.5+9.*d/t); if(r<0.||q.y>1300.) break; t+=clamp(d*.7,9.,160.); } return clamp(r,0.,1.); }
void scene(vec2 fc,out vec4 c0,out vec4 c1){
  vec2 u=(fc-vec2(view.x*.5,view.y))/view.z; vec3 ro=vec3(0.,11.,0.),rd=normalize(vec3(u,1.45)); vec3 L=normalize(vec3(.72*sign(sd.x),.52,.10));
  float t=30.,t0=30.,tm=rd.y<0.?-ro.y/rd.y:7600.,d=0.,id=0.,th=0.; bool hit=false; tm=min(tm,7600.);
  for(int i=0;i<460;i++){ vec3 p=ro+rd*t; float y=ter(p.xz,t<900.?7:6); d=p.y-y; th=0.; id=0.; if(d<44.&&t<3200.){ th=tree(p.xz,y,id); d-=th; } if(d<.0007*t){ hit=true; if(d<0.){ float a=t0,b=t; for(int k=0;k<7;k++){ t=(a+b)*.5; p=ro+rd*t; y=ter(p.xz,t<900.?7:6); th=0.; if(t<3200.) th=tree(p.xz,y,id); if(p.y<y+th) b=t; else a=t; } t=b; p=ro+rd*t; y=ter(p.xz,t<900.?7:6); th=0.; if(t<3200.&&p.y-y<44.) th=tree(p.xz,y,id); if(p.y-y<th*.03) th=0.; } break; } t0=t; t+=min(max(d*(th>0.||d<44.?.33:.42),.0010*t),t<3200.?26.+t*.04:75.); if(t>tm||p.y>1500.) break; }
  float kc=0.; if(P1.x>.5){ float s=max(t<CZ-90.?0.:0.,CZ-110.); for(int i=0;i<90;i++){ vec3 p=ro+rd*s; vec2 k=cas(p); if(k.x<.05){ if(s<t||!hit){ t=s; kc=k.y; hit=true; } break; } s+=k.x*.9; if(s>CZ+130.) break; } }
  c0=vec4(0.); c1=vec4(0.); if(!hit){ if(rd.y<0.&&tm<7600.){ c1.b=1.; c1.r=exp(-tm/1500.); vec3 p=ro+rd*tm; float dp=-ter(p.xz,6); c1.g=exp(-max(dp,0.)*.55); } else if(rd.y<0.) c1.b=1.; return; }
  vec3 p=ro+rd*t,n,c; float glow=0.,ao=1.; float y=ter(p.xz,9);
  { float e=max(.35,t*.0011); int O=t<1500.?10:9; float k; n=normalize(vec3(ter(p.xz-vec2(e,0.),O)-ter(p.xz+vec2(e,0.),O),2.*e,ter(p.xz-vec2(0.,e),O)-ter(p.xz+vec2(0.,e),O)));
    if(kc>0.){ vec2 f=vec2(.08,0.); n=normalize(vec3(cas(p+f.xyy).x-cas(p-f.xyy).x,cas(p+f.yxy).x-cas(p-f.yxy).x,cas(p+f.yyx).x-cas(p-f.yyx).x)); vec3 q=p-vec3(P2.x,56.,CZ); float st=fract(q.y*.42)<.1||fract((q.x+q.z)*.24+floor(q.y*.42)*.5)<.06?.72:1.; c=kc>1.5?mix(cr*.5,vec3(.12,.05,.05),.5)*(.7+.5*fract(q.y*.55)):mix(cr,vec3(.34,.31,.29),.55)*st*(.7+.5*ns(q.xy*.4+q.z)); ao=.45+.55*smoothstep(-4.,40.,q.y);
      vec2 g=vec2(q.x*.16+q.z*.05,q.y*.085); vec2 gi=floor(g),gf=fract(g)-.5; if(kc<1.5&&hs(ivec2(gi)+31)>.52&&q.y>6.&&abs(gf.x)<.13&&abs(gf.y)<.17&&abs(n.y)<.3){ glow=1.; c=vec3(0.); } }
    else if(th>0.){ float e2=.5,a,b; float x0=tree(p.xz-vec2(e2,0.),y,a)-tree(p.xz+vec2(e2,0.),y,a),z0=tree(p.xz-vec2(0.,e2),y,b)-tree(p.xz+vec2(0.,e2),y,b); vec3 tn=normalize(vec3(clamp(x0,-3.,3.),1.5,clamp(z0,-3.,3.))); n=normalize(mix(n,tn,.8)); float hh=(p.y-y)/22.; c=ct*(.45+.75*id)*(.7+.6*ns(p.xz*1.3+p.y))*mix(vec3(1.),vec3(1.25,1.1,.7),step(.72,id)*.7); ao=mix(.22,1.,smoothstep(0.,.8,hh)); if(P0.y<400.&&P0.w<.5) c=mix(c,cs,smoothstep(.35,.8,n.y+.3*ns(p.xz*2.))*.5);
      if(P0.w>1.5){ c=ct*.5; glow=.30*id*smoothstep(0.,1.2,hh)+.06; ao=1.; } if(P2.z>.5&&P0.w<1.5&&id>.86) glow=.5*smoothstep(.2,.7,hh); }
    else { float sl=n.y,v=ns(p.xz*.03)*.6+ns(p.xz*.21)*.4; vec3 rk=cr*(.55+.75*fb(p.xz*.013+p.y*vec2(.006,.011),5)); rk=mix(rk,rk.brg*.6+rk*.5,.2*v); vec3 gr=cg*(.55+.7*v); gr=mix(gr,ct*.8,.35*ns(p.xz*.011)); c=mix(rk,gr,smoothstep(.62,.84,sl+.12*(v-.5))*(P1.z>.5?1.:1.-smoothstep(180.,480.,p.y)));
      c=mix(c,mix(cg,vec3(.5,.42,.28),.6)*(.6+.3*v),smoothstep(3.2,.6,p.y)); if(P1.z>.5) c*=.9+.12*sin(p.y*1.7+6.*v+p.x*.2);
      float s=smoothstep(P0.y-90.,P0.y+140.,p.y+130.*(fb(p.xz*.006,4)-.5)); c=mix(c,cs,s*smoothstep(.42,.66,sl)); if(P2.y>.5) c=mix(c,cs,.0);
      if(P1.y>.5){ vec2 e3=p.xz-vec2(P2.x*4.6,3000.); float r=length(e3),a=atan(e3.x,-e3.y),w=abs(fract(a*2.2+.35*fb(vec2(a*3.,r*.006),4)+.5*ns(vec2(r*.004,a)))-.5); glow=smoothstep(.06,.0,w)*smoothstep(1000.,160.,r)*smoothstep(.1,.5,ns(vec2(a*5.,r*.01)))*.8+smoothstep(150.,60.,r); } } }
  float df=max(dot(n,L),0.)*(kc>0.?1.:shd(p+n*2.,L)),bk=pow(clamp(1.+dot(n,rd),0.,1.),3.)*max(dot(rd,sd),0.); vec3 am=mix(s2*.35,mix(s1,s0,.4),.5+.5*n.y)*.95+.02; vec3 r=c*(sun*df*2.7+am*ao*1.05+sun*bk*.6*ao);
  vec3 fg=skyc(normalize(vec3(rd.x,max(rd.y*.5,.03),rd.z))); float f=1.-exp(-pow(t/5200.,1.3)*1.15*exp(-max(p.y,0.)*.0011)); r=mix(r,fg*.92,f); 
  c0=vec4(r,1.); c1=vec4(exp(-t/1500.),glow*(1.-f*.6),0.,1.); }
void main(){ vec4 a=vec4(0.),b=vec4(0.); for(int i=0;i<AA;i++){ vec4 c,d; vec2 j=AA==1?vec2(0.):vec2(float(i&1)*.5-.25,float(i>>1)*.5-.25)*mat2(.9,.44,-.44,.9); scene(gl_FragCoord.xy+org+j,c,d); a+=c; b+=d; } a/=float(AA); b/=float(AA); if(a.a>0.) a.rgb/=a.a; o0=vec4(sqrt(a.rgb/(1.+a.rgb)),a.a); o1=b; }`;
  const LIVE = COM + `
uniform sampler2D A,D; uniform float t,par; uniform vec2 px; uniform vec3 cw,ge; uniform vec4 E,E2; // E: nori, stele, plutitoare, lavă ; E2: păsări, auroră, ceață, umbră jos
out vec4 o; const float mg=.06;
vec2 uvb(vec2 u){ return vec2((u.x-.5)*(1.-2.*mg)+.5,u.y); }
vec3 rdo(vec2 f){ return normalize(vec3((f-vec2(view.x*.5,view.y))/view.z,1.45)); }
vec3 sky(vec2 f,int oc){ vec3 r=rdo(f),c=skyc(r); float d=max(dot(r,sd),0.);
  if(E.y>0.&&r.y>.0){ vec2 g=f/px.y*300.; ivec2 i=ivec2(floor(g)); float h=hs(i+9); if(h>.985){ vec2 k=fract(g)-.5; c+=E.y*smoothstep(.35,.0,length(k))*(.5+.5*sin(t*(1.+h*2.)+h*900.))*smoothstep(.05,.35,r.y)*.9*fract(h*777.); } }
  if(E2.y>.5&&r.y>.02){ float x=r.x/r.z*3.,w=ns(vec2(x*1.1+t*.03,t*.05))*2.4+x*.4,b=0.; for(int k=0;k<3;k++){ float q=.17+.11*float(k)+.07*sin(w*2.+float(k)*2.); float v=(r.y-q*.75); b+=smoothstep(0.,.015,v)*exp(-max(v,0.)*9.)*(.45+.55*ns(vec2(x*16.+float(k)*9.,t*.5))); } c+=b*mix(vec3(.05,.75,.42),vec3(.35,.2,.8),smoothstep(.15,.5,r.y))*.55; }
  if(d>.9){ float s=length(cross(r,sd)); c+=sun*(smoothstep(.0385,.0365,s)*2.6+.35*exp(-s*22.)); }
  if(r.y>.012){ vec2 p=r.xz/(r.y+.11)*.95+vec2(t*.011,seed*5.); vec2 q=vec2(fb(p*.9,3),fb(p*.9+7.7,3)); float n=fb(p*vec2(1.05,1.5)+q*.9+t*.004,oc),m=smoothstep(.84-E.x*.62,1.10-E.x*.42,n+.12); if(m>0.){ vec2 sp=sd.xz/(sd.y+.11)*.95+vec2(t*.011,seed*5.); float l=fb((p+normalize(sp-p)*.22)*vec2(1.05,1.5)+q*.9+t*.004,3),li=clamp(.62+(n-l)*2.6,0.,1.); vec3 lo=mix(s1,s0,.45)*.75+s2*.12,hi=mix(s2,sun,.5)*.92; vec3 k=mix(lo,hi,li*.85+.15*(1.-m)); k+=sun*pow(d,10.)*.8*(1.-m*.75); c=mix(c,k,m*.88*smoothstep(.012,.10,r.y)); } }
  return c; }
vec3 land(vec2 u,vec2 f,int oc){ vec4 a=texture(A,uvb(u)); vec3 c=vec3(0.); if(a.a<.996) c=sky(f,oc); if(a.a>.004){ vec4 e=texture(D,uvb(u)); vec3 s=a.rgb*a.rgb; s=s/max(1.-s,.02); float z=-1500.*log(max(e.r/max(a.a,.01),.004)); vec3 w=rdo(f)*z; s*=mix(.62,1.12,smoothstep(.36,.62,ns(w.xz*.0021+vec2(-t*.035,t*.012))*.7+ns(w.xz*.007+vec2(-t*.09,0.))*.3)); s+=ge*e.g*(1.6+.5*sin(t*2.3+f.x*.05)+.5*sin(t*5.1+f.y*.09)); c=mix(c,s,a.a); } return c; }
float seg(vec2 p,vec2 a,vec2 b){ p-=a; b-=a; return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.)); }
void main(){
  vec2 f=gl_FragCoord.xy,u=f/px; vec4 e0=texture(D,uvb(u)); float near=e0.b>.5?0.:e0.r; vec2 pf=vec2((par+.0035*sin(t*.21))*view.z*(.25+near*1.1),view.z*.0012*sin(t*.33)*near); vec2 uu=u+pf/px; f+=vec2(pf.x*.25,0.);
  vec4 e=texture(D,uvb(uu)),a=texture(A,uvb(uu)); vec3 c; vec2 w=(gl_FragCoord.xy-view.xy*vec2(.5,1.))/view.z; float wat=e.b;
  c=wat<.99?land(uu,f,5):vec3(0.);
  if(wat>.01){ float y=max(-w.y,.0015),z=11.*1.45/y; vec2 p=vec2(w.x*z/1.45,z); float fd=exp(-z*.0032); 
    vec2 n=(nd(p*vec2(.11,.20)+vec2(t*.22,-t*.42)).yz*.55+nd(p*vec2(.33,.62)+vec2(-t*.5,-t*.8)).yz*.33+nd(p*vec2(.9,1.7)+vec2(t*.8,t*1.1)).yz*.2)*fd; vec3 k;
    if(E.w>.5){ float cr=fb(p*.045+vec2(t*.03,-t*.05)+.6*fb(p*.09,3),5),v=smoothstep(.36,.56,cr*1.0+.10*n.x-.02); k=mix((cw*3.6+vec3(.25,.05,0.)*cw.r)*(.30+1.5*smoothstep(.44,.20,cr)+.5*(ns(p*.35+t*.12)-.5)),cw*.07,v)+cw*2.2*smoothstep(.09,.0,abs(cr-.44)); k=mix(k,land(vec2(uu.x,(2.*view.y-gl_FragCoord.y)/px.y),vec2(f.x,2.*view.y-f.y),3)*.4,.25*v); }
    else { vec2 q=vec2(n.x*.016,n.y*.05+.004)*view.z*smoothstep(0.,.12,y+.02); vec2 mf=vec2(f.x+q.x,2.*view.y-f.y+abs(q.y)+1.5); vec3 r=land(vec2(uu.x+q.x/px.x,mf.y/px.y),mf,3); float fr=.30+.62*pow(1.-clamp(y*1.15+.35*n.y,0.,1.),4.); vec3 dp=cw*(.30+.8*dot(s1,vec3(.33)))*(.8+.4*n.x); dp=mix(dp,cw*1.6+.05,e.g*.7); k=mix(dp,r,fr);
      vec3 N=normalize(vec3(n.x*.55,1.,n.y*.55)),V=normalize(vec3(-w.x,y,-1.45)),H=normalize(V+sd); k+=sun*pow(max(dot(N,H),0.),420.)*7.*fd+sun*pow(max(dot(N,H),0.),60.)*.16; k+=smoothstep(.72,.98,e.g)*.35*s2*(.6+.4*sin(z*.6-t*1.6+3.*ns(p*.2))); }
    c=mix(c,k,wat); }
  // ceață joasă peste apă și la poalele munților
  { float b=exp(-pow((w.y-.012)*13.,2.)),m=fb(vec2(w.x*2.3-t*.018,w.y*13.+t*.01),4); c=mix(c,mix(s2,s1,.3)*.95+sun*.05,clamp(b*smoothstep(.30,.72,m)*E2.z,0.,.85)); }
  // raze de soare printre munți și nori
  { vec2 s=vec2(view.x*.5,view.y)+sd.xy/sd.z*1.45*view.z,q=f,st=(s-f)/13.; float g=0.,k=1.; q+=st*hs(ivec2(gl_FragCoord.xy)); for(int i=0;i<11;i++){ vec2 v=q/px; g+=k*(1.-texture(A,uvb(clamp(v,0.,1.))).a)*step(view.y,q.y); q+=st; k*=.93; } float l=length(s-f)/view.z; c+=sun*g/11.*.20*exp(-l*2.1)*(.8+.35*ns(vec2(atan(f.y-s.y,f.x-s.x)*9.,t*.18))); }
  // păsări
  if(E2.x>.5) for(int i=0;i<7;i++){ float k=float(i),T=t*.016+(i<5?0.:.45); float X=fract(T+seed)*1.5-.25; vec2 b=vec2((X-.5)*view.x/view.z,.30+.05*sin(t*.1))+vec2(-abs(k<5.?k-2.:k-5.5)*.066,(k<5.?k-2.:k-5.5)*.032)+.006*sin(t*vec2(.7,.9)+k*2.); vec2 v=(w-b)/(.024-.0012*k); if(abs(v.x)<1.3&&abs(v.y)<1.3){ float l=.55*sin(t*7.+k*1.7)+.12; v.x=abs(v.x); float s=min(seg(v,vec2(0.),vec2(.5,l*.7)),seg(v,vec2(.5,l*.7),vec2(1.,l*.25))); c=mix(c,s0*.10,smoothstep(.17,.05,s)*.9); } }
  // frunze, zăpadă, scântei, licurici
  if(E.z>0.) for(int i=0;i<4;i++){ float k=float(i),s=5.+k*3.5; vec2 v=w*s; float T=t*(E.z<1.5?.55:E.z<2.5?.8:E.z<3.5?-.9:E.z<4.5?-.12:-.05); v.y+=T*(1.-k*.12); v.x+=.35*sin(t*.5+k+v.y*.7)+(E.z<1.5?t*.35:E.z>4.5?t*.3:0.)+k*3.7; ivec2 c2=ivec2(floor(v)); float h=hs(c2+i*91); if(h<(E.z<1.5?.86:E.z<2.5?.45:E.z<4.5?.74:.80)) continue; vec2 g=fract(v)-.5-.55*vec2(hs(c2+5)-.5,hs(c2+8)-.5); float R=(E.z>4.5?.6:1.)*(.045+.045*hs(c2+3)),L;
      if(E.z<1.5){ float an=t*2.+h*90.; g=mat2(cos(an),-sin(an),sin(an),cos(an))*g; g.y/=.25+.5*abs(sin(t*1.7+h*50.)); L=smoothstep(R*1.3,R*.8,length(g)); c=mix(c,ge*(.6+.5*h),L*.85); } else if(E.z<2.5){ L=smoothstep(R,R*.2,length(g)); c=mix(c,vec3(.95,.98,1.),L*.75); } else { float bl=E.z>4.5?.18:.5+.5*sin(t*(1.+2.*h)+h*70.); c+=ge*bl*(exp(-dot(g,g)/R/R*3.)*1.6+exp(-length(g)*13.)*.10); } }
  c*=mix(1.,.62,smoothstep(.10,-.22,w.y)*E2.w); c*=1.-.32*dot(u-.5,u-.5); c*=1.12; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(.4545)); o=vec4(c+(hs(ivec2(gl_FragCoord.xy)+int(t*60.))-.5)/200.,1.); }`;
  function init() {
    tried = true; if (window.NOVISTA) return; try {
      gl = cv2.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) return;
      const i = gl.getExtension('WEBGL_debug_renderer_info'); if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) { gl = null; return; }
      const mk = (fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return p; };
      pb = mk(BAKE.replace(/AA/g, 4)); pl = mk(LIVE); gl.par = gl.getExtension('KHR_parallel_shader_compile'); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.ready = false; $('back').after(cv2);
    } catch (e) { console.warn('peisaj:', e.message); gl = null; }
  }
  function ready() {
    if (gl.ready) return true; if (gl.par && ![pb, pl].every(p => gl.getProgramParameter(p, gl.par.COMPLETION_STATUS_KHR))) return false;
    for (const p of [pb, pl]) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('peisaj:', gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join(' ') || gl.getProgramInfoLog(p)); dead = true; return false; }
    const loc = p => new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(p, k) }); ub = loc(pb); ul = loc(pl); return gl.ready = true;
  }
  // afișul hărții: se vede din prima clipă, exact în același cadru cu peisajul viu, care apoi apare peste el
  const pic = (mi, k) => { const id = k + mi; if (!pics[id] && window.POSTERS_OK) { const i = pics[id] = new Image(); i.src = 'data:image/webp;base64,' + POSTERS[k][mi]; i.done = i.decode().then(() => { i.ok = true; menuArt(); }, () => { }); } return pics[id]; };
  const kind = (w, z) => w / z > 1.8 ? 'w' : 'n';
  function poster(c, w, h, mi, z = h) {
    const i = pic(mi, kind(w, z)); if (!i?.ok) return false; const k = Math.max(z / i.height, w / i.width), W = i.width * k, x = (w - W) / 2, H = i.height * k, y = (z - H) * .66; c.drawImage(i, x, y, W, H);
    if (h > z) { c.save(); c.translate(0, 2 * z); c.scale(1, -1); c.drawImage(i, x, y, W, H); c.restore(); c.fillStyle = '#0a0608aa'; c.fillRect(0, z, w, h - z); const g = c.createLinearGradient(0, z * .56, 0, z * .88); g.addColorStop(0, '#0000'); g.addColorStop(1, '#0003'); c.fillStyle = g; c.fillRect(0, z * .56, w, z * .44); } return true;
  }
  const back = (c, w, h) => { if (!poster(c, w, h, save.map, h * deckTop())) { c.fillStyle = MAPS[save.map].sky[1]; c.fillRect(0, 0, w, h); } };
  const load = () => { const M = $('menu'), L = [pic(save.map, kind(M.clientWidth, M.clientHeight * deckTop()))]; for (let j = 0; j < 6; j++) L.push(pic((save.map / 6 | 0) * 6 + j, 'w')); return Promise.all(L.map(i => i?.done)); };
  const deckTop = () => { const m = $('menu'), d = document.querySelector('.deck'), H = m.clientHeight || 1; return Math.max(H * .34, Math.min(H, d.getBoundingClientRect().top + m.scrollTop)) / H; };
  function target(W, H, n = 2) { const T = [0, 1].slice(0, n).map(() => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; }), F = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F); T.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(T.map((x, i) => gl.COLOR_ATTACHMENT0 + i)); return { T, F, W, H }; }
  const drop = s => { if (s) { s.T.forEach(x => gl.deleteTexture(x)); gl.deleteFramebuffer(s.F); } };
  // tot ce ține de o hartă și de forma ecranului: hor = orizontul, z = câți pixeli are partea văzută
  function look(mi, W, H, top) {
    const m = MAPS[mi], b = B[m.b], z = H * top, hor = H - z * .66, half = W / 2 / z, sky = m.sky.map(lin), v = mi >= 12, sx = Math.min(half * .55, .62), S = [sx, m.b === 6 ? .36 : .27, 1.45], l = Math.hypot(...S), lum = c => c[0] * .3 + c[1] * .6 + c[2] * .1; if (v) { for (const i of [0, 1]) { const L = lum(sky[i]); sky[i] = mx(sky[i], [L * .62, L * .95, L * 1.75], .5 - i * .2); } { const L = lum(sky[2]); sky[2] = mx(sky[2], [L, L, L * 1.1], .3); } } let sn = lin(m.sun); const dk = Math.min(1, .45 + lum(sky[1]) * 2.4); sn = sn.map(x => x * dk);
    const g = lin(m.g[0]), rd = lin(m.ridge[0]), gy = lum(rd), rock = mx(rd, [gy, gy, gy], .55).map(x => x * 1.1 + .03), tr = v && b.k < 2 ? mx(g, lin(m.ridge[1]), .35).map(x => x * .55) : lin(v ? '#' + [lin(m.liqc)].map(c => c.map(x => Math.round(Math.pow(Math.min(1, x * 2.4 + .05), .4545) * 255).toString(16).padStart(2, '0')).join(''))[0] : b.tr), liq = lin(m.liqc);
    const amb = AMB[m.amb] || 0, ge = m.b === 3 ? mx(liq, [1.6, .5, .08], v ? 0 : .5).map(x => x * 1.5) : b.k === 2 ? tr.map(x => x * 1.4) : b.cas ? [1.5, .72, .2] : amb === 1 ? (v ? g.map(x => x * 1.7) : [.62, .42, .08]) : b.gl ? mx(liq, [.5, .3, 1], .3).map(x => x * 2) : amb === 4 ? [.9, .85, .25] : sn;
    return { mi, W, H, view: [W, hor, z, 0], s: sky, sn, sd: S.map(x => x / l), seed: (m.seed * .1373) % 13, b, liq, g: g.map(x => x * (b.dune ? .62 : .8)), rock, tr, cs: b.cream ? mx([1, .93, .86], lin(m.g[0]), .25) : [.86, .91, 1], cx: -Math.min(half * .42, .40) * 640 / 1.45, amb, ge, lava: m.lava || 0 };
  }
  function common(u, k) { gl.uniform4fv(u.view, k.view); ['s0', 's1', 's2'].forEach((n, i) => gl.uniform3fv(u[n], k.s[i])); gl.uniform3fv(u.sun, k.sn); gl.uniform3fv(u.sd, k.sd); gl.uniform1f(u.seed, k.seed); }
  function bake(t, k, x, y, w, h) {
    const b = k.b, m = .06; gl.useProgram(pb); gl.bindFramebuffer(gl.FRAMEBUFFER, t.F); gl.viewport(0, 0, t.W, t.H); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h); common(ub, k); const s = 1 / (1 - 2 * m); gl.uniform4f(ub.view, t.W, k.view[1] * t.H / k.H, k.view[2] * t.H / k.H, 0); gl.uniform2f(ub.org, 0, 0);
    gl.uniform4f(ub.P0, b.a, b.sn, b.d, b.k); gl.uniform4f(ub.P1, b.cas || 0, b.vol || 0, b.dune || 0, b.isl || 0); gl.uniform4f(ub.P2, k.cx, b.cream || 0, b.gl || 0, k.lava); gl.uniform3fv(ub.cg, k.g); gl.uniform3fv(ub.cr, k.rock); gl.uniform3fv(ub.ct, k.tr); gl.uniform3fv(ub.cs, k.cs); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
  }
  function live(t, k, F, W, H, time, par, dark) {
    const b = k.b; gl.useProgram(pl); gl.bindFramebuffer(gl.FRAMEBUFFER, F); gl.viewport(0, 0, W, H); common(ul, k); const s = H / k.H; gl.uniform4f(ul.view, W, k.view[1] * s, k.view[2] * s, 0); gl.uniform2f(ul.px, W, H); gl.uniform1f(ul.t, time); gl.uniform1f(ul.par, par); gl.uniform3fv(ul.cw, k.liq); gl.uniform3fv(ul.ge, k.ge);
    gl.uniform4f(ul.E, b.c, b.st || 0, k.amb, k.lava); gl.uniform4f(ul.E2, !k.calm && [0, 1, 6, 9, 10, 7, 4].includes(MAPS[k.mi].b) ? 1 : 0, MAPS[k.mi].b === 2 && k.mi > 11 ? 1 : 0, k.lava ? .35 : b.isl || b.dune ? .3 : .8, dark); [0, 1].forEach(i => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.T[i]); }); gl.uniform1i(ul.A, 0); gl.uniform1i(ul.D, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  cv2.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; cv2.style.opacity = 0; seen = false; job = cur = null; menuArt(); }); cv2.addEventListener('webglcontextrestored', () => { dead = tried = false; });
  let t0 = 0; const clock = () => calm ? 40 : (performance.now() - (t0 ||= performance.now())) / 1000 + 40;
  let par = 0; try { window.POSTERS_OK = !!POSTERS; } catch { }
  function frame3(only) {
    if (!tried) init(); if (!gl || dead || !ready()) return; const M = $('menu'), CW = M.clientWidth, CH = M.clientHeight; if (!CW || !CH) return;
    const now = performance.now(), dt = now - lastT; if (!only) lastT = now; if (cur && !only && !job && dt < 400) { slow += dt > 48 ? 1 : -slow * .06; if (slow > 12 && q > .4) { q *= .72; slow = 0; } }
    const r = Math.min(devicePixelRatio || 1, 1.6, Math.sqrt(1.7e6 / (CW * CH))), W = Math.round(CW * r), H = Math.round(CH * r), top = deckTop(), key = [save.map, W, H, Math.round(top * 60)].join();
    if (key !== (job || cur)?.key) { if (job) drop(job.t); const k = look(save.map, W, H, top); k.key = key; k.t = target(W, H); k.y = Math.max(0, Math.floor(H * (1 - top) - H * .02)); k.n = 0; job = k; if (seen) { cv2.style.transition = 'opacity .25s'; cv2.style.opacity = 0; } gl.bindFramebuffer(gl.FRAMEBUFFER, k.t.F); gl.clearColor(0, 0, 1, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    if (job) { const N = 7, R = 8, k = job, hh = Math.ceil((H - k.y) / R), ww = Math.ceil(W / N); for (let i = 0; i < 1 && k.n < N * R; i++, k.n++) bake(k.t, k, (k.n % N) * ww, k.y + (k.n / N | 0) * hh, ww, hh); if (k.n >= N * R) { if (cur) drop(cur.t); cur = k; job = null; seen = true; cv2.style.transition = 'opacity .6s'; cv2.style.opacity = 1; } }
    if (cur && !only) paint();
  }
  function paint() { const W = Math.round(cur.W * q), H = Math.round(cur.H * q); if (cv2.width !== W || cv2.height !== H) { cv2.width = W; cv2.height = H; } const S = $('heroes'), p = S.scrollWidth > S.clientWidth ? S.scrollLeft / (S.scrollWidth - S.clientWidth) - .5 : 0; par += ((calm ? 0 : p * .07) - par) * .12; live(cur.t, cur, null, W, H, clock(), par, 1); }
  // un cadru oprit; din el se fac afișele din posters.js
  function still(mi, W, H) { const k = look(mi, W, H, 1); k.amb = 0; k.calm = true; const t = target(W, H), o = target(W, H, 1); bake(t, k, 0, 0, W, H); live(t, k, o.F, W, H, 40, 0, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, o.F); gl.readBuffer(gl.COLOR_ATTACHMENT0); const d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); drop(t); drop(o); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), I = x.createImageData(W, H); for (let y = 0; y < H; y++) I.data.set(d.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < I.data.length; i += 4) I.data[i] = 255; x.putImageData(I, 0, 0); return c; }
  return { frame: frame3, still, on: () => !!gl && !dead, get ready() { return seen; }, get busy() { return !!job; }, poster, back, load, off() { if (gl) cv2.width = cv2.height = 1; }, get state() { return { job: job?.n, cur: cur?.key, q, dead }; } };
})();
