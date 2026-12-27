/* ============================================================
   sims/bankedroad.js — Banked Road & Well of Death (Phase 1)
   Maharashtra HSC Ch. 1: Rotational Dynamics
   Matches core ROPE craft: beveled 3D vehicle, banked track /
   cylindrical well, live FBD force vectors, fading trail, KaTeX.
   ============================================================ */
function BankedRoadSim(engine) {
  SimBase.call(this, engine);
  this.p = {
    mode: 'Banked Road',
    radius: 10.0,
    bankDeg: 22,
    mu: 0.30,
    speed: 9.5,
    mass: 1000,
    g: 9.81
  };
  this.angle = 0;
  this.radialDrift = 0;
  this.wellY = 0;
  this.trail = [];
  this.MAXTRAIL = 140;
}
BankedRoadSim.prototype = Object.create(SimBase.prototype);
BankedRoadSim.prototype.constructor = BankedRoadSim;

BankedRoadSim.prototype._buildTrack = function () {
  if (this._trackGroup) {
    this.scene.remove(this._trackGroup);
    var idx = this._objs.indexOf(this._trackGroup);
    if (idx > -1) this._objs.splice(idx, 1);
  }
  this._trackGroup = new THREE.Group();
  var R = this.p.radius;
  var th = this.p.bankDeg * PI / 180;
  var w = 4.2;

  /* Banked circular road via Lathed frustum */
  var rIn = Math.max(1.5, R - w * 0.5 * Math.cos(th));
  var rOut = R + w * 0.5 * Math.cos(th);
  var yIn = -w * 0.5 * Math.sin(th);
  var yOut = w * 0.5 * Math.sin(th);
  var pts = [new THREE.Vector2(rIn, yIn), new THREE.Vector2(rOut, yOut)];
  var roadGeo = new THREE.LatheGeometry(pts, 72);
  var roadMat = new THREE.MeshStandardMaterial({
    color: 0x1c2538, metalness: 0.25, roughness: 0.65, side: THREE.DoubleSide
  });
  var roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  this._trackGroup.add(roadMesh);

  /* Inner & outer glowing curb rings */
  var innerCurb = new THREE.Mesh(
    new THREE.TorusGeometry(rIn, 0.08, 12, 72),
    ROPE.materials.emissive(0x63caff, 0.5)
  );
  innerCurb.rotation.x = PI / 2; innerCurb.position.y = yIn;
  var outerCurb = new THREE.Mesh(
    new THREE.TorusGeometry(rOut, 0.08, 12, 72),
    ROPE.materials.emissive(0xff9f45, 0.5)
  );
  outerCurb.rotation.x = PI / 2; outerCurb.position.y = yOut;
  this._trackGroup.add(innerCurb, outerCurb);

  this._add(this._trackGroup);

  /* Well of Death Cylinder */
  if (this._wellGroup) {
    this.scene.remove(this._wellGroup);
    var wi = this._objs.indexOf(this._wellGroup);
    if (wi > -1) this._objs.splice(wi, 1);
  }
  this._wellGroup = new THREE.Group();
  var wellWall = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R, 9, 64, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x263550, metalness: 0.4, roughness: 0.5, transparent: true, opacity: 0.45, side: THREE.DoubleSide
    })
  );
  var topRim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.12, 14, 64), ROPE.materials.metalPolished(0x63caff));
  topRim.rotation.x = PI / 2; topRim.position.y = 4.5;
  var botRim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.12, 14, 64), ROPE.materials.metalPolished(0xff9f45));
  botRim.rotation.x = PI / 2; botRim.position.y = -4.5;
  this._wellGroup.add(wellWall, topRim, botRim);
  this._add(this._wellGroup);
};

BankedRoadSim.prototype._setup = function () {
  var grid = new THREE.GridHelper(44, 44, 0x1a2a4a, 0x111a2e);
  grid.position.y = -5;
  this._add(grid);

  this._buildTrack();

  /* Detailed Beveled Vehicle */
  this._car = new THREE.Group();
  var chassis = new THREE.Mesh(this._roundedBox(1.9, 0.55, 1.0, 0.12), ROPE.materials.metalPolished(0x63caff));
  chassis.castShadow = true;
  var cabin = new THREE.Mesh(this._roundedBox(0.95, 0.42, 0.82, 0.1), ROPE.materials.plastic(0x142038));
  cabin.position.set(-0.1, 0.42, 0);
  this._car.add(chassis, cabin);

  var wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 20);
  var wheelMat = ROPE.materials.plastic(0x111118);
  [[-0.6, -0.24, 0.52], [0.6, -0.24, 0.52], [-0.6, -0.24, -0.52], [0.6, -0.24, -0.52]].forEach(function (pos) {
    var w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.x = PI / 2;
    w.position.set(pos[0], pos[1], pos[2]);
    this._car.add(w);
  }.bind(this));
  this._mainObject = this._car;
  this._add(this._car);

  /* Live Free-Body Force Arrows */
  this._arrMg = this._add(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 2.5, 0xff9f45, 0.45, 0.28));
  this._arrN  = this._add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 2.5, 0x63caff, 0.45, 0.28));
  this._arrFs = this._add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 1.5, 0xc084fc, 0.4, 0.24));
  this._arrFc = this._add(new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(), 2.0, 0xa8ff78, 0.4, 0.24));

  /* Fading Trail */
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

  this.camera.position.set(0, 18, 26);
  this.engine.orbit.target.set(0, 0, 0);
};

BankedRoadSim.prototype.reset = function () {
  this._st = 0;
  this._clearGhosts();
  this.angle = 0;
  this.radialDrift = 0;
  this.wellY = 0;
  this.trail = [];
  this._trailGeo.setDrawRange(0, 0);
};

BankedRoadSim.prototype._buildGui = function () {
  var self = this;
  this.gui = new lil.GUI({ title: 'Banked Road & Well of Death', container: document.getElementById('gui-container'), width: 320 });
  this.gui.add(this.p, 'mode', ['Banked Road', 'Well of Death']).name('Application').onChange(function () { self.reset(); });
  this.gui.add(this.p, 'radius', 6, 16, 0.5).name('Track Radius r (m)').onChange(function () { self._buildTrack(); self.reset(); });
  this.gui.add(this.p, 'bankDeg', 5, 42, 1).name('Banking Angle θ (°)').onChange(function () { self._buildTrack(); });
  this.gui.add(this.p, 'mu', 0.0, 0.8, 0.05).name('Friction μ_s');
  this.gui.add(this.p, 'speed', 2, 22, 0.2).name('Vehicle Speed v (m/s)');
  this.gui.add(this.p, 'mass', 500, 2500, 100).name('Mass m (kg)');
  this.gui.add({ reset: function () { self.reset(); } }, 'reset').name('↺ Reset');
};

BankedRoadSim.prototype.update = function (t, dt) {
  if (!SimBase.prototype.update.call(this, t, dt)) return;

  var p = this.p, isWell = p.mode === 'Well of Death';
  this._trackGroup.visible = !isWell;
  this._wellGroup.visible = isWell;

  var R = p.radius, g = p.g, v = p.speed;
  var th = p.bankDeg * PI / 180;
  var omega = v / R;
  this.angle += omega * dt;

  var radIn = new THREE.Vector3(-Math.cos(this.angle), 0, -Math.sin(this.angle));
  var tanDir = new THREE.Vector3(-Math.sin(this.angle), 0, Math.cos(this.angle));
  var up = new THREE.Vector3(0, 1, 0);

  if (!isWell) {
    var tanTh = Math.tan(th);
    var v0 = Math.sqrt(R * g * tanTh);
    var denomMax = 1 - p.mu * tanTh;
    var vMax = denomMax > 0.05 ? Math.sqrt(R * g * (tanTh + p.mu) / denomMax) : 99;
    var numMin = tanTh - p.mu;
    var vMin = numMin > 0 ? Math.sqrt(R * g * numMin / (1 + p.mu * tanTh)) : 0;

    if (v > vMax) this.radialDrift = Math.min(2.2, this.radialDrift + dt * 0.9);
    else if (v < vMin) this.radialDrift = Math.max(-2.2, this.radialDrift - dt * 0.9);
    else this.radialDrift = lerp(this.radialDrift, 0, clamp(dt * 4, 0, 1));

    var rCur = R + this.radialDrift;
    var yCur = this.radialDrift * Math.sin(th) + 0.55;
    var carPos = new THREE.Vector3(rCur * Math.cos(this.angle), yCur, rCur * Math.sin(this.angle));
    this._car.position.copy(carPos);

    /* Orient car along tangent and tilt by banking angle */
    var normalDir = up.clone().multiplyScalar(Math.cos(th)).add(radIn.clone().multiplyScalar(Math.sin(th))).normalize();
    var slopeIn = radIn.clone().multiplyScalar(Math.cos(th)).add(up.clone().multiplyScalar(-Math.sin(th))).normalize();
    var mat = new THREE.Matrix4().makeBasis(tanDir, normalDir, slopeIn.clone().negate());
    this._car.quaternion.setFromRotationMatrix(mat);

    /* Force vectors */
    this._setArr(this._arrMg, new THREE.Vector3(0, -1, 0), 2.4, carPos);
    this._setArr(this._arrN, normalDir, 2.4 / Math.cos(th), carPos);
    this._setArr(this._arrFc, radIn, clamp((v * v / (R * g)) * 2.2, 0.4, 4.0), carPos);

    var fsDiff = v - v0;
    if (Math.abs(fsDiff) < 0.25 || p.mu < 0.01) {
      this._arrFs.visible = false;
    } else {
      var fsDir = fsDiff > 0 ? slopeIn : slopeIn.clone().negate();
      this._setArr(this._arrFs, fsDir, clamp(Math.abs(fsDiff) * 0.35, 0.5, 2.2), carPos);
    }

    var stateMsg = v > vMax ? 'SKIDDING OUTWARD (v > v_max)!' : v < vMin ? 'SLIPPING INWARD (v < v_min)!' : Math.abs(v - v0) < 0.3 ? 'Optimum Speed (f_s = 0)' : v > v0 ? 'Friction acts DOWN incline' : 'Friction acts UP incline';
    document.getElementById('overlay-text').innerHTML =
      'Banked Road (' + stateMsg + '): Optimum speed v₀ = √(rg tanθ) needs zero friction. When v > v₀, static friction f_s assists centripetal force down the slope.';
    document.getElementById('formula-container').innerHTML =
      '<div class="formula-block"><div class="formula-label">Safety Speeds</div>' +
      'v₀ = √(rg tanθ) = ' + v0.toFixed(2) + ' m/s<br>' +
      'v_min = ' + vMin.toFixed(2) + ' m/s &nbsp;|&nbsp; v_max = ' + (vMax > 90 ? '∞' : vMax.toFixed(2) + ' m/s') + '</div>';
    document.getElementById('live-values').innerHTML = [
      { l: 'v', v: v.toFixed(1) + ' m/s' },
      { l: 'v₀', v: v0.toFixed(1) + ' m/s' },
      { l: 'Status', v: stateMsg }
    ].map(function (c) { return '<div class="live-chip">' + c.l + ': <span>' + c.v + '</span></div>'; }).join('');
  } else {
    var vMinWell = Math.sqrt((R * g) / Math.max(p.mu, 0.05));
    if (v < vMinWell) this.wellY = Math.max(-3.6, this.wellY - dt * 1.4);
    else this.wellY = lerp(this.wellY, 0, clamp(dt * 3, 0, 1));

    var wellPos = new THREE.Vector3((R - 0.55) * Math.cos(this.angle), this.wellY, (R - 0.55) * Math.sin(this.angle));
    this._car.position.copy(wellPos);
    var matW = new THREE.Matrix4().makeBasis(tanDir, radIn, up);
    this._car.quaternion.setFromRotationMatrix(matW);

    this._setArr(this._arrMg, new THREE.Vector3(0, -1, 0), 2.4, wellPos);
    this._setArr(this._arrN, radIn, clamp((v * v / (R * g)) * 2.0, 0.8, 4.2), wellPos);
    this._setArr(this._arrFs, new THREE.Vector3(0, 1, 0), 2.4, wellPos);
    this._arrFc.visible = false;

    document.getElementById('overlay-text').innerHTML =
      'Well of Death: Normal reaction N from the vertical wall provides centripetal force (N = mv²/r), while upward friction f_s = μ_s N balances weight mg.';
    document.getElementById('formula-container').innerHTML =
      '<div class="formula-block"><div class="formula-label">Well of Death</div>' +
      'v_min = √(rg / μ_s) = ' + vMinWell.toFixed(2) + ' m/s<br>' +
      'N = mv²/r = ' + ((p.mass * v * v / R) / 1000).toFixed(2) + ' kN</div>';
    document.getElementById('live-values').innerHTML = [
      { l: 'v', v: v.toFixed(1) + ' m/s' },
      { l: 'v_min', v: vMinWell.toFixed(1) + ' m/s' }
    ].map(function (c) { return '<div class="live-chip">' + c.l + ': <span>' + c.v + '</span></div>'; }).join('');
  }

  /* Update fading trail */
  this.trail.push(this._car.position.clone());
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
};

BankedRoadSim.prototype.getTheory = function () {
  return [
    '<div class="th-section"><span class="th-board-badge">Maharashtra HSC · 3–4 Marks (Most Repeated)</span>',
    '<div class="th-title">1. Vehicle on a Banked Curved Road</div>',
    '<p>Banking of roads raises the outer edge of a curved road over the inner edge at angle $\\theta$ so the horizontal component of normal reaction $N$ provides the required centripetal force.</p>',
    '<div class="th-step">Resolve normal reaction $N$ vertically and horizontally:$$N\\cos\\theta = mg \\quad \\text{and} \\quad N\\sin\\theta = \\frac{mv_0^2}{r}$$</div>',
    '<div class="th-step">Dividing the two equations gives the <strong>most safe (optimum) speed</strong> without friction:$$v_0 = \\sqrt{rg\\tan\\theta}$$</div>',
    '</div>',
    '<div class="th-section"><div class="th-title">2. Upper &amp; Lower Speed Limits with Friction ($\\mu_s$)</div>',
    '<div class="th-step"><strong>Maximum speed ($v_{\\max}$):</strong> For $v > v_0$, static friction $f_s$ acts <em>down the incline</em>:$$N\\cos\\theta = mg + f_s\\sin\\theta, \\quad N\\sin\\theta + f_s\\cos\\theta = \\frac{mv_{\\max}^2}{r}$$</div>',
    '<div class="th-step">Substituting $f_s = \\mu_s N$ yields:$$v_{\\max} = \\sqrt{rg\\left(\\frac{\\tan\\theta + \\mu_s}{1 - \\mu_s\\tan\\theta}\\right)}$$</div>',
    '<div class="th-step"><strong>Minimum speed ($v_{\\min}$):</strong> For $v < v_0$, $f_s$ acts <em>up the incline</em>:$$v_{\\min} = \\sqrt{rg\\left(\\frac{\\tan\\theta - \\mu_s}{1 + \\mu_s\\tan\\theta}\\right)}$$</div>',
    '</div>',
    '<div class="th-section"><span class="th-board-badge">2–3 Marks</span><div class="th-title">3. Well of Death (Cylindrical Wall)</div>',
    '<div class="th-step">Normal reaction acts horizontally inward: $N = \\frac{mv^2}{r}$, while upward static friction balances weight: $f_s = mg \\le \\mu_s N$.$$v_{\\min} = \\sqrt{\\frac{rg}{\\mu_s}}$$</div>',
    '</div>'
  ].join('');
};
