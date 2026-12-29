// Noise shared by the shaders of the powers.
export const noise = /* glsl */ `
float hash(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float value(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*value(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
vec3 cell(vec3 p){return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))))*43758.5453);}
// Distance to the border between cells: thin lines like those of a crack.
float crack(vec3 x){vec3 n=floor(x),f=fract(x);float a=8.,b=8.;
 for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec3 g=vec3(i,j,k);float d=length(g+cell(n+g)-f);
 if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
// Colour of something that burns, from dark red to almost white.
vec3 heat(float t){t=clamp(t,0.,1.);return vec3(smoothstep(0.,.45,t)*1.5,pow(t,1.9)*1.25,pow(t,4.6)*1.1);}
`;
