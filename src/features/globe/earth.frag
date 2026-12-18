#version 300 es
precision highp float;
in vec2 screen;
out vec4 color;
uniform sampler2D surface;
uniform sampler2D lights;
uniform sampler2D clouds;
uniform vec3 sun;
uniform vec2 view;
uniform float pixel;

const float PI = 3.14159265359;
void main() {
  // Orthographic ray / unit sphere intersection, nearest surface only.
  vec2 p = screen * 1.16;
  float r = length(p);
  if (r > 1.155) discard;
  float z = sqrt(max(0., 1. - dot(p, p)));
  vec3 normal = vec3(p, z);
  float cosine = dot(normal, sun);
  float glow = 0.36 + 0.64 * smoothstep(-0.7, 0.5, cosine);
  float density = max(0., r - 1.);
  vec3 blue = vec3(0.09, 0.42, 1.);
  vec3 halo = blue * (0.78 * exp(-density * 90.) + 0.23 * exp(-density * 23.)) * glow;
  halo += vec3(.6,.86,1.) * exp(-density * 330.) * glow;
  if (r > 1. + pixel) {
    color = vec4(halo, max(halo.b, 0.001));
    return;
  }
  // Undo the camera tilt and yaw to sample equirectangular maps.
  float y = p.y * cos(view.y) + z * sin(view.y);
  float forward = z * cos(view.y) - p.y * sin(view.y);
  float lon = atan(p.x, forward) + view.x;
  vec2 uv = vec2(0.5 + lon / (2. * PI), 0.5 - asin(clamp(y, -1., 1.)) / PI);
  vec3 earth = texture(surface, uv).rgb;
  float cloud = texture(clouds, uv).r;
  float light = texture(lights, uv).r;
  float bloom = textureLod(lights, uv, 3.2).r;
  float terrain = dot(earth, vec3(.25, .58, .17));
  float water = smoothstep(0.01, 0.18, earth.b - earth.r);
  float day = smoothstep(-.16, .24, cosine);
  float noon = sqrt(max(0., cosine));
  float haze = pow(1. - z, 1.95);
  float rim = pow(1. - z, 6.);
  vec3 land = mix(earth * vec3(.66,.80,.9), terrain * vec3(.56,.81,1.03), .48);
  vec3 ocean = vec3(.009,.053,.138) + earth * vec3(.2,.64,.57);
  vec3 base = mix(land, ocean, water) + vec3(.005,.015,.035);
  vec3 night = vec3(.008,.019,.051) + base * vec3(.12,.23,.36);
  vec3 lit = base * (.50 + .56 * noon);
  vec3 ground = mix(night, lit, day);
  float sparkle = smoothstep(.035,.82,light);
  vec3 amber = vec3(1.35,.81,.33) * sparkle + vec3(.48,.19,.045) * bloom;
  amber += vec3(.23,.42,.39) * pow(light, 4.);
  ground += amber * (1. - .89 * day);
  // Cool atmosphere, high clouds and a narrow blue limb.
  ground += vec3(.63,.79,1.) * cloud * (.093 + day * (.14 + .465 * noon));
  ground += blue * haze * (.29 + .36 * glow);
  ground += vec3(.41,.84,1.) * rim * glow;
  float edge = smoothstep(1. - pixel, 1. + pixel, r);
  color = vec4(mix(ground, halo, edge), mix(1., min(1., halo.b), edge));
}
