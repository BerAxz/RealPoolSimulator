// The ball of the front page. It waits beside the option that is pointed at,
// takes its number and its colour, and when one is chosen the cue sends it
// rolling over the letters. Decoration only: it never touches the simulation,
// and reduced motion skips the shot.
type Turn = readonly number[];
const pace = { back: 170, hit: 240, end: 800 };

const vertex =
  "attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}";
// A lit sphere, without geometry: the number is painted around its pole.
const fragment = `precision highp float;
varying vec2 v;uniform mat3 turn;uniform vec3 tint;uniform sampler2D number;uniform float px;
void main(){
 vec2 q=v*1.02;float d=length(q);if(d>1.)discard;
 vec3 n=vec3(q,sqrt(max(0.,1.-d*d))),p=n*turn,c=tint;
 float spot=smoothstep(.40+px,.40-px,length(p.xy))*step(0.,p.z);
 c=mix(c,texture2D(number,p.xy/.8*vec2(.5,-.5)+.5).rgb,spot);
 float wrap=.5+.5*dot(n,normalize(vec3(-.45,.75,.62)));
 vec3 o=c*(.24+.84*pow(wrap,1.5));
 vec2 e=q-vec2(-.40,.73);e=vec2(e.x*.87+e.y*.49,-e.x*.49+e.y*.87);
 o=mix(o,vec3(1.,.98,.94),.8-.8*smoothstep(.55,1.05,length(e/vec2(.25,.095))));
 float f=pow(1.-n.z,3.);o+=c*f*.25*(.4+.6*wrap)+f*.05;
 o*=1.-.35*smoothstep(.2,1.,-n.y);
 gl_FragColor=vec4(o,smoothstep(1.,1.-px*2.5,d));
}`;

function times(a: Turn, b: Turn): number[] {
  const at = (m: Turn, i: number) => m[i] ?? 0;
  return Array.from({ length: 9 }, (_, i) => {
    const row = 3 * Math.floor(i / 3),
      column = i % 3;
    return (
      at(a, row) * at(b, column) +
      at(a, row + 1) * at(b, 3 + column) +
      at(a, row + 2) * at(b, 6 + column)
    );
  });
}
const aboutX = (a: number): Turn => [
  1,
  0,
  0,
  0,
  Math.cos(a),
  -Math.sin(a),
  0,
  Math.sin(a),
  Math.cos(a),
];
const aboutY = (a: number): Turn => [
  Math.cos(a),
  0,
  Math.sin(a),
  0,
  1,
  0,
  -Math.sin(a),
  0,
  Math.cos(a),
];
const aboutZ = (a: number): Turn => [
  Math.cos(a),
  -Math.sin(a),
  0,
  Math.sin(a),
  Math.cos(a),
  0,
  0,
  0,
  1,
];
const channels = (hex: string) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);

function painter(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: false });
  const program = gl?.createProgram();
  if (!gl || !program) return;
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const part = gl.createShader(kind);
    if (!part) return;
    gl.shaderSource(part, source);
    gl.compileShader(part);
    gl.attachShader(program, part);
  }
  gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const turn = gl.getUniformLocation(program, "turn"),
    tint = gl.getUniformLocation(program, "tint"),
    px = gl.getUniformLocation(program, "px");
  const disc = document.createElement("canvas"),
    pen = disc.getContext("2d");
  disc.width = disc.height = 256;
  return {
    number(text: string) {
      if (!pen) return;
      pen.fillStyle = "#fff8e8";
      pen.fillRect(0, 0, 256, 256);
      pen.fillStyle = "#121212";
      pen.font = "800 150px Archivo, Arial, sans-serif";
      pen.textAlign = "center";
      const box = pen.measureText(text);
      pen.fillText(
        text,
        128,
        128 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2,
      );
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, disc);
    },
    draw(m: Turn, color: number[], size: number) {
      const at = (i: number) => m[i] ?? 0;
      gl.viewport(0, 0, size, size);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3fv(tint, color);
      gl.uniform1f(px, 2 / size);
      gl.uniformMatrix3fv(
        turn,
        false,
        [0, 3, 6, 1, 4, 7, 2, 5, 8].map((i) => at(i)),
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

export function orb(
  list: HTMLElement,
  knock: (speed: number) => void,
  calm: () => boolean,
) {
  const canvas = document.createElement("canvas"),
    stick = document.createElement("i");
  canvas.id = "orb";
  stick.id = "orbStick";
  canvas.ariaHidden = stick.ariaHidden = "true";
  list.append(canvas, stick);
  const brush = painter(canvas);
  let chosen: HTMLElement | undefined,
    text = "",
    color = [1, 1, 1],
    before = color,
    drawn = "",
    started = 0,
    spin = 0,
    frame = 0,
    shooting = 0,
    bumped: HTMLElement[] = [];

  // A new number comes round from behind, and the colour changes with it.
  function paint(now: number) {
    frame = 0;
    const size = Math.round(
      canvas.clientWidth * Math.min(2, window.devicePixelRatio),
    );
    if (!size || !brush) return;
    const k = calm() ? 1 : Math.min(1, (now - started) / 700),
      e = 1 - (1 - k) ** 3,
      mix = Math.max(0, Math.min(1, (e - 0.3) / 0.4));
    if (canvas.width !== size) canvas.width = canvas.height = size;
    if (e >= 0.5 && drawn !== text) {
      brush.number(text);
      drawn = text;
    }
    brush.draw(
      times(
        times(aboutZ(-0.12), aboutY(spin - 0.34)),
        aboutX(e * 2 * Math.PI - 0.16),
      ),
      color.map((to, i) => {
        const from = before[i] ?? to;
        return (from + (to - from) * mix) ** 1.15;
      }),
      size,
    );
    if (k < 1 && !shooting) frame = requestAnimationFrame(paint);
  }
  const repaint = () => {
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const middle = (button: HTMLElement) => {
    const box = button.getBoundingClientRect();
    return box.top + box.height / 2 - list.getBoundingClientRect().top;
  };
  function place() {
    if (shooting || !chosen?.offsetParent) return;
    canvas.style.top = `${middle(chosen)}px`;
    repaint();
  }
  function point(button: HTMLElement) {
    if (shooting) return;
    if (button !== chosen) {
      const ball = button.querySelector("em");
      chosen?.classList.remove("aimed");
      button.classList.add("aimed");
      chosen = button;
      before = color;
      color = channels(ball?.style.getPropertyValue("--ball").trim() ?? "");
      if (!text) before = color;
      text = ball?.textContent ?? "";
      started = performance.now();
      canvas.style.setProperty(
        "--ball",
        ball?.style.getPropertyValue("--ball") ?? "",
      );
    }
    place();
  }
  function clear() {
    cancelAnimationFrame(shooting);
    shooting = 0;
    spin = 0;
    list.classList.remove("struck");
    canvas.style.transform = stick.style.transform = "";
    for (const node of bumped) node.classList.remove("bumped");
    bumped = [];
  }
  new ResizeObserver(place).observe(list);
  // The number is drawn with the letter of the menu as soon as it arrives.
  document.fonts.load("800 150px Archivo").then(() => {
    drawn = "";
    repaint();
  }, repaint);
  if (!brush) canvas.classList.add("plain");

  function shoot(button: HTMLElement, done: () => void) {
    if (shooting) return;
    point(button);
    if (calm()) return done();
    // Everything is measured once. Then only transforms change.
    const size = canvas.clientWidth,
      edge = list.getBoundingClientRect().left,
      start = canvas.offsetLeft + size,
      y = middle(button),
      letters = [...list.querySelectorAll<HTMLElement>(".letter")]
        .map((node) => ({ node, box: node.getBoundingClientRect() }))
        .filter(
          ({ box }) =>
            Math.abs(
              box.top + box.height / 2 - list.getBoundingClientRect().top - y,
            ) < 14,
        )
        .map(({ node, box }) => ({ node, x: box.left - edge })),
      last = Math.max(start, ...letters.map(({ x }) => x)),
      travel = last - start + size * 2.2;
    canvas.style.top = stick.style.top = `${y}px`;
    stick.style.left = `${canvas.offsetLeft - 8}px`;
    list.classList.add("struck");
    let before = performance.now(),
      t = 0,
      next = 0,
      struck = false;
    const step = (now: number) => {
      // A slow frame shortens the step, so the shot never plays unseen.
      t += Math.min(80, Math.max(0, now - before));
      before = now;
      const back = Math.min(1, t / pace.back),
        on = Math.max(0, Math.min(1, (t - pace.back) / (pace.hit - pace.back)));
      stick.style.transform = `translateX(${54 * on * on - 46 * back * (2 - back)}px)`;
      if (t >= pace.hit) {
        if (!struck) knock(3);
        struck = true;
        const k = Math.min(1, (t - pace.hit) / (pace.end - pace.hit)),
          x = travel * k * (1.35 - 0.35 * k);
        canvas.style.transform = `translateX(${x}px)`;
        // It rolls without slipping.
        spin = (2 * x) / size;
        paint(now);
        for (
          let letter = letters[next];
          letter && start + x > letter.x;
          letter = letters[++next]
        ) {
          letter.node.classList.add("bumped");
          bumped.push(letter.node);
        }
      }
      if (t < pace.end) {
        shooting = requestAnimationFrame(step);
        return;
      }
      clear();
      place();
      done();
    };
    shooting = requestAnimationFrame(step);
  }
  return {
    point,
    shoot,
    clear,
    get shooting() {
      return !!shooting;
    },
    bind(button: HTMLElement) {
      const label = button.querySelector("b"),
        name = label?.textContent ?? "";
      button.ariaLabel = name;
      label?.replaceChildren(
        ...[...name].map((c) => {
          const letter = document.createElement("span");
          letter.className = "letter";
          letter.textContent = c;
          return letter;
        }),
      );
      button.onpointerenter = button.onfocus = () => point(button);
    },
  };
}
