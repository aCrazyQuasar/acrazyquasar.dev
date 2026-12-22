/* Black hole: bends light rays around a Schwarzschild black hole (radius = 1) and
   shades a blue accretion disc, then redraws the result as a field of small dots. */
(function () {
  'use strict';

  const VERT = `#version 300 es
  void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

  const TRACE = `#version 300 es
  precision highp float;
  out vec4 o;
  uniform vec2 uCenter; uniform float uScale, uTime, uYaw, uPitch, uReveal, uFlash, uStars;
  uniform vec4 uSpot[6]; // angle, radius, strength, stretch
  const float RIN=2.5, ROUT=11.5, DIST=26.;

  float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float vn(vec3 p){
    vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float streaks(float a, float r){
    vec2 c=vec2(cos(a),sin(a));
    return .5*vn(vec3(c*1.6, r*1.7)) + .32*vn(vec3(c*3.4+7., r*4.1)) + .18*vn(vec3(c*8.+3., r*8.));
  }
  vec3 ramp(float x){
    vec3 c=mix(vec3(.004,.012,.09), vec3(.02,.11,.72), smoothstep(0.,.35,x));
    c=mix(c, vec3(.10,.46,1.), smoothstep(.25,.75,x));
    c=mix(c, vec3(.50,.84,1.), smoothstep(.7,1.3,x));
    return mix(c, vec3(.94,.985,1.), smoothstep(1.2,2.3,x));
  }
  vec4 disc(vec3 p, vec3 v){
    float r=length(p.xz);
    float edge=mix(RIN, ROUT, uReveal);
    if(r<RIN-.25||r>edge+.4) return vec4(0);
    float a=atan(p.z,p.x), w=2.3*pow(r,-1.5);
    // Two offset copies crossfade so the swirl never winds itself up.
    float T=14., t1=fract(uTime/T), t2=fract(uTime/T+.5);
    float n=mix(streaks(a-w*(t1-.5)*T*1.6, r), streaks(a-w*(t2-.5)*T*1.6, r+20.), abs(2.*t1-1.));
    n=smoothstep(.26,.78,n);
    float body=smoothstep(RIN-.25,RIN+.35,r)*(1.-smoothstep(edge*.52,edge+.4,r));
    float heat=pow(RIN/r,1.2)*1.75;
    // Gas moving toward the camera looks brighter.
    float b=sqrt(.5/max(r-1.,.6)); vec3 dir=vec3(-sin(a),0.,cos(a));
    float D=sqrt(1.-b*b)/(1.+b*dot(dir,v)); D=mix(1.,D,.8);
    float g=sqrt(max(1.-1./r,0.));
    float I=heat*(.22+1.15*n)*D*D*D*g;
    float hot=0.;
    for(int i=0;i<6;i++){
      vec4 s=uSpot[i]; if(s.z<=0.) continue;
      float da=mod(s.x-a+3.14159,6.28318)-3.14159;       // trail stretches out behind
      float tail=da>0.?s.w:.35/s.y;
      hot+=s.z*exp(-da*da/(tail*tail))*exp(-pow((r-s.y-da*.25)/.36,2.));
    }
    I+=hot*2.6; I+=uFlash*1.7*exp(-(r-RIN)*.75);
    float al=body*clamp(.35+n*.75,0.,1.); al=max(al,min(hot,1.)*smoothstep(RIN-.2,RIN+.2,r));
    return vec4(ramp(I)*(1.+.25*I), al);
  }
  vec3 stars(vec3 d){
    // Cube-face grid, one possible star per cell
    vec3 a=abs(d); vec2 uv; float f;
    if(a.x>a.y&&a.x>a.z){uv=d.yz/a.x;f=d.x>0.?1.:2.;} else if(a.y>a.z){uv=d.xz/a.y;f=d.y>0.?3.:4.;} else {uv=d.xy/a.z;f=d.z>0.?5.:6.;}
    uv*=34.; vec2 i=floor(uv), q=fract(uv);
    float h=h31(vec3(i,f*17.)); if(h<.9) return vec3(0);
    vec2 c=vec2(h31(vec3(i,f*17.+3.)),h31(vec3(i,f*17.+5.)))*.6+.2;
    float m=(h-.9)*10.;
    return mix(vec3(.45,.65,1.),vec3(1.),m)*exp(-dot(q-c,q-c)*260.)*(.25+1.1*m*m);
  }
  void main(){
    vec2 q=(gl_FragCoord.xy-uCenter)/uScale;
    float cp=cos(uPitch), sp=sin(uPitch), cy=cos(uYaw), sy=sin(uYaw);
    vec3 fw=-vec3(cp*cy,sp,cp*sy), rt=vec3(-sy,0.,cy), up=cross(fw,rt);
    vec3 p=-fw*DIST, v=normalize(fw*DIST+rt*q.x+up*q.y);
    vec3 col=vec3(0); float tr=1.; bool hole=false;
    float pb=dot(p,v), disc2=pb*pb-dot(p,p)+196.;
    if(disc2>0.){
      p+=v*(-pb-sqrt(disc2));
      vec3 L=cross(p,v); float h2=dot(L,L);
      for(int i=0;i<110;i++){
        float r=length(p);
        if(r<1.02){hole=true;break;}
        if(r>14.2&&dot(p,v)>0.) break;
        float dt=clamp(.11*r,.05,.9)*(r<2.6?.6:1.);
        vec3 acc=-1.5*h2*p/(r*r*r*r*r);
        vec3 vm=v+acc*dt*.5, np=p+vm*dt; float r2=length(np);
        v=vm-1.5*h2*np/(r2*r2*r2*r2*r2)*dt*.5;
        if(p.y*np.y<0.){
          vec3 hit=mix(p,np,p.y/(p.y-np.y));
          vec4 d=disc(hit,normalize(v)); col+=tr*d.a*d.rgb; tr*=1.-d.a*.9;
          if(tr<.03) break;
        }
        p=np;
      }
    }
    if(!hole) col+=tr*stars(normalize(v))*uStars;
    col=1.-exp(-col*1.25);
    o=vec4(sqrt(col),1.);
  }`;

  const DOTS = `#version 300 es
  precision highp float;
  out vec4 o; uniform sampler2D uTex; uniform vec2 uRes, uGrid; uniform float uCell, uFade; uniform vec3 uBg;
  void main(){
    vec2 g=gl_FragCoord.xy/uCell, c=floor(g), q=fract(g)-.5;
    vec3 s=texelFetch(uTex, ivec2(c),0).rgb;
    float l=max(s.b,max(s.r,s.g)), lum=dot(s,vec3(.3,.45,.25));
    float rad=sqrt(clamp(lum*.95+l*.12,0.,1.))*.66, aa=.75/uCell;
    float dotm=smoothstep(rad+aa,rad-aa,length(q))*smoothstep(.02,.09,l);
    vec3 ink=l>0.?mix(s, s/l, .35):vec3(0);
    vec2 uv=gl_FragCoord.xy/(uGrid*uCell);
    vec3 glow=vec3(0);
    for(int i=0;i<8;i++){ float a=float(i)*.785; vec2 k=vec2(cos(a),sin(a))/uGrid;
      glow+=textureLod(uTex,uv+k*5.,3.).rgb*.07+textureLod(uTex,uv+k*18.,5.).rgb*.055; }
    glow*=glow*vec3(.5,.75,1.);
    float f=mix(1., smoothstep(.0,.42,gl_FragCoord.y/uRes.y), uFade);
    o=vec4(uBg+(ink*dotm+glow*.55)*f,1.);
  }`;

  function program(gl, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader link failed');
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }

  window.createBlackHole = function (canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    let trace, dots, tex, fbo, gw = 0, gh = 0, cssCell = 2.5, cell = 3;

    function init() {
      trace = program(gl, TRACE); dots = program(gl, DOTS);
      gl.bindVertexArray(gl.createVertexArray());
      tex = gl.createTexture(); fbo = gl.createFramebuffer(); gw = gh = 0;
    }
    init();

    const spots = new Float32Array(24);
    const s = { yaw: 0.6, pitch: 0.24, reveal: 1, flash: 0, time: 20, cx: .5, cy: .36, size: 1, stars: 1, fade: 1, spots };

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h) return;
      cell = Math.max(2, Math.round(cssCell * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const nw = Math.ceil(w / cell), nh = Math.ceil(h / cell);
      if (nw === gw && nh === gh) return;
      gw = nw; gh = nh;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    }
    // CSS pixels per unit of hole radius
    function unit() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      return Math.min(w * 1.12, h * 1.25, 1150) / 25 * s.size;
    }
    function render() {
      if (gl.isContextLost()) return;
      resize(); if (!gw) return;
      const k = gw / canvas.clientWidth;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, gw, gh); gl.useProgram(trace.p);
      const u = trace.u;
      gl.uniform2f(u.uCenter, s.cx * gw, (1 - s.cy) * gh); gl.uniform1f(u.uScale, unit() * k);
      gl.uniform1f(u.uTime, s.time); gl.uniform1f(u.uYaw, s.yaw); gl.uniform1f(u.uPitch, s.pitch);
      gl.uniform1f(u.uReveal, s.reveal); gl.uniform1f(u.uFlash, s.flash); gl.uniform1f(u.uStars, s.stars);
      gl.uniform4fv(u.uSpot, spots);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(dots.p);
      gl.uniform2f(dots.u.uRes, canvas.width, canvas.height); gl.uniform2f(dots.u.uGrid, gw, gh);
      gl.uniform1f(dots.u.uCell, cell); gl.uniform1f(dots.u.uFade, s.fade); gl.uniform3f(dots.u.uBg, 6 / 255, 7 / 255, 13 / 255);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // Where on the disc does a click land? Returns {angle, r}, kept within the disc.
    function pick(x, y) {
      const k = unit(), D = 26, qx = (x - s.cx * canvas.clientWidth) / k, qy = -(y - s.cy * canvas.clientHeight) / k;
      const cp = Math.cos(s.pitch), sp = Math.sin(s.pitch), c = Math.cos(s.yaw), n = Math.sin(s.yaw);
      const fw = [-cp * c, -sp, -cp * n], rt = [-n, 0, c];
      const up = [fw[1] * rt[2] - fw[2] * rt[1], fw[2] * rt[0] - fw[0] * rt[2], fw[0] * rt[1] - fw[1] * rt[0]];
      const v = [0, 1, 2].map(i => fw[i] * D + rt[i] * qx + up[i] * qy);
      let px, pz; const t = fw[1] * D / v[1];
      if (t > 0 && t < 3) { px = -fw[0] * D + v[0] * t; pz = -fw[2] * D + v[2] * t; }
      else { px = rt[0] * qx - fw[0] * -6; pz = rt[2] * qx - fw[2] * -6; }
      return { angle: Math.atan2(pz, px), r: Math.min(10, Math.max(5, Math.hypot(px, pz))) };
    }
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', init);
    // Real cost of one frame in ms (reading a pixel back waits for the GPU to finish).
    function cost() {
      const px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      render(); sync(); const t = performance.now(); render(); sync(); return performance.now() - t;
    }
    return { state: s, render, pick, cost, coarser() { if (cssCell >= 4.5) return false; cssCell += .5; return true; } };
  };
})();
