/* ============================================================
   sims/conical.js — Conical Pendulum (Phase 1)
   Maharashtra HSC Ch. 1: Rotational Dynamics
   ============================================================ */
function ConicalSim(engine) {
  SimBase.call(this, engine);
  this.p = {
    L: 6.0,
    thetaDeg: 32,
    m: 1.5,
    g: 9.81
  };
  this.phi = 0;
  this.trail = [];
  this.MAXTRAIL = 150;
}
ConicalSim.prototype = Object.create(SimBase.prototype);
ConicalSim.prototype.constructor = ConicalSim;

ConicalSim.prototype._setup = function () {
  var grid = new THREE.GridHelper(32, 32, 0x1a2a4a, 0x111a2e);
  grid.position.y = -4;
  this._add(grid);

  /* Precision Pivot Bracket + Bearing */
  var bracket = this._add(new THREE.Mesh(this._roundedBox(1.4, 0.55, 1.2, 0.08), ROPE.materials.metalBrushed(0x445566)));
  bracket.position.set(0, 6.5, 0);
  var bearing = this._add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 16, 32), ROPE.materials.metalPolished(0xaabbcc)));
  bearing.rotation.x = PI / 2; bearing.position.set(0, 6.1, 0);

  /* Vertical reference axis */
  this._add(this._line([new THREE.Vector3(0, 6.1, 0), new THREE.Vector3(0, -3.5, 0)], 0x3a4a6a, 0.6));

  /* Rod + Bob + Equator Band */
  this._rod = this._add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 12), ROPE.materials.metalPolished(0xaabbcc)));
  this._bob = this._add(new THREE.Mesh(
    new THREE.SphereGeometry(0.5, ROPE.quality.sphereHigh[0], ROPE.quality.sphereHigh[1]),
    ROPE.materials.metalPolished(0xff9f45)
  ));
  this._bob.castShadow = true;
  this._band = this._add(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 12, 48), ROPE.materials.metalPolished(0xcc7733)));
  this._mainObject = this._bob;

  /* Horizontal orbit ring */
  this._orbitRing = this._add(new THREE.Mesh(
    new THREE.RingGeometry(0.97, 1.03, 64),
    new THREE.MeshBasicMaterial({ color: 0x63caff, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  ));
  this._orbitRing.rotation.x = PI / 2;

  /* Live Force Vectors: Tension T, T cos theta, T sin theta, mg */
  this._arrT  = this._add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 2.5, 0x63caff, 0.4, 0.25));
  this._arrTy = this._add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 2.0, 0xa8ff78, 0.35, 0.2));
  this._arrTx = this._add(new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(), 1.8, 0xc084fc, 0.35, 0.2));
  this._arrMg = this._add(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 2.0, 0xff9f45, 0.35, 0.2));

  /* Fading Trail */
  this._trailGeo = new THREE.BufferGeometry();
  this._trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.MAXTRAIL * 3), 3));
  this._trailGeo.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(this.MAXTRAIL), 1));
  this._trailMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { color: { value: new THREE.Color(0xff9f45) } },
    vertexShader: 'attribute float alpha; varying float vAlpha; void main(){ vAlpha=alpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 color; varying float vAlpha; void main(){ gl_FragColor=vec4(color, vAlpha*0.55); }'
  });
  this._add(new THREE.Line(this._trailGeo, this._trailMat));

  this.camera.position.set(0, 6, 20);
  this.engine.orbit.target.set(0, 2, 0);
};

ConicalSim.prototype.reset = function () {
  this._st = 0;
  this._clearGhosts();
  this.phi = 0;
  this.trail = [];
  this._trailGeo.setDrawRange(0, 0);
};

ConicalSim.prototype._buildGui = function () {
  var self = this;
  this.gui = new lil.GUI({ title: 'Conical Pendulum', container: document.getElementById('gui-container'), width: 320 });
  this.gui.add(this.p, 'L', 2, 9, 0.2).name('String Length L (m)');
  this.gui.add(this.p, 'thetaDeg', 10, 70, 1).name('Semi-vertical θ (°)');
  this.gui.add(this.p, 'm', 0.5, 5, 0.1).name('Bob Mass m (kg)');
  this.gui.add(this.p, 'g', 1, 20, 0.1).name('Gravity g (m/s²)');
  this.gui.add({ reset: function () { self.reset(); } }, 'reset').name('↺ Reset');
};

ConicalSim.prototype.update = function (t, dt) {
  if (!SimBase.prototype.update.call(this, t, dt)) return;

  var p = this.p;
  var th = p.thetaDeg * PI / 180;
  var h = p.L * Math.cos(th);
  var r = p.L * Math.sin(th);
  var omega = Math.sqrt(p.g / Math.max(h, 0.1));
  var Tperiod = TAU / omega;
  var T0 = (p.m * p.g) / Math.cos(th);

  this.phi += omega * dt;
  var pivot = new THREE.Vector3(0, 6.1, 0);
  var bobPos = new THREE.Vector3(r * Math.cos(this.phi), 6.1 - h, r * Math.sin(this.phi));
  this._bob.position.copy(bobPos);
  this._band.position.copy(bobPos);

  var dir = new THREE.Vector3().subVectors(bobPos, pivot);
  this._rod.position.copy(pivot).addScaledVector(dir, 0.5);
  this._rod.scale.y = Math.max(dir.length(), 0.01);
  this._rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

  this._orbitRing.position.y = bobPos.y;
  this._orbitRing.scale.setScalar(Math.max(r, 0.1));

  /* Force vectors */
  var toPivot = new THREE.Vector3().subVectors(pivot, bobPos).normalize();
  var radIn = new THREE.Vector3(-Math.cos(this.phi), 0, -Math.sin(this.phi));
  this._setArr(this._arrT, toPivot, 2.4 / Math.cos(th), bobPos);
  this._setArr(this._arrTy, new THREE.Vector3(0, 1, 0), 2.4, bobPos);
  this._setArr(this._arrTx, radIn, 2.4 * Math.tan(th), bobPos);
  this._setArr(this._arrMg, new THREE.Vector3(0, -1, 0), 2.4, bobPos);

  /* Trail */
  this.trail.push(bobPos.clone());
  if (this.trail.length > this.MAXTRAIL) this.trail.shift();
  var tp = this._trailGeo.attributes.position.array;
  var ta = this._trailGeo.attributes.alpha.array;
  for (var i = 0; i < this.trail.length; i++) {
    tp[i * 3] = this.trail[i].x; tp[i * 3 + 1] = this.trail[i].y; tp[i * 3 + 2] = this.trail[i].z;
    ta[i] = i / this.trail.length;
  }
  this._trailGeo.setDrawRange(0, this.trail.length);
  this._trailGeo.attributes.position.needsUpdate = true;
  this._trailGeo.attributes.alpha.needsUpdate = true;

  document.getElementById('overlay-text').innerHTML =
    'Conical Pendulum: Vertical component T₀ cosθ balances weight mg; horizontal component T₀ sinθ provides centripetal force mω²r.';
  document.getElementById('formula-container').innerHTML =
    '<div class="formula-block"><div class="formula-label">Conical Pendulum</div>' +
    'T = 2π√(L cosθ / g) = ' + Tperiod.toFixed(3) + ' s<br>' +
    'T₀ = mg / cosθ = ' + T0.toFixed(2) + ' N &nbsp;|&nbsp; ω = ' + omega.toFixed(2) + ' rad/s</div>';
  document.getElementById('live-values').innerHTML = [
    { l: 'T', v: Tperiod.toFixed(3) + ' s' },
    { l: 'r', v: r.toFixed(2) + ' m' },
    { l: 'T₀', v: T0.toFixed(2) + ' N' }
  ].map(function (c) { return '<div class="live-chip">' + c.l + ': <span>' + c.v + '</span></div>'; }).join('');
};

ConicalSim.prototype.getTheory = function () {
  return [
    '<div class="th-section"><span class="th-board-badge">Maharashtra HSC · 3–4 Marks (Very High)</span>',
    '<div class="th-title">Conical Pendulum — Period &amp; Tension</div>',
    '<p>A tiny mass $m$ tied to a string of length $L$ revolves in a horizontal circle of radius $r = L\\sin\\theta$ at constant speed $v$, tracing a cone of semi-vertical angle $\\theta$.</p>',
    '<div class="th-step">Resolve tension $T_0$ along vertical and horizontal axes:$$T_0\\cos\\theta = mg \\quad \\text{and} \\quad T_0\\sin\\theta = m\\omega^2 r$$</div>',
    '<div class="th-step">Dividing and substituting $r = L\\sin\\theta$:$$\\tan\\theta = \\frac{\\omega^2 (L\\sin\\theta)}{g} \\implies \\omega = \\sqrt{\\frac{g}{L\\cos\\theta}}$$</div>',
    '<div class="th-step">Since period $T = \\frac{2\\pi}{\\omega}$:$$T = 2\\pi\\sqrt{\\frac{L\\cos\\theta}{g}} = 2\\pi\\sqrt{\\frac{h}{g}}$$</div>',
    '</div>'
  ].join('');
};
