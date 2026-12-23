import * as T from "three";

// Restore the Z buffer as well as the colour, so a falling
// ball can pass behind the lip or below the cloth without a special mask.
export function backdrop(gpu: T.WebGLRenderer) {
  const target = new T.WebGLRenderTarget(1, 1, {
    samples: 4,
    colorSpace: T.SRGBColorSpace,
    internalFormat: "RGBA8",
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  });
  // Store exactly what the screen would show. Halos and shadows blend in the
  // encoded colour there, so a linear copy made every light change each time
  // the camera stopped or moved. Three.js only offers this for XR targets.
  Object.assign(target, { isXRRenderTarget: true });
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: {
        image: { value: target.texture },
        depth: { value: target.depthTexture },
      },
      depthFunc: T.AlwaysDepth,
      vertexShader: `varying vec2 point;
 void main(){point=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `uniform sampler2D image;
 uniform sampler2D depth;
 varying vec2 point;
 void main(){
 gl_FragDepth=texture2D(depth,point).x;
 gl_FragColor=texture2D(image,point);
 }`,
    }),
  );
  const pass = new T.Scene();
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  pass.add(quad);
  let stale = true;
  return {
    invalidate() {
      stale = true;
    },
    draw(
      scene: T.Scene,
      camera: T.Camera,
      stationary: T.Group,
      moving: T.Group,
    ) {
      const background = scene.background;
      if (stale) {
        target.setSize(gpu.domElement.width, gpu.domElement.height);
        moving.visible = false;
        gpu.setRenderTarget(target);
        gpu.render(scene, camera);
        gpu.setRenderTarget(null);
        moving.visible = true;
        stale = false;
      }
      gpu.render(pass, ortho);
      scene.background = null;
      stationary.visible = false;
      gpu.shadowMap.autoUpdate = false;
      gpu.autoClear = false;
      gpu.render(scene, camera);
      gpu.autoClear = true;
      gpu.shadowMap.autoUpdate = true;
      stationary.visible = true;
      scene.background = background;
    },
    dispose() {
      target.depthTexture?.dispose();
      target.dispose();
      quad.geometry.dispose();
      quad.material.dispose();
    },
  };
}
