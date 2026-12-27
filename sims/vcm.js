/* ============================================================
   sims/vcm.js — Vertical Circular Motion (Phase 1)
   Maharashtra HSC Ch. 1: Rotational Dynamics
   Exact Velocity Verlet physics + live T & mg vectors + 6mg proof
   ============================================================ */
function VCMSim(engine) {
  SimBase.call(this, engine);
  this.p = {
    L: 4.5,
    m: 1.0,
    g: 9.81,
    vBottomMult: 1.05
  };
  this.theta = 0; /* 0 = bottom, PI = top */
  this.omega = 0;
  this.trail = [];
  this.MAXTRAIL = 160;
}
VCMSim.prototype = Object.create(SimBase.prototype);
VCMSim.prototype.constructor = VCMSim;

VCMSim.prototype._setup = function () {
  var grid = new THREE.GridHelper(32, 32, 0x1a2a4a, 0x111a2e);
  grid.position.y = -6;
  this._add(grid);

  /* Center Pivot Bearing */
  var bearing = this._add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 16, 32), ROPE.materials.metalPolished(0x2a3a4a)));
  bearing.position.set(0, 1, 0);
  var pin = this._add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.35, 16), ROPE.materials.metalPolished(0xaabbcc)));
  pin.rotation.x = PI / 2; pin.position.set(0, 1, 0);

  /* Reference vertical circle */
  this._loopRing = this._add(new THREE.Mesh(
    new THREE.RingGeometry(0.98, 1.02, 64),
    new THREE.MeshBasicMaterial({ color: 0x3a4a6a, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  ));
  this._loopRing.position.set(0, 1, 0);

  /* Rod/String & Bob */
  this._rod = this._add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 12), ROPE.materials.metalPolished(0xaabbcc)));
  this._bob = this._add(new THREE.Mesh(
    new THREE.SphereGeometry(0.5, ROPE.quality.sphereHigh[0], ROPE.quality.sphereHigh[1]),
    ROPE.materials.metalPolished(0x63caff)
  ));
  this._bob.castShadow = true;
  this._mainObject = this._bob;

  /* Tension T and Weight mg arrows */
  this._arrT  = this._add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 2, 0xa8ff78, 0.4, 0.24));
  this._arrMg = this._add(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 2, 0xff9f45, 0.4, 0.24));

  /* Trail */
  this._trailGeo = new THREE.BufferGeometry();
  this._trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.MAXTRAIL * 3), 3));
  this._trailGeo.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(this.MAXTRAIL), 1));
  this._trailMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { color: { value: new THREE.Color(0x63caff) } },
    vertexShader: 'attribute float alpha; varying float vAlpha; void main(){ vAlpha=alpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 color; varying float vAlpha; void main(){ gl_FragColor=vec4(color, vAlpha*0.55); }'
  });
  this._add(new THREE.Line(this._trailGeo, this._trailMat));

  this.camera.position.set(0, 2, 20);
  this.engine.orbit.target.set(0, 1, 0);
};

VCMSim.prototype.reset = function () {
  this._st = 0;
  this._clearGhosts();
  this.theta = 0;
  var vCrit = Math.sqrt(5 * this.p.g * this.p.L);
  this.omega = (vCrit * this.p.vBottomMult) / this.p.L;
  this.trail = [];
  this._trailGeo.setDrawRange(0, 0);
};

VCMSim.prototype._buildGui = function () {
  var self = this;
  this.gui = new lil.GUI({ title: 'Vertical Circular Motion', container: document.getElementById('gui-container'), width: 320 });
  this.gui.add(this.p, 'L', 2, 6.5, 0.1).name('Radius r (m)').onChange(function () { self.reset(); });
  this.gui.add(this.p, 'vBottomMult', 0.5, 1.5, 0.05).name('v_bot / √(5rg)').onChange(function () { self.reset(); });
  this.gui.add(this.p, 'm', 0.5, 5, 0.1).name('Mass m (kg)');
  this.gui.add(this.p, 'g', 1, 20, 0.1).name('Gravity g (m/s²)');
  this.gui.add({ reset: function () { self.reset(); } }, 'reset').name('↺ Reset');
};

VCMSim.prototype.update = function (t, dt) {
  if (this._st === 0) this.reset();
  if (!SimBase.prototype.update.call(this, t, dt)) return;

  var L = this.p.L, g = this.p.g, m = this.p.m;
  this._loopRing.scale.setScalar(L);

  /* Velocity Verlet for exact vertical circle */
  var a1 = -(g / L) * Math.sin(this.theta);
  this.theta += this.omega * dt + 0.5 * a1 * dt * dt;
  var a2 = -(g / L) * Math.sin(this.theta);
  this.omega += 0.5 * (a1 + a2) * dt;

  var pivot = new THREE.Vector3(0, 1, 0);
  var bobPos = new THREE.Vector3(L * Math.sin(this.theta), 1 - L * Math.cos(this.theta), 0);
  this._bob.position.copy(bobPos);

  var dir = new THREE.Vector3().subVectors(bobPos, pivot);
  this._rod.position.copy(pivot).addScaledVector(dir, 0.5);
  this._rod.scale.y = Math.max(dir.length(), 0.01);
  this._rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

  var v = Math.abs(this.omega * L);
  var T = m * (v * v / L + g * Math.cos(this.theta));
  var slack = T < 0;

  var toPivot = new THREE.Vector3().subVectors(pivot, bobPos).normalize();
  if (T > 0.1) this._setArr(this._arrT, toPivot, clamp(T / (m * g) * 1.1, 0.4, 4.5), bobPos);
  else this._arrT.visible = false;
  this._setArr(this._arrMg, new THREE.Vector3(0, -1, 0), 1.4, bobPos);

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

  var vTopMin = Math.sqrt(g * L), vBotMin = Math.sqrt(5 * g * L);
  document.getElementById('overlay-text').innerHTML = slack
    ? 'Tension T < 0 near top! A string would go slack here because v_bottom < √(5rg) (a rigid rod keeps it on the circle).'
    : 'Vertical Circular Motion: Energy is conserved via Velocity Verlet. Minimum speed at bottom is √(5rg) so that tension T ≥ 0 at the top.';
  document.getElementById('formula-container').innerHTML =
    '<div class="formula-block"><div class="formula-label">VCM Critical Speeds</div>' +
    'v_top(min) = √(rg) = ' + vTopMin.toFixed(2) + ' m/s<br>' +
    'v_bot(min) = √(5rg) = ' + vBotMin.toFixed(2) + ' m/s<br>' +
    'T_bot − T_top = 6mg = ' + (6 * m * g).toFixed(1) + ' N</div>';
  document.getElementById('live-values').innerHTML = [
    { l: 'v', v: v.toFixed(2) + ' m/s' },
    { l: 'T', v: T.toFixed(1) + ' N' }
  ].map(function (c) { return '<div class="live-chip">' + c.l + ': <span>' + c.v + '</span></div>'; }).join('');
};

VCMSim.prototype.getTheory = function () {
  return [
    '<div class="th-section"><span class="th-board-badge">Maharashtra HSC · 3–4 Marks (Very High)</span>',
    '<div class="th-title">Vertical Circular Motion (Mass on a String)</div>',
    '<div class="th-step"><strong>1. Highest Point (A):</strong> $T_A + mg = \\frac{mv_A^2}{r}$. For just completing the circle, $T_A = 0$:$$v_A = \\sqrt{rg}$$</div>',
    '<div class="th-step"><strong>2. Lowest Point (B):</strong> By conservation of energy, $\\frac{1}{2}mv_B^2 = \\frac{1}{2}mv_A^2 + mg(2r)$:$$v_B = \\sqrt{5rg}$$</div>',
    '<div class="th-step"><strong>3. Midway Point (C):</strong> $\\frac{1}{2}mv_C^2 = \\frac{1}{2}mv_A^2 + mgr \\implies v_C = \\sqrt{3rg}$</div>',
    '<div class="th-step"><strong>4. Tension Difference:</strong> $T_B - mg = \\frac{mv_B^2}{r}$ and $T_A + mg = \\frac{mv_A^2}{r}$, subtracting gives:$$T_B - T_A = 6mg$$</div>',
    '</div>'
  ].join('');
};
