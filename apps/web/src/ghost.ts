import * as T from "three";

// Lines of help that float at the height of the centre of the balls, from the
// middle of one to the middle of another. They are only light: grey, soft at
// the edges and hidden by whatever is in front of them.
const most = 180,
  sides = 10,
  thick = 0.0052;
type Spot = readonly [number, number, number];

const glass = (color: number, body: number, rim: number) =>
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      tint: { value: new T.Color(color) },
      body: { value: body },
      rim: { value: rim },
    },
    vertexShader: `
      attribute float fade;
      attribute vec3 along;
      varying vec3 side;
      varying vec3 eye;
      varying float strength;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        side = normalMatrix * normal;
        // Seen from any side, also from behind and almost along it, a line is
        // clearest in its middle.
        vec3 way = mat3(modelViewMatrix) * along;
        eye = -p.xyz + way * dot(p.xyz, way);
        strength = fade;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float body;
      uniform float rim;
      varying vec3 side;
      varying vec3 eye;
      varying float strength;
      void main() {
        float facing = abs(dot(normalize(side), normalize(eye)));
        float a = body * smoothstep(0.0, 0.85, facing) + rim * pow(1.0 - facing, 2.2);
        gl_FragColor = vec4(tint, a * strength);
        #include <colorspace_fragment>
      }`,
  });

export function ghostLine(parent: T.Object3D, color: number, opacity = 0.62) {
  const ring = sides + 1,
    place = new Float32Array(most * ring * 3),
    normal = new Float32Array(most * ring * 3),
    along = new Float32Array(most * ring * 3),
    fade = new Float32Array(most * ring);
  const index: number[] = [];
  for (let i = 0; i + 1 < most; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * ring + j,
        b = a + ring;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.BufferAttribute(place, 3));
  shape.setAttribute("normal", new T.BufferAttribute(normal, 3));
  shape.setAttribute("along", new T.BufferAttribute(along, 3));
  shape.setAttribute("fade", new T.BufferAttribute(fade, 1));
  shape.setIndex(index);
  const mesh = new T.Mesh(shape, glass(color, opacity, 0));
  mesh.frustumCulled = false;
  mesh.visible = false;
  parent.add(mesh);
  const ahead = new T.Vector3(),
    across = new T.Vector3(),
    above = new T.Vector3();
  // In table space. `melt` makes the far end vanish little by little.
  return (path: readonly Spot[] | undefined, melt = false) => {
    const points: T.Vector3[] = [];
    for (const [x, y, z] of path ?? []) {
      const p = new T.Vector3(x, z, -y);
      if (points.at(-1)?.distanceTo(p) !== 0) points.push(p);
    }
    points.length = Math.min(most, points.length);
    mesh.visible = points.length > 1;
    if (!mesh.visible) return;
    let at = 0;
    for (const [i, p] of points.entries()) {
      const from = points[i - 1] ?? p,
        to = points[i + 1] ?? p;
      ahead.subVectors(to, from).normalize();
      across.set(-ahead.z, 0, ahead.x);
      if (across.lengthSq() < 1e-8) across.set(1, 0, 0);
      across.normalize();
      above.crossVectors(across, ahead);
      const left = 1 - i / (points.length - 1);
      for (let j = 0; j < ring; j++, at++) {
        const a = (2 * Math.PI * j) / sides,
          c = Math.cos(a),
          s = Math.sin(a);
        for (const [k, axis] of (["x", "y", "z"] as const).entries()) {
          const n = across[axis] * c + above[axis] * s;
          normal[at * 3 + k] = n;
          along[at * 3 + k] = ahead[axis];
          place[at * 3 + k] = p[axis] + n * thick;
        }
        fade[at] = melt ? Math.min(1, left * 1.6) : 1;
      }
    }
    for (const name of ["position", "normal", "along", "fade"])
      shape.getAttribute(name).needsUpdate = true;
    shape.setDrawRange(0, (points.length - 1) * sides * 6);
  };
}
// Where the white will be when it touches the first ball.
export function ghostBall(parent: T.Object3D) {
  const shape = new T.SphereGeometry(1, 40, 24),
    { count } = shape.getAttribute("position");
  shape.setAttribute(
    "along",
    new T.BufferAttribute(new Float32Array(count * 3), 3),
  );
  shape.setAttribute(
    "fade",
    new T.BufferAttribute(new Float32Array(count).fill(1), 1),
  );
  const mesh = new T.Mesh(shape, glass(0xd3dadd, 0.1, 0.6));
  mesh.visible = false;
  parent.add(mesh);
  return (at: Spot | undefined, radius: number) => {
    mesh.visible = !!at;
    if (!at) return;
    mesh.position.set(at[0], at[2], -at[1]);
    mesh.scale.setScalar(radius);
  };
}
