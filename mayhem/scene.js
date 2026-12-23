// The set: photographs lit and moved by one full-screen shader (tinsel curtain, mirror-ball light, beams,
// haze, spotlight, film grain), with foil confetti drawn on a second canvas.
const Scene = (() => {
  const cv = document.getElementById('scene'), gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Where to look in each photo when the screen crops it, and how much of each light it gets.
  const SET = {
    none: {}, crime: { f: [.5, .5], dots: .55, beams: .35, twinkle: 1 }, office: { f: [.78, .45], dots: 0, beams: .1, twinkle: 0 },
    velvet: { f: [.5, .5], dots: .16, beams: .1, twinkle: .8 }, chair: { f: [.8, .5], dots: .3, beams: .2, twinkle: 1 }, midnight: { f: [.5, .5], dots: 1, beams: .7, twinkle: 1 }
  };
  const V = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
  const F = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;
uniform sampler2D A,B,T;uniform vec2 res,fa,fb,drift;
uniform float t,mx,open,hasA,hasB,hasT,dots,beams,tw,soft,dim,cap,black,iris,house,lvl,flash,zoom;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fog(vec2 p){return .55*ns(p)+.3*ns(p*2.1+7.)+.15*ns(p*4.3+3.);}
vec2 cover(vec2 u,vec2 f,float z){float r=res.x/res.y,i=1.5;vec2 s=r<i?vec2(r/i,1.):vec2(1.,i/r);s/=z;vec2 c=clamp(f,s*.5,1.-s*.5);return c+(u-.5)*s;}
vec3 photo(sampler2D X,vec2 u){
  vec3 c=textureLod(X,u,soft*4.6).rgb;float l=dot(c,vec3(.3,.55,.15));
  vec3 g=textureLod(X,u,5.).rgb,w=textureLod(X,u,6.6).rgb;
  c+=max(g-.3,0.)*vec3(.62,.24,.36)+max(w-.22,0.)*vec3(.3,.12,.26);            // halation: highlights bleed warm
  float hi=smoothstep(.07,.3,l-dot(textureLod(X,u,3.6).rgb,vec3(.3,.55,.15)))*(1.-soft);     // only small bright glints, never broad surfaces
  float n=ns(u*vec2(190.,127.));c+=c*hi*tw*2.6*pow(.5+.5*sin(t*(1.6+2.*n)+n*44.),12.);           // mirror tiles and tinsel glitter
  return c;}
float beam(vec2 p,vec2 a,float ang,float w){vec2 d=p-a;float r=length(d),k=abs(atan(d.x,-d.y)-ang);return smoothstep(w,0.,k)*smoothstep(1.7,.05,r);}
vec3 mirror(vec2 u,float l){ // reflected spots: drift round the walls, slide in perspective over the floor
  vec3 s=vec3(0);float hz=.42;
  for(int i=0;i<2;i++){float k=float(i);vec2 g;float fade;
    if(u.y>hz){g=vec2((u.x-.5)*res.x/res.y*(8.+k*3.)+t*(.32+.13*k)*(i==0?1.:-1.),u.y*(9.+k*3.)+k*4.);fade=.8;}
    else{float z=.13/(hz-u.y+.05);g=vec2((u.x-.5)*z*(15.+k*5.)*res.x/res.y+t*(.4+.12*k),z*(13.+k*4.)+t*.13);fade=smoothstep(0.,.1,hz-u.y);}
    vec2 c=floor(g),f=fract(g)-.5;float n=h2(c+k*31.);f+=(vec2(n,h2(c+9.))-.5)*.5;
    float d=smoothstep(.2,.05,length(f*vec2(1.,1.35)))*step(.42,n)*fade*(.6+.4*sin(t*1.4+n*30.));
    s+=d*(n>.8?vec3(.5,1.,.94):n>.62?vec3(1.,.42,.72):vec3(1.,.88,.93));}
  return s*(.1+1.25*l);}
void main(){
  vec2 p=uv;float ar=res.x/res.y;vec2 q=vec2((p.x-.5)*ar,p.y);
  vec3 c=vec3(.035,.01,.05);
  if(hasA+hasB>0.){
    vec3 a=hasA>.5?photo(A,cover(p,fa,zoom)+drift):vec3(.03,.01,.045),b=hasB>.5?photo(B,cover(p,fb,zoom)+drift):vec3(.03,.01,.045);
    c=mix(a,b,smoothstep(0.,1.,mx));
  }
  float l=dot(c,vec3(.3,.55,.15));
  vec2 sp=vec2(q.x*.92,p.y);float cone=smoothstep(.02,0.,abs(sp.x)-.1-.42*(1.02-p.y))*smoothstep(.25,.6,p.y),pool=smoothstep(1.05,.55,length((sp-vec2(0.,.56))/vec2(.66,.36)));
  float spot=max(pool,cone*.32);c*=mix(spot*iris*1.18,1.,house);
  float hz=fog(vec2(q.x*1.6+t*.045,p.y*2.-t*.03));
  c+=mirror(p,l)*dots*house*(1.+lvl*.5);
  float b1=beam(q,vec2(-ar*.5,1.06),.72+.2*sin(t*.31),.2),b2=beam(q,vec2(ar*.5,1.06),-.72+.2*sin(t*.27+2.),.2);
  c+=(vec3(1.,.13,.5)*b1+vec3(.1,.86,.8)*b2)*beams*(.35+.75*hz)*(.55+lvl*.9)*mix(.25,1.,house);
  c+=vec3(.9,.95,1.)*cone*iris*(1.-house*.75)*hz*.16;
  if(hasT>.5&&open<.999){ // tinsel curtain: every strand sways and glints on its own, and the halves gather to the sides
    float ez=open*open*(3.-2.*open),lag=clamp(ez*1.3-.3*(1.-p.y)*(1.-ez),0.,1.),side=p.x<.5?p.x:1.-p.x;
    float e=mix(.5,-.02,lag)+(ns(vec2(p.y*5.+t*.7,p.x<.5?1.:9.))-.5)*.05*step(.002,open);
    float u=side/max(e,.02)*.5;u=p.x<.5?u:1.-u;
    float id=floor(u*170.),n=h1(id),am=(.0022+.012*open*(1.-open)*4.)*(1.15-p.y);
    float s=u+am*sin(t*(.8+n)+n*40.+p.y*3.);
    vec2 tu=cover(vec2(s,p.y),vec2(.5),1.04);vec3 k=texture(T,tu).rgb;float kl=dot(k,vec3(.33));
    float run=pow(.5+.5*sin(p.y*(7.+9.*n)-t*(.7+1.5*n)+n*80.),9.);
    k*=.62+2.1*run*smoothstep(.06,.5,kl)+lvl*.7;
    k+=max(textureLod(T,tu,5.).rgb-.12,0.)*.55;
    float sw=smoothstep(.75,0.,length(vec2(q.x-ar*.32*sin(t*.23),p.y-.62-.12*sin(t*.31))));k*=.6+1.05*sw;
    k*=mix(1.,.62+.38*cos(u*6.283*13.),smoothstep(0.,.5,lag));
    float edge=e+(h1(id+floor(p.y*3.))-.5)*.02;float inside=open<.002?1.:smoothstep(edge+.004,edge-.004,side);
    c*=1.-.62*smoothstep(e+.13,e,side)*step(.002,open);
    c=mix(c,k,inside);
  }
  c=mix(c,c*vec3(.26,.19,.3)+vec3(.02,.0,.03),dim);
  c*=1.-cap*.86*smoothstep(.46,.0,p.y);
  c+=flash*vec3(1.,.95,.98);
  c*=1.-.62*pow(length((p-.5)*vec2(1.05,1.12))*1.25,2.6);
  c=c/(1.+max(c-.82,0.)*.75);
  float gr=h2(floor(gl_FragCoord.xy/1.4)+floor(fract(t*.37)*200.)*vec2(7.,13.))-.5;c+=gr*(.052-.028*min(l,1.));
  o=vec4(c*(1.-black),1.);}`;
  let U = {}, tex = {}, okGL = !!gl, want = { dots: 0, beams: 0, tw: 0, soft: 0, dim: 0, cap: 0, black: 0, iris: 1, house: 1, open: 0, zoom: 1 }, cur = { ...want, flash: 0, lvl: 0 };
  let a = 'none', b = 'none', mx = 1, level = 0, speed = { open: 1.1 }, q = Math.min(devicePixelRatio || 1, 1.5), t0 = performance.now(), prev = t0, slow = 0, px = 0, py = 0, tx = 0, ty = 0, zt = 0;
  if (okGL) {
    const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, V)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, F)); gl.linkProgram(pr); gl.useProgram(pr);
    okGL = gl.getProgramParameter(pr, gl.LINK_STATUS); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    for (let i = 0, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i < n; i++) { const u = gl.getActiveUniform(pr, i).name; U[u] = gl.getUniformLocation(pr, u); }
    gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1); gl.uniform1i(U.T, 2);
  }
  const load = (name, src) => new Promise((done, fail) => {
    const im = new Image(); im.onerror = fail; im.onload = async () => {
      try { await im.decode?.(); } catch {}
      if (okGL) {
        const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
        tex[name] = x;
      } else tex[name] = src;
      done();
    }; im.src = src;
  });
  const size = () => { cv.width = Math.round(innerWidth * q); cv.height = Math.round(innerHeight * q); if (okGL) gl.viewport(0, 0, cv.width, cv.height); fit(); };
  addEventListener('resize', size); addEventListener('pointermove', e => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; });

  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - prev) / 1000, dt = Math.min(.2, raw); prev = now; if (document.hidden) return;
    slow = raw > .03 && raw < .5 ? slow + 1 : Math.max(0, slow - .4); if (slow > 50 && q > .7) { q *= .82; slow = 0; size(); } // keep older iPads smooth
    for (const k in want) { const r = k === 'open' ? 0 : k === 'black' ? 14 : k === 'iris' ? 30 : k === 'house' ? 1.1 : 2.6; if (k === 'open') cur.open += Math.sign(want.open - cur.open) * Math.min(Math.abs(want.open - cur.open), dt / 2.6 * speed.open); else cur[k] += (want[k] - cur[k]) * Math.min(1, dt * r); }
    cur.flash *= Math.exp(-dt * 5); cur.lvl += (level - cur.lvl) * Math.min(1, dt * 14); mx = Math.min(1, mx + dt / 1.1); zt += dt; px += (tx - px) * dt * 2; py += (ty - py) * dt * 2;
    if (okGL) {
      const t = calm ? 12 : (now - t0) / 1000, tie = (u, n, un) => { gl.activeTexture(gl.TEXTURE0 + u); if (tex[n]) gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.uniform1f(U[un], tex[n] ? 1 : 0); };
      tie(0, a, 'hasA'); tie(1, b, 'hasB'); tie(2, 'tinsel', 'hasT'); gl.uniform2f(U.res, cv.width, cv.height); gl.uniform1f(U.t, t % 3600); gl.uniform1f(U.mx, mx);
      gl.uniform2fv(U.fa, SET[a].f || [.5, .5]); gl.uniform2fv(U.fb, SET[b].f || [.5, .5]); gl.uniform2f(U.drift, calm ? 0 : px * .008 + Math.sin(t * .11) * .004, calm ? 0 : -py * .006 + Math.cos(t * .09) * .003);
      for (const k of ['open', 'dots', 'beams', 'tw', 'soft', 'dim', 'cap', 'black', 'iris', 'house', 'lvl', 'flash']) gl.uniform1f(U[k], cur[k]);
      gl.uniform1f(U.zoom, 1.03 + (calm ? 0 : .045 * (1 - Math.exp(-zt / 26)))); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    paper(dt);
  }

  /* foil confetti */
  const fx = document.getElementById('foil'), c2 = fx.getContext('2d'), HUE = ['#ff2f86', '#ff8fc0', '#f7e6c4', '#38d6c8', '#a45cff', '#ffffff']; let bits = [], dirty = false;
  function fit() { const d = Math.min(devicePixelRatio || 1, 1.5); fx.width = innerWidth * d; fx.height = innerHeight * d; c2.setTransform(d, 0, 0, d, 0, 0); }
  function confetti(n, from) {
    if (calm) n = Math.min(n, 60); const w = innerWidth, h = innerHeight;
    for (let i = 0; i < n; i++) {
      const s = i % 2, gun = from !== 'rain', v = (.7 + Math.random() * .9) * h;
      bits.push({ x: gun ? (s ? w + 10 : -10) : Math.random() * w, y: gun ? h * .92 : -30 - Math.random() * h * .7, vx: gun ? (s ? -1 : 1) * v * (.25 + Math.random() * .75) : (Math.random() - .5) * 60, vy: gun ? -v * (.75 + Math.random() * .6) : 60 + Math.random() * 60,
        w: 5 + Math.random() * 8, h: 8 + Math.random() * 13, r: Math.random() * 6, vr: (Math.random() - .5) * 7, f: Math.random() * 6, vf: 4 + Math.random() * 9, c: HUE[i % HUE.length], z: Math.random() * 9 });
    }
    if (bits.length > 900) bits.splice(0, bits.length - 900);
  }
  function paper(dt) {
    if (!bits.length && !dirty) return; c2.clearRect(0, 0, innerWidth, innerHeight); dirty = !!bits.length;
    bits = bits.filter(b => b.y < innerHeight + 40);
    for (const b of bits) {
      b.vx *= Math.exp(-dt * 1.7); b.vy = Math.min(b.vy + 620 * dt, b.vy > 0 ? 95 + b.w * 9 : 9999); if (b.vy < 0) b.vy *= Math.exp(-dt * 1.2); b.z += dt * 2; b.x += (b.vx + Math.sin(b.z) * 34) * dt; b.y += b.vy * dt; b.r += b.vr * dt; b.f += b.vf * dt;
      const k = Math.cos(b.f); c2.save(); c2.translate(b.x, b.y); c2.rotate(b.r); c2.scale(1, k); c2.fillStyle = b.c; c2.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      if (Math.abs(k) > .82) { c2.globalAlpha = (Math.abs(k) - .82) * 4.5; c2.fillStyle = '#fff'; c2.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); } c2.restore();
    }
  }
  size(); requestAnimationFrame(frame);
  return {
    load, confetti, get ready() { return okGL; },
    // Cross-fades to a photo. opts: soft (blur), dim (darken), cap (darken the bottom for captions)
    show(name, opts = {}) {
      if (name !== b) { a = b; b = name; mx = 0; zt = 0; if (opts.cut) mx = 1; }
      const s = SET[name]; Object.assign(want, { dots: s.dots || 0, beams: s.beams || 0, tw: s.twinkle || 0, soft: opts.soft || 0, dim: opts.dim || 0, cap: opts.cap || 0, iris: 1, house: 1 });
    },
    curtain(open, sp = 1) { speed.open = sp; want.open = open ? 1 : 0; },
    snap(o) { Object.assign(want, o); Object.assign(cur, o); },
    aim(o) { Object.assign(want, o); },
    flash(v = .9) { if (!calm) cur.flash = v; },
    level(v) { level = v; }
  };
})();
