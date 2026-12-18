import fragment from './earth.frag?raw';
import { DEG, project, type Point } from './geometry';

const vertex = `#version 300 es
out vec2 screen;
void main(){
  screen = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(screen, 0., 1.);
}`;

interface Renderer {
  draw(view: Point, sun: Point, size: number, moving: boolean): void;
  dispose(): void;
}

export async function loadTextures() {
  return Promise.all(['day', 'lights', 'clouds'].map(async file => {
    const image = new Image();
    image.src = import.meta.env.BASE_URL + 'earth/' + file + '.jpg';
    await image.decode();
    return image;
  }));
}

function resized(image: HTMLImageElement, width: number) {
  const map = document.createElement('canvas');
  map.width = width;
  map.height = width / 2;
  const ctx = map.getContext('2d')!;
  ctx.drawImage(image, 0, 0, width, width / 2);
  return ctx;
}

export function renderer(canvas: HTMLCanvasElement, images: HTMLImageElement[]): Renderer {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: true });
  if (!gl) return softwareRenderer(canvas, images);
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader) ?? '');
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program) ?? '');
  gl.useProgram(program);
  const maxWidth = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const textures = images.map((image, i) => {
    const map = image.width > maxWidth ? resized(image, maxWidth).canvas : image;
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(program, ['surface','lights','clouds'][i]), i);
    return tex;
  });
  const viewLocation = gl.getUniformLocation(program, 'view');
  const sunLocation = gl.getUniformLocation(program, 'sun');
  const pixel = gl.getUniformLocation(program, 'pixel');
  return {
    draw(view, sun, size, moving) {
      const width = Math.min(moving ? 1100 : 2400, Math.round(size * Math.max(1.5, devicePixelRatio)));
      if (canvas.width !== width) canvas.width = canvas.height = width;
      const { x, y, z } = project(sun, view);
      gl.viewport(0, 0, width, width);
      gl.uniform2f(viewLocation, view.lon * DEG, view.lat * DEG);
      gl.uniform3f(sunLocation, x, y, z);
      gl.uniform1f(pixel, 1.16 / width);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      textures.forEach(tex => gl.deleteTexture(tex));
      gl.deleteProgram(program);
    },
  };
}

// Low-power fallback for browsers without WebGL. Sample the same spherical
// surface and sun direction at a smaller resolution during pointer motion.
function softwareRenderer(canvas: HTMLCanvasElement, images: HTMLImageElement[]): Renderer {
  const ctx = canvas.getContext('2d')!;
  const width = 2048;
  const [surface, lights, clouds] = images.map(img =>
    resized(img, width).getImageData(0, 0, width, width / 2).data);
  return {
    draw(view, sun, size, moving) {
      const n = Math.min(moving ? 384 : 1200, Math.round(size * devicePixelRatio));
      canvas.width = canvas.height = n;
      const result = ctx.createImageData(n, n);
      const data = result.data;
      const dir = project(sun, view);
      const tilt = view.lat * DEG;
      const c = Math.cos(tilt), s = Math.sin(tilt);
      for (let row = 0; row < n; row++) {
        const y = (1 - 2 * row / n) * 1.16;
        for (let col = 0; col < n; col++) {
          const x = (2 * col / n - 1) * 1.16;
          const zz = 1 - x * x - y * y;
          if (zz < 0) continue;
          const z = Math.sqrt(zz);
          const lon = Math.atan2(x, z * c - y * s) + view.lon * DEG;
          const u = Math.floor(width * (1.5 + lon / (2 * Math.PI))) % width;
          const v = Math.floor(width * (.25 - Math.asin(y * c + z * s) / (2 * Math.PI)));
          const k = (v * width + u) * 4, p = (row * n + col) * 4;
          const solar = x * dir.x + y * dir.y + z * dir.z;
          const day = Math.min(1, Math.max(0, 4 * solar + .5));
          const illum = .14 + day * (.32 + .5 * Math.max(0, solar));
          const light = lights[k] * (1 - .9 * day);
          const haze = (1 - z) ** 2 * 175;
          const cloud = clouds[k] * (.08 + day * .44);
          data[p] = surface[k] * illum * .68 + cloud * .7 + light + haze * .2;
          data[p + 1] = surface[k + 1] * illum + cloud * .9 + light * .75 + haze * .55 + 5;
          data[p + 2] = surface[k + 2] * illum + cloud + light * .4 + haze + 25;
          data[p + 3] = 255;
        }
      }
      ctx.putImageData(result, 0, 0);
    },
    dispose() {},
  };
}
