import * as T from "three";
import { paint, random } from "./materials.js";
import { crown } from "./plants.js";
import { noise } from "./powers/glsl.js";

// The city round the rooftop, in metres and with Z up. Its streets are down
// there for real, so they are seen better the closer one gets to the railing.
const deck = -0.762,
  ground = deck - 11,
  // Where the middle of every street is, on both axes.
  streets = [-118, -66, -14, 14, 66, 118],
  half = 5.5,
  end = 150;
const fog = "vec3(.034,.036,.062)";
const common = `${noise}
 vec3 haze(vec3 c,float d){return mix(c,${fog},1.-exp(-d*d/21000.));}`;
const finish = `
 #include <tonemapping_fragment>
 #include <colorspace_fragment>`;
const lines = streets.map((n) => n.toFixed(1)).join(",");

function sky() {
  return new T.Mesh(
    new T.SphereGeometry(200, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 p;${common}
 void main(){vec3 d=normalize(p);float h=max(d.z,0.);float west=.5+.5*dot(normalize(d.xy),vec2(.6,.8));
 vec3 c=mix(mix(vec3(.05,.05,.085),vec3(.3,.14,.085),west*west),vec3(.04,.045,.105),smoothstep(0.,.2,h));c=mix(c,vec3(.005,.009,.028),smoothstep(.12,.62,h));
 float cl=fbm(vec3(d.xy/(h+.22)*1.4,2.));float cloud=smoothstep(.5,.8,cl)*smoothstep(.02,.14,h)*smoothstep(.85,.25,h);
 c=mix(c,mix(mix(vec3(.07,.065,.09),vec3(.26,.12,.08),west),vec3(.025,.028,.06),smoothstep(.05,.4,h))*(.6+.8*west),cloud*.7);
 // Where the streets end there is only haze.
 c=mix(${fog}*1.15,c,smoothstep(-.07,.11,d.z));
 vec3 g=d*150.;vec3 id=floor(g);float s=hash(id+3.);float star=smoothstep(.45,.0,length(fract(g)-.5))*step(.9935,s);
 c+=star*smoothstep(.12,.45,h)*(1.-cloud)*vec3(.9,.95,1.)*(.3+1.2*hash(id));
 vec3 m=normalize(vec3(-.55,.62,.42));float a=length(d-m);float disc=smoothstep(.034,.032,a);
 float sea=.72+.35*fbm(d*46.);c=mix(c,vec3(1.35,1.25,1.05)*sea,disc);c+=vec3(.5,.42,.36)*exp(-a*9.)*.35;
 gl_FragColor=vec4(c,1.);${finish}}`,
    }),
  );
}
// Asphalt, paint, pavements and the light of the lamps, all by position.
function land() {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2 * end, 2 * end),
    new T.ShaderMaterial({
      vertexShader: `varying vec2 p;varying float far;void main(){p=position.xy;vec4 q=modelViewMatrix*vec4(position,1.);far=length(q.xyz);gl_Position=projectionMatrix*q;}`,
      fragmentShader: `varying vec2 p;varying float far;${common}
 float line(float x){float a[6]=float[6](${lines});float d=1e3;for(int i=0;i<6;i++)if(abs(x-a[i])<abs(d))d=x-a[i];return d;}
 float band(float d,float w,float s){return smoothstep(w+s,w-s,abs(d));}
 vec4 way(float d,float along,float cross,float s){
  // Colour of the paint of one street, away from the crossings.
  float open=smoothstep(${half}+.2,${half}+.6,abs(cross));
  float walk=band(abs(cross)-${half}-2.2,1.3,s)*step(.5,fract(d*.8))*band(d,${half}-.4,s);
  float mid=band(abs(d)-.18,.07,s)*step(${half}+4.,abs(cross));
  float dash=band(abs(d)-${half}*.5-.1,.06,s)*step(.55,fract(along*.17))*step(${half}+4.,abs(cross))*0.;
  return vec4(vec3(.85,.62,.2)*mid+vec3(.6)*(walk+dash),max(max(walk,mid),dash)*open);}
 void main(){float s=.02+far*.0011;float dx=line(p.x),dy=line(p.y);
 float rx=band(dx,${half},s),ry=band(dy,${half},s),road=max(rx,ry);
 float n=fbm(vec3(p*.7,1.)),f=fbm(vec3(p*5.,4.));
 vec3 c=mix(vec3(.055,.05,.05)+.02*f,vec3(.022,.023,.028)+.014*f+.012*n,road);
 float slab=band(fract(p.x*.7)-.5,.47,.03)*band(fract(p.y*.7)-.5,.47,.03);c*=mix(.75+.25*slab,1.,road);
 float kerb=band(min(abs(abs(dx)-${half}),1e3),.12,s)*(1.-ry)+band(abs(abs(dy)-${half}),.12,s)*(1.-rx);c+=vec3(.05)*min(kerb,1.);
 vec4 a=way(dx,p.y,dy,s),b=way(dy,p.x,dx,s);c=mix(c,a.rgb*.32,a.a*rx*(1.-ry)*.8);c=mix(c,b.rgb*.32,b.a*ry*(1.-rx)*.8);
 // Pools of light under the lamps, every thirteen metres on both sides.
 float l=0.;{vec2 q=vec2(abs(dx)-${half}-.2,(fract(p.y/13.)-.5)*13.);l+=exp(-dot(q,q)*.055);q=vec2(abs(dy)-${half}-.2,(fract(p.x/13.)-.5)*13.);l+=exp(-dot(q,q)*.055);}
 vec3 lamp=vec3(1.,.58,.24);c+=c*lamp*l*9.;
 // Damp asphalt gives back a little of what shines over it.
 float wet=smoothstep(.45,.7,n)*road;c+=lamp*l*wet*.035;
 gl_FragColor=vec4(haze(c,far),1.);${finish}}`,
    }),
  );
  mesh.position.z = ground;
  return mesh;
}
type Box = {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  from?: number;
  plain?: boolean;
  seed?: number;
};
// A tank on its legs, with a roof like a hat.
type Tank = { x: number; y: number; z: number; r: number; h: number };
function buildings(rand: () => number) {
  const boxes: Box[] = [],
    tanks: Tank[] = [];
  const gaps = [...streets, end + half];
  let before = -end - half;
  const spans: [number, number][] = [];
  for (const s of gaps) {
    spans.push([before + half + 2.6, s - half - 2.6]);
    before = s;
  }
  for (const [x0, x1] of spans)
    for (const [y0, y1] of spans) {
      const middle = Math.hypot((x0 + x1) / 2, (y0 + y1) / 2);
      if (middle < 5) continue;
      const nx = Math.max(1, Math.round((x1 - x0) / 13)),
        ny = Math.max(1, Math.round((y1 - y0) / 13));
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++) {
          const lx = (x1 - x0) / nx,
            ly = (y1 - y0) / ny,
            x = x0 + (i + 0.5) * lx,
            y = y0 + (j + 0.5) * ly,
            far = Math.hypot(x, y);
          // Low next to us, so as not to wall in the terrace.
          const tall =
              far < 40
                ? 5 + 9 * rand() + (rand() < 0.16 ? 14 : 0)
                : 9 + 20 * rand() + (rand() < 0.3 ? 38 * rand() : 0),
            w = lx - 0.4 - 1.6 * rand(),
            d = ly - 0.4 - 1.6 * rand();
          const seed = 97 * rand();
          boxes.push({ x, y, w, d, h: tall, seed });
          const piece = (
            dx: number,
            dy: number,
            sx: number,
            sy: number,
            from: number,
            h: number,
          ) =>
            boxes.push({
              ...{ x: x + dx, y: y + dy, w: sx, d: sy },
              ...{ h, from, plain: true, seed },
            });
          if (far < 95) {
            // The edge of the roof stands out, as does the one of the shops.
            piece(0, 0, w + 0.5, d + 0.5, tall - 0.55, 0.3);
            piece(0, 0, w + 0.3, d + 0.3, tall - 0.25, 0.6);
            piece(0, 0, w + 0.36, d + 0.36, 3.34, 0.22);
          }
          if (far < 60) {
            // Some balconies, one over another.
            for (const [ax, ay] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ] as const) {
              if (rand() < 0.45) continue;
              const long = ax ? d : w,
                at = (rand() - 0.5) * (long - 4);
              for (let z = 6.75; z < tall - 2.6; z += 3.1) {
                const px = ax ? ax * (w / 2 + 0.5) : at,
                  py = ay ? ay * (d / 2 + 0.5) : at;
                piece(px, py, ax ? 1 : 2.9, ay ? 1 : 2.9, z - 0.12, 0.14);
                // Three thin sides, so that the window behind is seen.
                for (const k of [0.32, 0.62, 0.92])
                  piece(
                    px + ax * 0.47,
                    py + ay * 0.47,
                    ax ? 0.05 : 2.9,
                    ay ? 0.05 : 2.9,
                    z + k,
                    0.05,
                  );
              }
            }
            // The machines of the roof, and here and there a tank of water.
            for (let n = 0; n < 4; n++)
              piece(
                (rand() - 0.5) * w * 0.75,
                (rand() - 0.5) * d * 0.75,
                0.7 + rand(),
                0.7 + 0.6 * rand(),
                tall,
                0.55 + 0.5 * rand(),
              );
            if (rand() < 0.45)
              tanks.push({
                x: x + (rand() - 0.5) * w * 0.4,
                y: y + (rand() - 0.5) * d * 0.4,
                ...{ z: ground + tall, r: 1.15 + 0.4 * rand(), h: 2.3 },
              });
          }
          // Something on every roof: a stair, a tank, a smaller tower.
          if (tall > 32)
            boxes.push({ x, y, w: w * 0.6, d: d * 0.6, h: 7, from: tall });
          else
            boxes.push({
              x: x + (rand() - 0.5) * w * 0.5,
              y: y + (rand() - 0.5) * d * 0.5,
              w: 2 + 2 * rand(),
              d: 2 + 2 * rand(),
              h: 1.6 + 1.2 * rand(),
              from: tall,
              plain: true,
            });
        }
    }
  // The one that holds the terrace.
  boxes.push({ x: 0, y: 0, w: 11.8, d: 7.2, h: 10.6 });
  // The nearest first, so that what they hide costs nothing.
  boxes.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  const position: number[] = [],
    face: number[] = [],
    kind: number[] = [],
    side: number[] = [],
    index: number[] = [];
  const quad = (
    corners: [number, number, number][],
    uv: [number, number][],
    k: [number, number, number],
    s: [number, number] = [1, 0],
  ) => {
    const n = position.length / 3;
    for (const [i, c] of corners.entries()) {
      position.push(...c);
      face.push(...(uv[i] ?? [0, 0]));
      kind.push(...k);
      side.push(...s);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const b of boxes) {
    const z0 = ground + (b.from ?? 0),
      z1 = z0 + b.h,
      x0 = b.x - b.w / 2,
      x1 = b.x + b.w / 2,
      y0 = b.y - b.d / 2,
      y1 = b.y + b.d / 2,
      seed = b.seed ?? rand() * 97,
      low = b.from ?? 0;
    const sides: [number, number, number, number][] = [
      [x0, y0, x1, y0],
      [x1, y0, x1, y1],
      [x1, y1, x0, y1],
      [x0, y1, x0, y0],
    ];
    for (const [ax, ay, bx, by] of sides) {
      const long = Math.hypot(bx - ax, by - ay);
      quad(
        [
          [ax, ay, z0],
          [bx, by, z0],
          [bx, by, z1],
          [ax, ay, z1],
        ],
        [
          [0, low],
          [long, low],
          [long, low + b.h],
          [0, low + b.h],
        ],
        [seed, b.plain ? 2 : 0, long],
        [(bx - ax) / long, (by - ay) / long],
      );
    }
    quad(
      [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      [
        [0, 0],
        [b.w, 0],
        [b.w, b.d],
        [0, b.d],
      ],
      [seed, 1, b.w],
    );
  }
  for (const { x, y, z, r, h } of tanks) {
    const spot = (
      i: number,
      k: number,
      up: number,
    ): [number, number, number] => [
      x + k * Math.cos((i * Math.PI) / 7),
      y + k * Math.sin((i * Math.PI) / 7),
      z + up,
    ];
    for (let i = 0; i < 14; i++) {
      const long = 0.45 * r;
      const flat: [number, number][] = [
        [i * long, 8],
        [(i + 1) * long, 8],
        [(i + 1) * long, 8 + h],
        [i * long, 8 + h],
      ];
      const a = ((i + 0.5) * Math.PI) / 7,
        s: [number, number] = [-Math.sin(a), Math.cos(a)];
      quad(
        [
          spot(i, r, 1.3),
          spot(i + 1, r, 1.3),
          spot(i + 1, r, 1.3 + h),
          spot(i, r, 1.3 + h),
        ],
        flat,
        [40, 3, long],
        s,
      );
      quad(
        [
          spot(i, r * 1.1, 1.25 + h),
          spot(i + 1, r * 1.1, 1.25 + h),
          spot(0, 0, 2.2 + h),
          spot(0, 0, 2.2 + h),
        ],
        flat,
        [41, 1, long],
        s,
      );
      if (i % 4 === 0)
        quad(
          [
            spot(i, r * 0.8, 0),
            spot(i + 0.5, r * 0.8, 0),
            spot(i + 0.5, r * 0.8, 1.35),
            spot(i, r * 0.8, 1.35),
          ],
          flat,
          [42, 1, long],
          s,
        );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  g.setAttribute("side", new T.Float32BufferAttribute(side, 2));
  g.setAttribute("face", new T.Float32BufferAttribute(face, 2));
  g.setAttribute("kind", new T.Float32BufferAttribute(kind, 3));
  g.setIndex(index);
  return new T.Mesh(
    g,
    new T.ShaderMaterial({
      vertexShader: `attribute vec2 face;attribute vec3 kind;attribute vec2 side;varying vec2 f;varying vec3 k;varying vec2 t;varying vec3 dir;varying float far;
 void main(){f=face;k=kind;t=side;dir=position-(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;vec4 q=modelViewMatrix*vec4(position,1.);far=length(q.xyz);gl_Position=projectionMatrix*q;}`,
      fragmentShader: `varying vec2 f;varying vec3 k;varying vec2 t;varying vec3 dir;varying float far;${common}
 // What there is behind a window: a room with its walls, its lamp and some
 // furniture, as seen from here. In metres from the corner of the window.
 vec3 inside(vec2 a,vec2 size,vec3 v,vec3 id,vec3 light){
  float deep=3.4;vec2 to=vec2(v.x>0.?size.x:0.,v.y>0.?size.y:0.);
  float b=deep/v.z,sx=(to.x-a.x)/(abs(v.x)<1e-4?1e-4:v.x),sy=(to.y-a.y)/(abs(v.y)<1e-4?1e-4:v.y);
  float s=min(b,min(sx,sy));vec3 h=vec3(a,0.)+v*s;
  float r1=hash(id+7.),r2=hash(id+13.);
  vec3 wall=mix(vec3(.62,.5,.38),mix(vec3(.42,.5,.52),vec3(.6,.36,.28),step(.6,r2)),r1);vec3 c=wall;
  if(s==b){c*=.9;vec2 q=vec2(h.x/size.x,h.y/size.y);
   // A picture, a cupboard, or the door to the rest of the house.
   float w=.12+.1*r1;vec2 p=abs(q-vec2(.25+.5*r2,.62));c=mix(c,vec3(.12,.1,.09)+.35*r1,step(p.x,w)*step(p.y,.13));
   c=mix(c,vec3(.2,.12,.07)*(1.+step(.5,fract(q.x*7.))*.25),step(q.y,.18+.35*r1)*step(abs(q.x-.8+.6*r2),.2));}
  else if(s==sy)c=v.y>0.?vec3(.75):vec3(.3,.19,.12);
  else c*=.78;
  vec3 d=vec3(size.x*.5,size.y*.88,1.5)-h;float l=.35+2.2/(1.+1.1*dot(d,d));
  if(s==sy&&v.y>0.)l+=1.8*smoothstep(.34,.2,length(h.xz-vec2(size.x*.5,1.5)));
  return c*light*l;}
 void main(){float seed=floor(k.x);float tone=hash(vec3(seed,1.,2.)),style=hash(vec3(seed,5.,2.)),third=hash(vec3(seed,8.,4.));
 vec3 wall=mix(mix(vec3(.075,.068,.062),vec3(.1,.078,.056),third),mix(vec3(.085,.036,.024),vec3(.04,.05,.062),step(.5,style)),tone);
 vec3 c;
 if(k.y>2.5){float plank=fract(f.x*5.);c=vec3(.075,.045,.028)*(.6+.5*fbm(vec3(f*vec2(9.,1.),3.)))*(.7+.3*smoothstep(0.,.12,plank));c*=1.-.6*step(.86,fract(f.y*1.3));}
 else if(k.y>.5&&k.y<1.5){float n=fbm(vec3(f*1.3,seed));c=vec3(.03,.031,.037)*(.6+.8*n);}
 else{
  float grime=fbm(vec3(f*.6,seed));
  // Bricks, or blocks of stone, only where they can be told apart.
  vec2 bs=style<.5?vec2(.5,.17):vec2(1.3,.62);vec2 br=vec2(f.x/bs.x+.5*mod(floor(f.y/bs.y),2.),f.y/bs.y);vec2 bf=fract(br);
  float near=smoothstep(60.,18.,far),joint=step(.06,bf.x)*step(.12,bf.y);
  c=wall*(.62+.6*grime)*mix(1.,(.72+.42*hash(vec3(floor(br),seed)))*mix(.62,1.,joint),near);
  vec2 n=vec2(t.y,-t.x);c*=.8+.45*max(0.,dot(n,vec2(.6,.8)));
  if(k.y>1.5)c*=1.25;
  // The street lights the lower floors from below.
  c+=wall*vec3(2.5,1.4,.7)*exp(-f.y/6.)*1.3;
  if(k.y<.5){
   float wide=style<.5?2.1:1.7;float cols=max(1.,floor(k.z/wide));vec2 size=vec2(k.z/cols,3.1);vec2 g=vec2(f.x/size.x,(f.y-3.6)/3.1);
   vec2 id=floor(g),u=fract(g);vec2 s=fwidth(g)+.001;float blurred=clamp(max(s.x,s.y)*1.6-.4,0.,1.);
   vec2 m=style<.5?vec2(.24,.22):vec2(.12,.17);float tall=step(0.,id.y);
   vec3 v=vec3(dot(dir.xy,t),dir.z,-dot(dir.xy,n));v.z=max(v.z,.02);
   // The glass is set back in the wall.
   vec2 set=u+v.xy/v.z*.2/size;
   vec2 e=smoothstep(m-s,m+s,u)*smoothstep(m-s,m+s,1.-u),i=smoothstep(m-s,m+s,set)*smoothstep(m-s,m+s,1.-set);
   float hole=e.x*e.y*tall,pane=i.x*i.y;
   vec3 key=vec3(id,seed);float h=hash(key),lit=step(h,.13+.42*tone*hash(vec3(id.y,seed,1.)));
   vec3 warm=mix(vec3(1.,.66,.34),mix(vec3(.75,.88,1.),vec3(1.,.5,.42),step(.93,hash(key+9.))),step(.8,hash(key+9.)));
   // The frame, with its crossbar, and curtains or a blind on some.
   vec2 q=(set-m)/(1.-2.*m);float bar=style<.5?1.-step(.035,abs(q.x-.5)):1.-step(.02,abs(q.x-.34));bar=max(bar,1.-step(.03,abs(q.y-(style<.5?.52:.78))));
   bar=max(bar,1.-step(.045,min(min(q.x,1.-q.x),min(q.y,1.-q.y)*1.4)));
   vec3 room=far<75.?inside(set*size,size,v,key,warm*1.05):warm*(.3+.5*hash(key+4.));
   float drape=step(.55,hash(key+2.)),pull=.12+.3*hash(key+3.);float cloth=drape*step(min(q.x,1.-q.x),pull);
   room=mix(room,warm*vec3(.8,.68,.55)*(.42+.25*sin(q.x*70.)),cloth);
   float blind=step(.7,hash(key+5.))*(1.-drape)*step(1.-.7*hash(key+6.),q.y);room=mix(room,warm*(.36+.16*step(.5,fract(q.y*13.))),blind);
   // Dark glass gives back the sky.
   vec3 dark=vec3(.012,.016,.028)+mix(vec3(.05,.045,.06),vec3(.018,.024,.05),q.y)*(.6+.6*fbm(vec3(f*.35+v.xy/v.z*.4,seed)));
   dark=mix(dark,vec3(.05,.047,.045),max(cloth,blind)*.5);
   vec3 w=mix(dark,room,lit);w=mix(w,mix(vec3(.045,.04,.036),vec3(.16,.15,.14),step(.5,third)),bar);
   // The sides of the hole, lit from inside, and the sill under it.
   vec3 reveal=wall*(.35+lit*warm*1.3);w=mix(reveal,w,pane);
   vec3 far_=mix(dark,warm*(.35+.5*hash(key+4.)),lit);
   c=mix(c,mix(w,mix(c,far_,.45),blurred),mix(hole,.62*tall,blurred));
   float sill=smoothstep(m.x-.05,m.x-.03,u.x)*smoothstep(m.x-.05,m.x-.03,1.-u.x)*step(m.y-.05,u.y)*step(u.y,m.y)*tall;c=mix(c,wall*2.1+.012,sill*(1.-blurred));
   // Shops at the foot.
   if(f.y<3.3){float sh=floor(f.x/4.2);vec3 sk=vec3(sh,seed,3.);vec2 q=vec2(fract(f.x/4.2),f.y/3.3);float on=step(hash(sk),.78);
    float pane=step(.05,q.x)*step(q.x,.95)*step(.1,q.y)*step(q.y,.72);
    float hue=hash(vec3(sh,seed,8.));vec3 tint=.5+.5*cos(6.283*(hue+vec3(0.,.33,.67)));tint=mix(tint,vec3(1.,.8,.55),.35);
    vec3 shop=inside(vec2(q.x*4.2,f.y),vec2(4.2,2.5),v,sk,mix(vec3(1.,.8,.55),tint,.25)*1.25);
    shop=mix(shop,vec3(.02),step(abs(q.x-.72),.006)+step(abs(q.x-.34),.004));
    c=mix(c,shop*on+vec3(.012,.014,.02),pane);
    float board=step(.05,q.x)*step(q.x,.95)*step(.77,q.y)*step(q.y,.96);
    // The name of the shop, as strokes of light.
    float word=step(.3,hash(vec3(floor(q.x*46.),sk.xy)))*step(abs(q.y-.865),.045)*step(abs(q.x-.5),.12+.2*hue);
    c=mix(c,tint*.09+.01,board);c+=tint*1.5*on*word*board;c+=tint*.12*on*board;}
  }
 }
 gl_FragColor=vec4(haze(c,far),1.);${finish}}`,
    }),
  );
}
// Quads that always face the eye: lamps, beacons and the lights of the cars.
const billboard = () =>
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `attribute vec4 at;attribute vec3 tint;varying vec2 p;varying vec3 t;
 void main(){p=uv*2.-1.;t=tint;vec4 q=modelViewMatrix*vec4(at.xyz,1.);float d=length(q.xyz);q.xy+=p*(at.w+d*.0035);t*=exp(-d*d/16000.);gl_Position=projectionMatrix*q;}`,
    fragmentShader: `varying vec2 p;varying vec3 t;void main(){float r=length(p);if(r>1.)discard;float k=exp(-r*r*7.)*.8+smoothstep(.2,.0,r)*1.4;
 gl_FragColor=vec4(t*k*(1.-r),1.);${finish}}`,
  });
function sprites(many: number, live = false) {
  const g = new T.InstancedBufferGeometry();
  const plane = new T.PlaneGeometry(2, 2);
  g.setIndex(plane.getIndex());
  for (const name of ["position", "uv"])
    g.setAttribute(name, plane.getAttribute(name));
  const at = new T.InstancedBufferAttribute(new Float32Array(many * 4), 4),
    tint = new T.InstancedBufferAttribute(new Float32Array(many * 3), 3);
  if (live) at.setUsage(T.DynamicDrawUsage);
  g.setAttribute("at", at);
  g.setAttribute("tint", tint);
  g.instanceCount = many;
  const mesh = new T.Mesh(g, billboard());
  mesh.frustumCulled = false;
  return { mesh, at, tint };
}
// Posts and trees along the nearest streets.
function furniture(rand: () => number) {
  const posts: [number, number, number, number][] = [],
    trees: [number, number][] = [];
  for (const s of [-66, -14, 14, 66])
    for (const way of [-1, 1])
      for (let n = -9; n < 10; n++) {
        const along = (n + 0.5) * 13,
          side = s + way * (half + 0.7);
        if (streets.some((q) => Math.abs(q - along) < half + 1.5)) continue;
        posts.push([side, along, -way, 0], [along, side, 0, -way]);
        if (Math.abs(s) < 20 && rand() < 0.8)
          trees.push(
            [side + way * 0.5, along + 6],
            [along + 6, side + way * 0.5],
          );
      }
  const clear = trees.filter(
    (t) =>
      !streets.some((q) => Math.abs(q - t[0]) < half + 0.4) &&
      !streets.some((q) => Math.abs(q - t[1]) < half + 0.4),
  );
  const group = new T.Group();
  const iron = new T.MeshBasicMaterial({ color: 0x0b0a0d });
  const post = new T.InstancedMesh(
    new T.CylinderGeometry(0.05, 0.08, 5.2, 5).rotateX(Math.PI / 2),
    iron,
    posts.length,
  );
  const arm = new T.InstancedMesh(
    new T.BoxGeometry(1.3, 0.09, 0.09),
    iron,
    posts.length,
  );
  const m = new T.Matrix4(),
    glow = sprites(posts.length);
  for (const [i, [x, y, dx, dy]] of posts.entries()) {
    post.setMatrixAt(i, m.makeTranslation(x, y, ground + 2.6));
    m.makeRotationZ(Math.atan2(dy, dx)).setPosition(
      x + dx * 0.6,
      y + dy * 0.6,
      ground + 5.2,
    );
    arm.setMatrixAt(i, m);
    glow.at.setXYZW(i, x + dx * 1.1, y + dy * 1.1, ground + 5.05, 0.75);
    glow.tint.setXYZ(i, 1.5, 0.86, 0.36);
  }
  const foliage = new T.InstancedMesh(
    crown(),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexShader: `varying vec2 q;varying vec3 n;varying vec3 o;varying float far;void main(){q=uv*2.-1.;vec4 w=instanceMatrix*vec4(position,1.);o=w.xyz;n=normalize(mat3(instanceMatrix)*normal);
 vec4 e=modelViewMatrix*w;far=length(e.xyz);gl_Position=projectionMatrix*e;}`,
      // Each card is a sprig: seven leaves round its stalk.
      fragmentShader: `varying vec2 q;varying vec3 n;varying vec3 o;varying float far;${common}void main(){
 float best=1.,vein=0.;for(int i=0;i<9;i++){float a=float(i)*2.4;vec2 c=vec2(cos(a),sin(a))*(.2+.052*float(i));vec2 d=q-c;vec2 x=vec2(cos(a+.5),sin(a+.5));vec2 l=vec2(dot(d,x),dot(d,vec2(-x.y,x.x)));
  float e=length(l/vec2(.34,.17+.05*l.x));if(e<best){best=e;vein=abs(l.y);}}
 if(best>.98)discard;
 float f=hash(floor(o*3.));vec3 c=mix(vec3(.03,.065,.022),vec3(.075,.1,.03),f)*(.55+.5*smoothstep(0.,.03,vein));
 c*=.45+.75*max(0.,n.z);c+=c*vec3(5.5,3.4,1.2)*pow(max(0.,.7-n.z*.75),2.);gl_FragColor=vec4(haze(c,far),1.);${finish}}`,
    }),
    clear.length,
  );
  const trunk = new T.InstancedMesh(
    new T.CylinderGeometry(0.07, 0.13, 2.7, 7).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x1b130d }),
    clear.length,
  );
  const spin = new T.Matrix4();
  for (const [i, [x, y]] of clear.entries()) {
    const k = 1.35 + 0.7 * rand();
    m.makeScale(k, k, k * 1.12)
      .multiply(spin.makeRotationZ(6 * rand()))
      .setPosition(x, y, ground + 2.7 + 0.55 * k);
    foliage.setMatrixAt(i, m);
    trunk.setMatrixAt(i, m.makeTranslation(x, y, ground + 1.35));
  }
  for (const mesh of [post, arm, foliage, trunk]) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  group.add(glow.mesh);
  return group;
}
// Signs that hang from the nearest corners.
function signs() {
  const group = new T.Group();
  for (const [word, color, x, y, turn] of [
    ["HOTEL", "#ff5a4a", 21.4, 9, 0],
    ["CINE", "#ffd05a", -21.4, -4, 0],
    ["JAZZ", "#5ac8ff", -6, 21.4, 1],
    ["BAR", "#ff6fc0", 7.5, 21.4, 1],
    ["RAMEN", "#ff7a3a", 5, -21.4, 1],
    ["CAFÉ", "#8dffb0", -21.4, 7, 0],
  ] as const) {
    const tall = word.length;
    const map = paint(96, 88 * tall, (c) => {
      c.fillStyle = "#0a0b10";
      c.fillRect(0, 0, 96, 88 * tall);
      c.shadowColor = c.strokeStyle = c.fillStyle = color;
      c.shadowBlur = 14;
      c.lineWidth = 4;
      c.strokeRect(9, 9, 78, 88 * tall - 18);
      c.font = "bold 62px Arial";
      c.textAlign = "center";
      c.textBaseline = "middle";
      for (const [i, letter] of [...word].entries())
        c.fillText(letter, 48, 88 * (i + 0.5) + 4);
    });
    const board = new T.Mesh(
      new T.BoxGeometry(0.12, 1.05, 0.95 * tall),
      new T.MeshBasicMaterial({ map, color: 0xe0e0e0 }),
    );
    // The faces of the box that look along the street carry the word upright.
    const uv = board.geometry.getAttribute("uv");
    for (let i = 0; i < 8; i++) {
      const p = board.geometry.getAttribute("position");
      uv.setXY(
        i,
        0.5 + (p.getY(i) / 1.05) * (p.getX(i) > 0 ? 1 : -1),
        0.5 + p.getZ(i) / (0.95 * tall),
      );
    }
    for (let i = 8; i < 24; i++) uv.setXY(i, 0.01, 0.001);
    board.position.set(x, y, ground + 5.2 + 0.48 * tall);
    board.rotation.z = turn ? 0 : Math.PI / 2;
    group.add(board);
  }
  return group;
}
export function city() {
  const rand = random(2077);
  const group = new T.Group();
  const dome = sky();
  dome.renderOrder = -2;
  group.add(dome, land(), buildings(rand), furniture(rand), signs());
  return group;
}

type Car = { lane: number; at: number; v: number; top: number; long: number };
type Lane = { axis: 0 | 1; line: number; way: 1 | -1 };
const cycle = 26;
// Whether whoever drives along this axis may cross now.
export const green = (axis: 0 | 1, time: number) => {
  const t = (time + (axis ? 0 : cycle / 2)) % cycle;
  return t < cycle / 2 - 3.2;
};
// Cars that keep their distance and stop at the lights, in one step of time.
export function drive(
  cars: readonly Car[],
  lanes: readonly Lane[],
  time: number,
  seconds: number,
) {
  for (const car of cars) {
    const lane = lanes[car.lane];
    if (!lane) continue;
    let room = 1e3;
    for (const other of cars) {
      if (other === car || other.lane !== car.lane) continue;
      const gap =
        ((other.at - car.at + 4 * end) % (2 * end)) -
        (other.long + car.long) / 2;
      room = Math.min(room, gap - 1.6);
    }
    if (!green(lane.axis, time))
      for (const s of streets) {
        const stop = s * lane.way - half - 4.4 - car.long / 2 - car.at;
        // Whoever is already too close goes on.
        if (stop > -0.4 && stop > (car.v * car.v) / 13 - 0.6)
          room = Math.min(room, stop);
      }
    const want = Math.min(car.top, Math.sqrt(2 * 3.4 * Math.max(0, room)));
    car.v += Math.max(-7 * seconds, Math.min(2.4 * seconds, want - car.v)) || 0;
    if (car.v < 0.02 && want < 0.05) car.v = 0;
    car.at += Math.max(0, car.v) * seconds;
    if (car.at > end) car.at -= 2 * end;
  }
}
export function lanes(): Lane[] {
  return ([0, 1] as const).flatMap((axis) =>
    [-66, -14, 14, 66].flatMap((line) =>
      ([1, -1] as const).map((way) => ({ axis, line, way })),
    ),
  );
}
export function fleet(rand: () => number, list = lanes()): Car[] {
  return list.flatMap((l, lane) => {
    const near = Math.abs(l.line) < 20,
      many = near ? 5 : 3;
    // In groups, with a while between them.
    let at = -end + 260 * rand();
    return Array.from({ length: many }, () => {
      at += 9 + 5 * rand() + (rand() < 0.4 ? 50 * rand() : 0);
      const place = ((((at + end) % (2 * end)) + 2 * end) % (2 * end)) - end;
      const bus = rand() < 0.1;
      return {
        lane,
        at: place,
        v: 8,
        top: 8.5 + (bus ? 0 : 3 * rand()),
        long: bus ? 8.6 : 4.3,
      };
    });
  });
}
function body() {
  // Position, and which part each point is: paint, glass, wheel, front, back.
  const parts: [T.BufferGeometry, number][] = [];
  const box = (
    w: number,
    d: number,
    h: number,
    x: number,
    z: number,
    part: number,
    taper = 1,
  ) => {
    const g = new T.BoxGeometry(w, d, h);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++)
      if (p.getZ(i) > 0)
        p.setXY(i, p.getX(i) * taper, p.getY(i) * (0.4 + 0.6 * taper));
    parts.push([g.translate(x, 0, z), part]);
  };
  box(1, 1, 0.5, 0, 0.52, 0, 0.97);
  box(0.56, 0.9, 0.46, -0.04, 0.99, 1, 0.72);
  box(0.4, 0.8, 0.03, -0.04, 1.225, 0, 1);
  for (const x of [-0.31, 0.31]) box(0.15, 1.02, 0.6, x, 0.3, 2);
  for (const y of [-0.34, 0.34]) {
    const front = new T.BoxGeometry(0.02, 0.22, 0.14).translate(0.5, y, 0.6),
      back = new T.BoxGeometry(0.02, 0.24, 0.12).translate(-0.5, y, 0.64);
    parts.push([front, 3], [back, 4]);
  }
  const position: number[] = [],
    normal: number[] = [],
    part: number[] = [];
  for (const [g, k] of parts) {
    const flat = g.toNonIndexed(),
      p = flat.getAttribute("position"),
      n = flat.getAttribute("normal");
    for (let i = 0; i < p.count; i++) {
      position.push(p.getX(i), p.getY(i), p.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      part.push(k);
    }
    flat.dispose();
    g.dispose();
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  g.setAttribute("part", new T.Float32BufferAttribute(part, 1));
  return g;
}
const paints = [
  0xb8bcc4, 0x16181d, 0xe8e6e0, 0x7c1a18, 0x1c3f74, 0xe0a52a, 0x3a4048,
  0x4a7a68,
];
export function traffic() {
  const rand = random(515),
    ways = lanes(),
    cars = fleet(rand, ways);
  const group = new T.Group();
  const shell = new T.InstancedMesh(
    body(),
    new T.ShaderMaterial({
      vertexShader: `attribute float part;varying float k;varying vec3 n;varying vec3 w;varying vec3 c;varying float far;
 void main(){k=part;n=normalize(mat3(instanceMatrix)*normal);vec4 o=instanceMatrix*vec4(position,1.);w=o.xyz;c=instanceColor;vec4 q=modelViewMatrix*o;far=length(q.xyz);gl_Position=projectionMatrix*q;}`,
      fragmentShader: `varying float k;varying vec3 n;varying vec3 w;varying vec3 c;varying float far;${common}
 void main(){vec3 base=k<.5?c:k<1.5?vec3(.03,.04,.06):vec3(.012);
 // Lamp after lamp slides over the paint.
 float a=exp(-pow((fract((abs(n.x)+w.x*step(abs(n.x),2.))/13.)-.5)*13.,2.)*.05),b=exp(-pow((fract(w.y/13.)-.5)*13.,2.)*.05);
 float l=.16+.6*max(a,b)*max(0.,.35+.65*n.z);vec3 o=base*(vec3(1.,.66,.36)*l*1.5+vec3(.2,.14,.24)*max(0.,n.z)*.6);
 if(k>.5&&k<1.5)o+=vec3(.12,.09,.1)*n.z;if(k>2.5)o=k<3.5?vec3(3.,2.8,2.3):vec3(1.9,.08,.05);
 gl_FragColor=vec4(haze(o,far),1.);${finish}}`,
    }),
    cars.length,
  );
  shell.frustumCulled = false;
  // The light of the front on the asphalt.
  const beam = new T.InstancedMesh(
    new T.PlaneGeometry(9, 3.4, 1, 1).translate(4.9, 0, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 u;varying float far;void main(){u=uv;vec4 q=modelViewMatrix*instanceMatrix*vec4(position,1.);far=length(q.xyz);gl_Position=projectionMatrix*q;}`,
      fragmentShader: `varying vec2 u;varying float far;void main(){float x=u.x,y=abs(u.y-.5)*2.;float w=.28+.72*x;float k=smoothstep(w,w*.2,y)*smoothstep(1.,.15,x)*smoothstep(0.,.06,x);
 gl_FragColor=vec4(vec3(1.,.9,.68)*k*.3*exp(-far*far/16000.),1.);${finish}}`,
    }),
    cars.length,
  );
  beam.frustumCulled = false;
  const lights = sprites(cars.length * 2, true);
  const tint = new T.Color();
  for (const [i, car] of cars.entries()) {
    tint.set(paints[Math.floor(rand() * paints.length)] ?? 0);
    if (car.long > 6) tint.set(0xc9632a);
    shell.setColorAt(i, tint);
    lights.tint.setXYZ(2 * i, 1.1, 1, 0.8);
    lights.tint.setXYZ(2 * i + 1, 0.9, 0.05, 0.03);
  }
  // Signals over the nearest crossings.
  const poles: [number, number, 0 | 1][] = [];
  for (const x of [-14, 14])
    for (const y of [-14, 14])
      for (const way of [-1, 1]) {
        poles.push([x + way * (half + 0.6), y + way * (half + 0.6), 0]);
        poles.push([x - way * (half + 0.6), y + way * (half + 0.6), 1]);
      }
  const signals = sprites(poles.length, true);
  group.add(shell, beam, lights.mesh, signals.mesh);
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 0, 1),
    at = new T.Vector3(),
    size = new T.Vector3();
  let time = 0;
  function place() {
    for (const [i, car] of cars.entries()) {
      const lane = ways[car.lane];
      if (!lane) continue;
      const { axis, line, way } = lane,
        // On the right hand side.
        aside = line + (axis ? 1 : -1) * way * half * 0.5;
      const along = car.at * way,
        turn = (axis ? Math.PI / 2 : 0) + (way < 0 ? Math.PI : 0);
      if (axis) at.set(aside, along, ground);
      else at.set(along, aside, ground);
      const big = car.long > 6;
      q.setFromAxisAngle(up, turn);
      m.compose(at, q, size.set(car.long, big ? 2.3 : 1.8, big ? 2.2 : 1.16));
      shell.setMatrixAt(i, m);
      const dx = Math.cos(turn),
        dy = Math.sin(turn),
        l = car.long / 2;
      m.compose(
        at.clone().add(size.set(dx * l, dy * l, 0.05)),
        q,
        size.set(1, 1, 1),
      );
      beam.setMatrixAt(i, m);
      lights.at.setXYZW(
        2 * i,
        at.x + dx * (l + 0.12),
        at.y + dy * (l + 0.12),
        ground + 0.7,
        0.5,
      );
      lights.at.setXYZW(
        2 * i + 1,
        at.x - dx * (l + 0.12),
        at.y - dy * (l + 0.12),
        ground + 0.75,
        car.v < 1 ? 0.55 : 0.34,
      );
    }
    for (const [i, [x, y, axis]] of poles.entries()) {
      signals.at.setXYZW(i, x, y, ground + 3.4, 0.36);
      if (green(axis, time)) signals.tint.setXYZ(i, 0.1, 1.1, 0.5);
      else signals.tint.setXYZ(i, 1.2, 0.08, 0.05);
    }
    shell.instanceMatrix.needsUpdate = beam.instanceMatrix.needsUpdate = true;
    lights.at.needsUpdate = signals.at.needsUpdate = true;
    signals.tint.needsUpdate = true;
  }
  // As if they had been driving for a while.
  for (; time < 20; time += 0.1) drive(cars, ways, time, 0.1);
  place();
  return {
    group,
    update(seconds: number) {
      time += seconds;
      drive(cars, ways, time, seconds);
      place();
    },
  };
}
export type Traffic = ReturnType<typeof traffic>;
