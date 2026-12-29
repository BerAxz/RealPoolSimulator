import { type Power, standard, swing, tank as phases } from "@rps/physics";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { bed } from "../bed.js";
import { noise } from "./glsl.js";
import { type Act, clock, decal, film, smooth } from "./kit.js";
import type { Tools } from "./show.js";

// Half of the length between the ends of the tracks, and of its width.
const long = 0.132,
  wide = 0.074,
  // From the middle of the turret to the mouth of the gun.
  reach = 0.235,
  links = 46;
type Kind = "paint" | "steel" | "rubber";
type Bits = Record<Kind, T.BufferGeometry[]>;
const bits = (): Bits => ({ paint: [], steel: [], rubber: [] });
const box = (
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  turn = 0,
) => new T.BoxGeometry(w, h, d).rotateZ(turn).translate(x, y, z).toNonIndexed();
// Lies along Z unless it is told to look ahead.
const rod = (
  r: number,
  l: number,
  x: number,
  y: number,
  z: number,
  ahead = false,
  top = r,
  sides = 20,
) => {
  const g = new T.CylinderGeometry(top, r, l, sides);
  if (ahead) g.rotateZ(-Math.PI / 2);
  else g.rotateX(Math.PI / 2);
  return g.translate(x, y, z).toNonIndexed();
};
// A plate cut to its outline, with its edges taken off.
const plate = (
  outline: readonly (readonly [number, number])[],
  thick: number,
  bevel: number,
) =>
  new T.ExtrudeGeometry(
    new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y))),
    {
      depth: thick - 2 * bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
      curveSegments: 10,
    },
  ).translate(0, 0, bevel - thick / 2);
// The way of the track round its wheels: a point and its direction.
const wheel = 0.0165,
  ends = [
    [long - 0.018, 0.031, 0.0145],
    [-long + 0.018, 0.031, 0.0145],
  ] as const;
const path = (() => {
  const low = 0.108 - 0.018,
    pts: T.Vector2[] = [];
  const arc = (x: number, y: number, r: number, a: number, b: number) => {
    for (let i = 0; i <= 10; i++) {
      const t = a + ((b - a) * i) / 10;
      pts.push(new T.Vector2(x + r * Math.cos(t), y + r * Math.sin(t)));
    }
  };
  const [front, back] = ends;
  arc(front[0], front[1], front[2] + 0.003, Math.PI / 2, -0.7);
  arc(low - 0.008, wheel + 0.003, wheel + 0.001, -0.7, -Math.PI / 2);
  arc(-low + 0.008, wheel + 0.003, wheel + 0.001, -Math.PI / 2, -2.44);
  arc(back[0], back[1], back[2] + 0.003, -2.44, -1.5 * Math.PI);
  const p = new T.CurvePath<T.Vector2>();
  for (let i = 0; i < pts.length; i++)
    p.add(
      new T.LineCurve(
        pts[i] as T.Vector2,
        pts[(i + 1) % pts.length] as T.Vector2,
      ),
    );
  return p.getSpacedPoints(240);
})();

function hull(b: Bits) {
  // Lower body between the tracks, and the sloped upper one over them.
  b.paint.push(
    plate(
      [
        [-0.118, 0.022],
        [0.1, 0.018],
        [0.128, 0.037],
        [0.112, 0.055],
        [-0.124, 0.055],
      ],
      0.088,
      0.003,
    ),
    plate(
      [
        [-0.13, 0.051],
        [0.118, 0.051],
        [0.076, 0.074],
        [-0.102, 0.077],
        [-0.132, 0.064],
      ],
      0.146,
      0.004,
    ),
    // Fenders with their bent ends.
    ...[-1, 1].flatMap((s) => [
      box(0.236, 0.0025, 0.042, -0.004, 0.0495, s * 0.0595),
      box(0.022, 0.0025, 0.042, 0.1235, 0.0455, s * 0.0595, -0.42),
      box(0.022, 0.0025, 0.042, -0.131, 0.0455, s * 0.0595, 0.42),
      // Skirts, in three plates.
      ...[-0.076, 0, 0.076].map((x) =>
        box(0.0725, 0.02, 0.0022, x, 0.0405, s * 0.0805),
      ),
      // Boxes on the fenders.
      box(0.05, 0.011, 0.02, -0.05, 0.058, s * 0.063),
      box(0.028, 0.009, 0.018, 0.02, 0.057, s * 0.064),
    ]),
    // Driver's hatch, and the deck of the engine.
    rod(0.0155, 0.004, 0, 0, 0)
      .rotateX(Math.PI / 2)
      .translate(0.063, 0.0775, 0.036),
    box(0.052, 0.004, 0.1, -0.082, 0.0785, 0),
  );
  for (let i = 0; i < 7; i++)
    b.steel.push(box(0.0028, 0.0022, 0.084, -0.1 + i * 0.006, 0.0812, 0));
  for (const s of [-1, 1]) {
    // Lamps with their guards, exhausts and the cable along the side.
    b.steel.push(
      rod(0.0062, 0.009, 0.1, 0.0665, s * 0.052, true, 0.0072),
      rod(0.0058, 0.036, -0.136, 0.064, s * 0.034, true),
      rod(0.0016, 0.13, -0.015, 0.0665, s * 0.0745, true),
      rod(0.0034, 0.005, 0.129, 0.034, s * 0.03),
    );
    b.rubber.push(rod(0.0044, 0.002, -0.1545, 0.064, s * 0.034, true));
  }
  // A spare piece of track on the glacis.
  for (let i = -2; i <= 2; i++)
    b.steel.push(
      new T.BoxGeometry(0.014, 0.004, 0.009)
        .rotateZ(-0.5)
        .translate(0.103, 0.0625, i * 0.0105)
        .toNonIndexed(),
    );
}
function turret(b: Bits) {
  // Seen from above: narrower at the front, with a bustle behind.
  const outline = [
    [0.05, 0.024],
    [0.036, 0.043],
    [-0.012, 0.049],
    [-0.058, 0.039],
    [-0.068, 0.02],
  ] as const;
  const ring = [
    ...outline,
    ...outline.map(([x, y]) => [x, -y] as const).reverse(),
  ];
  const body = plate(ring, 0.04, 0.004)
    .rotateX(-Math.PI / 2)
    .translate(0, 0.02, 0);
  // Its walls lean inwards.
  const p = body.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const k = 1 - 0.17 * (p.getY(i) / 0.04);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  body.computeVertexNormals();
  b.paint.push(
    body,
    rod(0.018, 0.011, 0, 0, 0, false, 0.0165)
      .rotateX(-Math.PI / 2)
      .translate(-0.018, 0.0445, 0.017),
    rod(0.0125, 0.003, 0, 0, 0)
      .rotateX(-Math.PI / 2)
      .translate(-0.018, 0.0512, 0.017),
    rod(0.0115, 0.004, 0, 0, 0)
      .rotateX(-Math.PI / 2)
      .translate(-0.016, 0.0415, -0.021),
    // The rack behind, with what the crew carries.
    box(0.018, 0.017, 0.05, -0.074, 0.018, 0),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * Math.PI;
    b.rubber.push(
      box(
        0.004,
        0.0042,
        0.006,
        -0.018 + 0.0168 * Math.cos(a),
        0.0462,
        0.017 + 0.0168 * Math.sin(a),
      ),
    );
  }
  b.steel.push(
    rod(0.0006, 0.12, 0, 0, 0, false, 0.0003, 6)
      .rotateX(-Math.PI / 2)
      .translate(-0.05, 0.1, -0.025),
    // Machine gun of the commander.
    rod(0.0016, 0.05, 0.012, 0.06, 0.02, true),
    box(0.016, 0.005, 0.004, -0.018, 0.06, 0.02),
    rod(0.001, 0.012, 0, 0, 0)
      .rotateX(-Math.PI / 2)
      .translate(-0.012, 0.054, 0.02),
  );
  // Smoke launchers on both cheeks.
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      b.steel.push(
        rod(0.0036, 0.014, 0.018 + i * 0.0085, 0.029, s * 0.045, true),
      );
}
function gun(b: Bits) {
  b.paint.push(
    rod(0.0135, 0.036, 0.045, 0.019, 0),
    new T.CylinderGeometry(0.0068, 0.0125, 0.03, 20)
      .rotateZ(-Math.PI / 2)
      .translate(0.065, 0.019, 0)
      .toNonIndexed(),
    rod(0.0056, 0.125, 0.135, 0.019, 0, true, 0.0046),
    rod(0.0072, 0.024, 0.142, 0.019, 0, true),
  );
  b.steel.push(
    rod(0.0082, 0.011, 0.203, 0.019, 0, true),
    rod(0.0082, 0.009, 0.219, 0.019, 0, true),
    rod(0.0052, 0.03, 0.211, 0.019, 0, true),
  );
  b.rubber.push(rod(0.0043, 0.001, 0.2262, 0.019, 0, true));
}

// Comes down from the ceiling over the white, fires three shells and then the
// white itself. The engine decides what each one breaks and where they go off.
export function tank({
  root,
  smoke,
  sparks,
  speak,
  shake,
  glow,
  flash,
}: Tools): Act {
  const time = { value: 0 };
  const paint = new T.MeshStandardMaterial({
      color: 0x6a7040,
      roughness: 0.74,
      metalness: 0.12,
    }),
    steel = new T.MeshStandardMaterial({
      color: 0x4b4d4b,
      roughness: 0.42,
      metalness: 0.75,
    }),
    rubber = new T.MeshStandardMaterial({ color: 0x101110, roughness: 0.9 });
  // Two greens and a brown laid with a brush, mud below and worn edges.
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 own;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nown=position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 own;${noise}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 float a=fbm(own*19.+3.),b=fbm(own*15.+31.),fine=fbm(own*190.);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.06,.03),smoothstep(.5,.54,a));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.075,.035),smoothstep(.56,.6,b));
 diffuseColor.rgb*=.72+.56*fine;
 float mud=smoothstep(.055,.02,own.y+.02*fine)*step(own.z*own.z,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.12,.075)*(.6+.7*fine),mud*.55);
 float seam=smoothstep(.0009,.0,abs(fract(own.x*21.)-.5)/21.)*.35;diffuseColor.rgb*=1.-seam;`,
      );
  };
  paint.customProgramCacheKey = () => "tank-paint";
  const materials = { paint, steel, rubber };
  const body = new T.Group(),
    tower = new T.Group(),
    cannon = new T.Group();
  const build = (group: T.Group, draw: (b: Bits) => void) => {
    const b = bits();
    draw(b);
    for (const kind of ["paint", "steel", "rubber"] as const) {
      if (!b[kind].length) continue;
      const mesh = new T.Mesh(mergeGeometries(b[kind]), materials[kind]);
      for (const g of b[kind]) g.dispose();
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  };
  build(body, hull);
  build(tower, turret);
  build(cannon, gun);
  tower.position.set(-0.006, 0.0765, 0);
  tower.add(cannon);
  body.add(tower);
  // The crew plays too: an eight ball painted on both sides of the turret.
  const badge = document.createElement("canvas");
  badge.width = badge.height = 128;
  const ink = badge.getContext("2d");
  if (ink) {
    ink.fillStyle = "#101214";
    ink.beginPath();
    ink.arc(64, 64, 62, 0, 7);
    ink.fill();
    ink.fillStyle = "#efe9da";
    ink.beginPath();
    ink.arc(64, 64, 34, 0, 7);
    ink.fill();
    ink.fillStyle = "#101214";
    ink.font = "bold 52px Arial";
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    ink.fillText("8", 64, 68);
  }
  const mark = new T.CanvasTexture(badge);
  mark.colorSpace = T.SRGBColorSpace;
  const emblem = new T.MeshStandardMaterial({
    map: mark,
    roughness: 0.8,
    transparent: true,
    alphaTest: 0.5,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  for (const s of [-1, 1]) {
    const m = new T.Mesh(new T.PlaneGeometry(0.023, 0.023), emblem);
    m.position.set(-0.035, 0.019, s * 0.0425);
    m.rotation.set(s > 0 ? -0.17 : 0.17, s > 0 ? -0.2 : Math.PI + 0.2, 0);
    m.rotation.order = "YXZ";
    tower.add(m);
  }
  // Wheels, and the links of both tracks one by one.
  const lots = (g: T.BufferGeometry, m: T.Material, many: number) => {
    const mesh = new T.InstancedMesh(g, m, many);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    body.add(mesh);
    return mesh;
  };
  const rims: [number, number, number][] = [
    ...[-0.082, -0.049, -0.016, 0.017, 0.05, 0.083].map(
      (x) => [x, wheel + 0.003, wheel] as [number, number, number],
    ),
    ...ends.map(([x, y, r]) => [x, y, r] as [number, number, number]),
  ];
  const disc = mergeGeometries([
    rod(1, 0.02, 0, 0, 0, false, 1, 24).scale(1, 1, 0.6),
    ...Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * 2 * Math.PI;
      return rod(
        0.16,
        0.02,
        0.55 * Math.cos(a),
        0.55 * Math.sin(a),
        0,
        false,
        0.16,
        8,
      );
    }),
    rod(0.26, 0.024, 0, 0, 0, false, 0.26, 12),
  ]);
  const wheels = lots(disc, paint, rims.length * 2);
  const shoe = mergeGeometries([
    box(0.0112, 0.0028, 0.03, 0, 0, 0),
    box(0.0032, 0.0026, 0.028, 0, -0.0024, 0),
    box(0.004, 0.004, 0.003, 0, 0.003, 0),
  ]);
  const track = lots(shoe, steel, links * 2);
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    v = new T.Vector3(),
    o = new T.Vector3(),
    size = new T.Vector3(1, 1, 1),
    side = new T.Vector3(0, 0, 1);
  function roll(left: number, right: number) {
    for (const [s, run] of [
      [-1, left],
      [1, right],
    ] as const) {
      const row = s < 0 ? 0 : 1;
      for (const [i, [x, y, r]] of rims.entries()) {
        q.setFromAxisAngle(side, -run / r);
        m4.compose(v.set(x, y, s * 0.059), q, size.set(r, r, 1));
        wheels.setMatrixAt(row * rims.length + i, m4);
      }
      const around = path.length - 1;
      for (let i = 0; i < links; i++) {
        const at =
          ((((i / links) * around + run * 460) % around) + around) % around;
        const n = Math.floor(at),
          a = path[n] as T.Vector2,
          b = path[(n + 1) % around] as T.Vector2,
          k = at - n;
        q.setFromAxisAngle(side, Math.atan2(b.y - a.y, b.x - a.x) + Math.PI);
        m4.compose(
          v.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, s * 0.0605),
          q,
          size.set(1, 1, 1),
        );
        track.setMatrixAt(row * links + i, m4);
      }
    }
    wheels.instanceMatrix.needsUpdate = track.instanceMatrix.needsUpdate = true;
  }
  roll(0, 0);
  const base = new T.Group();
  base.add(body);
  base.visible = false;
  root.add(base);

  // The parachute and its cords.
  const open = { value: 1 };
  const dome = new T.SphereGeometry(0.34, 48, 14, 0, 2 * Math.PI, 0, 1.25);
  const canopy = new T.Mesh(
    dome,
    film(
      { time, open },
      `uniform float time,open;varying vec3 n;varying vec2 q;void main(){q=uv;float a=uv.x*6.2832;
 float fold=abs(sin(a*7.));vec3 p=position;p.xz*=1.-.07*fold*(1.-uv.y)*1.6;p.y+=.018*fold*(1.-uv.y);
 p+=normal*.008*sin(a*5.+time*9.);p.xz*=.25+.75*open;p.y*=.2+.8*open;
 n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      `uniform float open;varying vec3 n;varying vec2 q;void main(){float gore=step(.5,fract(q.x*7.));
 vec3 c=mix(vec3(.72,.68,.56),vec3(.55,.1,.07),gore);float seam=smoothstep(.06,.0,abs(fract(q.x*14.)-.5)-.44);
 float l=.35+.65*abs(n.y)+.15*n.x;c*=l*(.8+.2*seam)*.62;float a=smoothstep(.0,.35,open);gl_FragColor=vec4(c*a,a);}`,
      { side: T.DoubleSide, depthWrite: true },
    ),
  );
  canopy.renderOrder = 5;
  const cord: number[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 2 * Math.PI;
    cord.push(
      0.32 * Math.cos(a),
      0.1,
      0.32 * Math.sin(a),
      0.05 * Math.sign(Math.cos(a)),
      -0.42,
      0.035 * Math.sign(Math.sin(a)),
    );
  }
  const cords = new T.LineSegments(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(cord, 3),
    ),
    new T.LineBasicMaterial({ color: 0x8d8773 }),
  );
  const chute = new T.Group();
  chute.add(canopy, cords);
  chute.visible = false;
  root.add(chute);

  // Shells in the air, the flame at the mouth and what the blasts leave.
  const shell = new T.InstancedMesh(
    new T.CapsuleGeometry(0.006, 0.05, 4, 10).rotateZ(Math.PI / 2),
    new T.MeshBasicMaterial({ color: new T.Color(3, 1.5, 0.5) }),
    phases.shells,
  );
  shell.frustumCulled = false;
  root.add(shell);
  const heat = { value: 0 };
  const flame = new T.Mesh(
    new T.PlaneGeometry(0.34, 0.15).translate(0.15, 0, 0),
    film(
      { time, burst: heat },
      `varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      `uniform float time,burst;varying vec2 p;void main(){float x=p.x,y=abs(p.y-.5)*2.;
 float n=fbm(vec3(x*5.-time*30.,y*4.,time*17.));float w=.75*sqrt(x)*(1.-x)*2.2;
 float k=smoothstep(w,w*.15,y+(n-.5)*.5)*smoothstep(1.,.25,x+(1.-burst)*.5)*burst;
 gl_FragColor=vec4(vec3(3.2,1.7,.6)*k+vec3(1.4)*k*k*k,k*.2);}`,
      { side: T.DoubleSide, blending: T.AdditiveBlending },
    ),
  );
  const cross = flame.clone();
  cross.rotation.x = Math.PI / 2;
  flame.position.set(0.225, 0.019, 0);
  cross.position.copy(flame.position);
  flame.visible = cross.visible = false;
  cannon.add(flame, cross);
  const scorch = Array.from({ length: phases.shells }, (_, i) => {
    const hot = { value: 0 },
      left = { value: 0 };
    const mesh = decal(
      { hot, left },
      `uniform float hot,left;void main(){float r=length(p),a=atan(p.y,p.x);float n=fbm(vec3(p*4.,${i}.));
 float ray=fbm(vec3(cos(a)*7.,sin(a)*7.,${i + 5}.));float k=smoothstep(1.,.12,r+(n-.5)*.7+(ray-.5)*.7*r);
 float ember=smoothstep(.62,.74,fbm(vec3(p*11.,2.)))*smoothstep(.55,.1,r)*hot;
 gl_FragColor=vec4(vec3(2.4,.6,.1)*ember*left,k*.88*left);}`,
      0.42,
    );
    root.add(mesh);
    return { mesh, hot, left };
  });

  // The mine left for whoever comes next.
  const mine = new T.Group();
  {
    const b = bits();
    b.steel.push(
      new T.CylinderGeometry(0.026, 0.03, 0.008, 28)
        .translate(0, 0.004, 0)
        .toNonIndexed(),
      new T.CylinderGeometry(0.011, 0.013, 0.005, 20)
        .translate(0, 0.0105, 0)
        .toNonIndexed(),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * 2 * Math.PI;
        return box(
          0.006,
          0.0045,
          0.004,
          0.0245 * Math.cos(a),
          0.0085,
          0.0245 * Math.sin(a),
        );
      }),
    );
    const plateOf = new T.Mesh(mergeGeometries(b.steel), steel);
    plateOf.castShadow = true;
    mine.add(plateOf);
  }
  const eye = new T.MeshBasicMaterial({ color: 0xff2a14 });
  const led = new T.Mesh(new T.SphereGeometry(0.0042, 12, 8), eye);
  led.position.y = 0.0135;
  mine.add(led);
  mine.visible = false;
  root.add(mine);

  const moment = clock();
  let aim = 0,
    // Where it stands: how far off the cloth, and how much it leans.
    lift = 0,
    pitch = 0,
    bank = 0,
    kick = 0,
    rock = 0,
    turned = 0,
    fired = false,
    gone = true,
    leaving = 0,
    out = false,
    playing = false,
    asked = false,
    kept = 0,
    fallen = 9;
  const at = new T.Vector3(),
    blown = new Set<number>(),
    mouth = new T.Vector3();
  function stand(power: Power) {
    const { table } = bed;
    at.set(power.at[0], 0, -power.at[1]);
    aim = Math.atan2(power.v[1], power.v[0]);
    // On the cushion where it does not fit on the cloth.
    const high = (f: number, s: number) => {
      const x = power.at[0] + f * Math.cos(aim) - s * Math.sin(aim),
        y = power.at[1] + f * Math.sin(aim) + s * Math.cos(aim);
      return Math.abs(x) > table.halfLength || Math.abs(y) > table.halfWidth
        ? table.railTop
        : 0;
    };
    const fl = high(0.1, wide),
      fr = high(0.1, -wide),
      bl = high(-0.1, wide),
      br = high(-0.1, -wide);
    lift = (fl + fr + bl + br) / 4;
    pitch = Math.atan2(fl + fr - bl - br, 4 * 0.1);
    bank = Math.atan2(fr + br - fl - bl, 4 * wide);
    lift = Math.max(lift, Math.max(fl, fr, bl, br) * 0.62);
  }
  function ring(
    x: number,
    z: number,
    many: number,
    strong: number,
    tint: number,
  ) {
    for (let i = 0; i < many; i++) {
      const a = (i / many) * 2 * Math.PI + Math.random() * 0.4;
      smoke.add({
        at: v.set(x + 0.07 * Math.cos(a), 0.02, z + 0.07 * Math.sin(a)),
        v: o.set(strong * Math.cos(a), 0.12, strong * Math.sin(a)),
        size: 0.03,
        grow: 0.13,
        life: 0.9 + 0.5 * Math.random(),
        fire: 0,
        color: tint,
      });
    }
  }
  function boom(x: number, z: number, strong = 1) {
    speak("boom", 0, x, -z);
    shake(0.95 * strong);
    flash(0.28 * strong);
    for (let i = 0; i < 11; i++) {
      o.randomDirection().multiplyScalar(0.55 * strong);
      smoke.add({
        at: v.set(x + 0.03 * o.x, 0.05, z + 0.03 * o.z),
        v: o.setY(0.35 + 0.7 * Math.random()),
        size: 0.045,
        grow: 0.13 + 0.07 * Math.random(),
        life: 0.3 + 0.25 * Math.random(),
        fire: 1,
      });
    }
    for (let i = 0; i < 9; i++) {
      o.randomDirection().multiplyScalar(0.4);
      smoke.add({
        at: v.set(x + 0.05 * o.x, 0.07, z + 0.05 * o.z),
        v: o.setY(0.25 + 0.55 * Math.random()),
        size: 0.05,
        grow: 0.24,
        life: 1.5 + 0.9 * Math.random(),
        fire: 0,
        color: 0x4a4540,
        drag: 2,
      });
    }
    for (let i = 0; i < 42; i++)
      sparks.add(
        v.set(x, 0.03, z),
        o
          .randomDirection()
          .multiplyScalar(1.7 + 1.4 * Math.random())
          .setY(0.6 + 2.6 * Math.random()),
        i % 3 ? 0xffa040 : 0xfff0b8,
        0.0026,
        0.8,
      );
  }
  function shot(big: boolean) {
    const p = body.localToWorld(mouth.set(reach - 0.006, 0.0955, 0));
    root.worldToLocal(p);
    const dir = o
      .set(1, 0.03, 0)
      .applyQuaternion(tower.getWorldQuaternion(new T.Quaternion()))
      .clone();
    speak("cannon", 0, p.x, -p.z);
    kick = big ? 1.25 : 1;
    rock = 1;
    heat.value = 1.15;
    shake(big ? 1 : 0.75);
    flash(big ? 0.4 : 0.22);
    for (let i = 0; i < 12; i++)
      smoke.add({
        at: p,
        v: v
          .copy(dir)
          .multiplyScalar(0.4 + 1.7 * Math.random())
          .add(o.randomDirection().multiplyScalar(0.28)),
        size: 0.025,
        grow: 0.13,
        life: 0.7 + 0.6 * Math.random(),
        fire: i < 2 ? 1 : 0,
        color: 0xb9b2a4,
        drag: 4,
      });
    for (let i = 0; i < 18; i++)
      sparks.add(
        p,
        v
          .copy(dir)
          .multiplyScalar(2 + 2 * Math.random())
          .add(o.randomDirection().multiplyScalar(0.7)),
        0xffc060,
        0.002,
        0.35,
      );
    // The case that the gun throws out.
    sparks.add(
      v.copy(at).setY(lift + 0.13),
      o.set(-0.3 * dir.x + 0.4 * dir.z, 1.3, -0.3 * dir.z - 0.4 * dir.x),
      0xd9a441,
      0.005,
      1.1,
    );
  }
  function screen() {
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * 2 * Math.PI,
        r = 0.13 * Math.sqrt(Math.random());
      smoke.add({
        at: v.set(
          at.x + r * Math.cos(a),
          lift + 0.02 + 0.1 * Math.random(),
          at.z + r * Math.sin(a),
        ),
        v: o.set(
          0.18 * Math.cos(a),
          0.1 + 0.16 * Math.random(),
          0.18 * Math.sin(a),
        ),
        size: 0.08,
        grow: 0.2,
        life: 1.3 + 0.8 * Math.random(),
        fire: 0,
        color: 0xc9c6bd,
        drag: 2.2,
      });
    }
  }
  function pose(age: number, seconds: number) {
    const down = Math.min(1, age / phases.land);
    // It brakes a little before the floor, then sits on its springs.
    const high = 1.15 * (1 - down) ** 1.25,
      since = age - phases.land,
      bounce =
        since > 0 ? -0.012 * Math.exp(-since * 7) * Math.sin(since * 26) : 0;
    const swayed = (1 - down) * 0.16 * Math.sin(age * 5.2);
    // It lands askew and turns on the spot towards the line.
    const askew =
      0.62 * (1 - smooth(age, phases.land + 0.3, phases.first - 0.25));
    roll(-(turned - askew) * wide, (turned - askew) * wide);
    base.position.copy(at).setY(lift * smooth(down, 0.9, 1) + high + bounce);
    base.rotation.set(0, aim + askew, 0);
    const shiver = since > 0 ? 0.0011 * Math.sin(age * 71) : 0;
    body.rotation.set(
      bank * down + swayed * 0.6,
      0,
      pitch * down + swayed + 0.05 * rock * Math.exp(-kick * 0.2) + shiver,
    );
    kick *= Math.exp(-seconds * 7);
    rock *= Math.exp(-seconds * 6);
    heat.value *= Math.exp(-seconds * 13);
    flame.visible = cross.visible = heat.value > 0.03;
    cannon.position.x = -0.034 * Math.min(1, kick);
    chute.visible = fallen < 1.1;
    if (chute.visible) {
      if (since > 0) fallen += seconds;
      open.value = 1 - smooth(fallen, 0.05, 0.9);
      chute.position
        .copy(at)
        .setY(high + lift + 0.6 - 0.42 * smooth(fallen, 0, 0.9))
        .add(o.set(0.45 * fallen * fallen, 0, 0.3 * fallen * fallen));
      chute.rotation.set(swayed * 0.5 + fallen * 0.7, aim, swayed);
      cords.visible = fallen <= 0;
    }
    base.visible = out;
  }
  const none = new T.Matrix4().makeScale(0, 0, 0);
  function clean() {
    for (let i = 0; i < phases.shells; i++) shell.setMatrixAt(i, none);
    shell.instanceMatrix.needsUpdate = true;
  }
  clean();
  function last(x: number, z: number) {
    fired = true;
    tower.rotation.y = 0;
    speak("charge", 0, x, -z);
  }
  return {
    begin() {
      moment.reset();
      blown.clear();
      clean();
      playing = out = true;
      fired = gone = false;
      leaving = 0;
      kick = rock = heat.value = kept = fallen = 0;
      turned = 0.62;
      tower.rotation.y = 0;
      mine.visible = false;
      for (const s of scorch) s.left.value = 0;
    },
    update(power, age, white, seconds) {
      time.value = age;
      if (moment.fresh) {
        stand(power);
        speak("swipe", 0, at.x, -at.z);
        speak("engine", 0, at.x, -at.z);
      }
      if (moment.passed(age, phases.land)) {
        speak("slam", 0, at.x, -at.z);
        shake(1);
        ring(at.x, at.z, 20, 0.85, 0xb7ad97);
      }
      // The turret looks for each line a moment before it fires.
      let want = 0;
      for (let n = 0; n < phases.shells; n++) {
        const t = phases.first + n * phases.every;
        if (age > t - 0.55) want = swing(n);
      }
      if (age > phases.first + (phases.shells - 1) * phases.every + 0.35)
        want = 0;
      tower.rotation.y +=
        (want - tower.rotation.y) * (1 - Math.exp(-seconds * 9));
      pose(age, seconds);
      base.updateWorldMatrix(true, true);
      // The engine breathes through its exhausts.
      if (age > phases.land && Math.random() < seconds * 13) {
        body.localToWorld(
          v.set(-0.155, 0.066, Math.random() < 0.5 ? 0.034 : -0.034),
        );
        root.worldToLocal(v);
        smoke.add({
          at: v,
          v: o.set(-0.16 * Math.cos(aim), 0.1, 0.16 * Math.sin(aim)),
          size: 0.008,
          grow: 0.045,
          life: 0.8,
          fire: 0,
          color: 0x5b5853,
        });
      }
      for (const [i, m] of power.marks.entries()) {
        const from = m.age / standard.hz;
        if (moment.passed(age, from)) {
          tower.rotation.y = swing(i);
          base.updateWorldMatrix(true, true);
          shot(false);
        }
        const ends = m.hole < 0 ? Infinity : m.hole / standard.hz,
          x = m.x,
          z = -m.y;
        if (age >= from && age < ends) {
          m4.makeRotationY(m.yaw).setPosition(
            v.set(x, 0.045 + 0.03 * Math.exp(-(age - from) * 12), z),
          );
          shell.setMatrixAt(i, m4);
          smoke.add({
            at: v,
            v: o.set(0, 0.03, 0),
            size: 0.008,
            grow: 0.03,
            life: 0.5,
            fire: 0,
            color: 0xa9a39a,
          });
          glow(v, 0xffa040, 1.6, 0.05);
        } else shell.setMatrixAt(i, none);
        if (age >= ends && !blown.has(i)) {
          blown.add(i);
          boom(x, z);
          const s = scorch[i];
          if (s) {
            s.mesh.position.x = x;
            s.mesh.position.z = z;
            s.mesh.rotation.z = Math.random() * 6;
            s.left.value = s.hot.value = 1;
            s.mesh.visible = true;
          }
        }
        if (age - ends > 0 && age - ends < 0.3)
          glow(v.set(x, 0, z), 0xff8a35, 7 * (1 - (age - ends) / 0.3), 0.18);
      }
      shell.instanceMatrix.needsUpdate = true;
      const end = power.end === null ? Infinity : power.end / standard.hz;
      if (
        age > phases.first + (phases.shells - 1) * phases.every + 0.35 &&
        !fired
      )
        last(at.x, at.z);
      if (moment.passed(age, end)) {
        shot(true);
        gone = true;
      }
      if (heat.value > 0.2)
        glow(
          root.worldToLocal(body.localToWorld(v.set(reach + 0.06, 0.095, 0))),
          0xffb050,
          6 * heat.value,
          0.05,
        );
      // Inside, until it leaves by the mouth of the gun.
      if (
        base.position.y < lift + 0.05 &&
        Math.hypot(white.position.x - at.x, white.position.z - at.z) < reach
      )
        white.visible = false;
      moment.keep(age);
    },
    linger(t) {
      if (playing) return;
      asked = t.hole >= 0;
      mine.position.set(t.x, 0, -t.y);
    },
    struck(where) {
      boom(where.x, where.z, 0.8);
      ring(where.x, where.z, 14, 0.7, 0x8d857a);
      mine.visible = false;
      kept = 0;
    },
    rest(seconds) {
      time.value += seconds;
      let marked = false;
      for (const s of scorch) {
        s.hot.value *= Math.exp(-seconds * 1.1);
        if (!playing) s.left.value -= seconds / 9;
        s.mesh.visible = s.left.value > 0.01;
        marked ||= s.mesh.visible;
      }
      if (playing) return true;
      if (out) {
        // Behind its own smoke it goes back to where it came from.
        if (!leaving) screen();
        leaving += seconds;
        if (leaving > 0.55) out = false;
        pose(99, seconds);
      }
      kept += (Number(asked) - kept) * (1 - Math.exp(-seconds * 6));
      asked = false;
      mine.visible = kept > 0.05;
      if (mine.visible) {
        mine.scale.setScalar(kept);
        eye.color.setRGB(
          time.value % 0.9 < 0.16 ? 3 : 0.35,
          time.value % 0.9 < 0.16 ? 0.35 : 0.03,
          0.03,
        );
      }
      return out || marked || mine.visible;
    },
    stop() {
      // Few frames may leave none for the moment in which the white goes out.
      if (playing && !moment.fresh && !gone) shot(true);
      gone = true;
      playing = false;
      clean();
    },
    warm() {
      out = true;
      pose(phases.land * 0.5, 0);
      chute.visible = mine.visible = flame.visible = cross.visible = true;
      for (const s of scorch) s.mesh.visible = true;
      return () => {
        out = base.visible = chute.visible = mine.visible = false;
        flame.visible = cross.visible = false;
        for (const s of scorch) s.mesh.visible = false;
      };
    },
    dispose() {
      root.traverse((x) => {
        if (!(x instanceof T.Mesh || x instanceof T.LineSegments)) return;
        x.geometry.dispose();
        (x.material as T.Material).dispose();
      });
      mark.dispose();
    },
  };
}
