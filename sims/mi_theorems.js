/* ============================================================
   sims/mi_theorems.js — Moment of Inertia, Theorems & L (Phase 1)
   Maharashtra HSC Ch. 1: Rotational Dynamics
   ============================================================ */
function MITheoremsSim(engine) {
  SimBase.call(this, engine);
  this.p = {
    mode: 'Parallel-Axis Theorem',
    shape: 'Disc',
    mass: 3.0,
    radius: 2.5,
    hOffset: 1.5,
    torque: 2.5
  };
  this.angle = 0;
  this.omega = 1.5;
}
MITheoremsSim.prototype = Object.create(SimBase.prototype);
MITheoremsSim.prototype.constructor = MITheoremsSim;

MITheoremsSim.prototype._factor = function (s) {
  if (s === 'Ring') return 1.0;
  if (s === 'Disc') return 0.5;
  if (s === 'Solid Sphere') return 0.4;
  if (s === 'Hollow Sphere') return 2 / 3;
  return 1 / 12; /* Thin Rod */
};

MITheoremsSim.prototype._buildBody = function () {
  if (this._bodyGroup) {
    this.scene.remove(this._bodyGroup);
    var idx = this._objs.indexOf(this._bodyGroup);
    if (idx > -1) this._objs.splice(idx, 1);
  }
  this._bodyGroup = new THREE.Group();
  var r = this.p.radius;
  var mat = ROPE.materials.metalPolished(0x63caff);
  var mesh;
  if (this.p.shape === 'Ring') {
    mesh = new THREE.Mesh(new THREE.TorusGeometry(r, 0.22, 24, 64), mat);
  } else if (this.p.shape === 'Disc') {
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.35, 48), mat);
    mesh.rotation.x = PI / 2;
  } else if (this.p.shape === 'Solid Sphere') {
    mesh = new THREE.Mesh(new THREE.SphereGeometry(r * 0.85, ROPE.quality.sphereHigh[0], ROPE.quality.sphereHigh[1]), mat);
  } else if (this.p.shape === 'Hollow Sphere') {
    mesh = new THREE.Mesh(new THREE.SphereGeometry(r * 0.85, 32, 20), new THREE.MeshStandardMaterial({
      color: 0x63caff, wireframe: true, metalness: 0.5, roughness: 0.3
    }));
  } else {
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, r * 2, 20), mat);
    mesh.rotation.z = PI / 2;
  }
  mesh.castShadow = true;
  this._bodyGroup.add(mesh);

  /* Polished brass marker spheres to visualize omega & radius */
  this._m1 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), ROPE.materials.metalPolished(0xff9f45));
  this._m1.position.set(r * 0.8, 0, 0.26);
  this._m2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), ROPE.materials.metalPolished(0xff9f45));
  this._m2.position.set(-r * 0.8, 0, 0.26);
  this._bodyGroup.add(this._m1, this._m2);

  this._mainObject = this._bodyGroup;
  this._add(this._bodyGroup);
};

MITheoremsSim.prototype._setup = function () {
  var grid = new THREE.GridHelper(32, 32, 0x1a2a4a, 0x111a2e);
  grid.position.y = -6;
  this._add(grid);

  /* Axis O (fixed rotation axis) & Axis C (CM axis) */
  this._axisO = this._add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 9, 16), ROPE.materials.metalPolished(0xa8ff78)));
  this._axisO.rotation.x = PI / 2;
  this._axisC = this._add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 8, 16), ROPE.materials.metalBrushed(0xff9f45)));
  this._axisC.rotation.x = PI / 2;

  /* Perpendicular Axes (X & Y in plane) */
  this._perpX = this._add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 8, 12), ROPE.materials.emissive(0xff9f45, 0.6)));
  this._perpX.rotation.z = PI / 2;
  this._perpY = this._add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 8, 12), ROPE.materials.emissive(0xc084fc, 0.6)));

  this._omegaArrow = this._add(new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 0), 3, 0xa8ff78, 0.45, 0.28));

  this._buildBody();
  this.camera.position.set(0, 8, 22);
  this.engine.orbit.target.set(0, 0, 0);
};

MITheoremsSim.prototype.reset = function () {
  this._st = 0;
  this._clearGhosts();
  this.angle = 0;
  this.omega = this.p.mode === 'Conservation of L' ? 2.5 : 1.0;
};

MITheoremsSim.prototype._buildGui = function () {
  var self = this;
  this.gui = new lil.GUI({ title: 'MI & Theorems Lab', container: document.getElementById('gui-container'), width: 320 });
  this.gui.add(this.p, 'mode', ['Parallel-Axis Theorem', 'Perpendicular-Axis Theorem', 'Conservation of L']).name('Concept').onChange(function () { self.reset(); });
  this.gui.add(this.p, 'shape', ['Disc', 'Ring', 'Solid Sphere', 'Hollow Sphere', 'Thin Rod']).name('Rigid Body').onChange(function () { self._buildBody(); });
  this.gui.add(this.p, 'mass', 0.5, 10, 0.5).name('Mass M (kg)');
  this.gui.add(this.p, 'radius', 1.0, 4.0, 0.1).name('Radius / ½L (m)').onChange(function () { self._buildBody(); });
  this.gui.add(this.p, 'hOffset', 0.0, 3.0, 0.1).name('Axis Offset h (m)');
  this.gui.add(this.p, 'torque', -6, 6, 0.5).name('Torque τ (N·m)');
  this.gui.add({ reset: function () { self.reset(); } }, 'reset').name('↺ Reset');
};

MITheoremsSim.prototype.update = function (t, dt) {
  if (!SimBase.prototype.update.call(this, t, dt)) return;

  var p = this.p;
  var k = this._factor(p.shape);
  var Icm = p.shape === 'Thin Rod' ? k * p.mass * (2 * p.radius) * (2 * p.radius) : k * p.mass * p.radius * p.radius;
  var h = p.mode === 'Parallel-Axis Theorem' ? p.hOffset : 0;
  var I = Icm + p.mass * h * h;

  var isPerp = p.mode === 'Perpendicular-Axis Theorem';
  this._perpX.visible = isPerp;
  this._perpY.visible = isPerp;
  this._axisC.visible = p.mode === 'Parallel-Axis Theorem' && h > 0.05;

  if (p.mode === 'Conservation of L') {
    var L0 = 15.0;
    this.omega = clamp(L0 / Math.max(Icm, 0.2), -14, 14);
  } else {
    var alpha = p.torque / Math.max(I, 0.1);
    this.omega = clamp(this.omega + alpha * dt, -14, 14);
  }
  this.angle += this.omega * dt;

  this._bodyGroup.position.set(h * Math.cos(this.angle), h * Math.sin(this.angle), 0);
  this._bodyGroup.rotation.z = this.angle;
  this._axisC.position.copy(this._bodyGroup.position);

  var dirZ = this.omega >= 0 ? 1 : -1;
  this._setArr(this._omegaArrow, new THREE.Vector3(0, 0, dirZ), clamp(Math.abs(this.omega) * 0.6 + 0.5, 0.6, 5), new THREE.Vector3(0, 0, 0));

  var L = I * this.omega;
  var K = 0.5 * I * this.omega * this.omega;
  document.getElementById('overlay-text').innerHTML =
    p.mode === 'Conservation of L'
      ? 'Conservation of Angular Momentum: With zero external torque (τ = 0), L = Iω remains constant—reducing radius decreases I and increases ω!'
      : p.mode === 'Perpendicular-Axis Theorem'
        ? 'Perpendicular-Axis Theorem (Planar Lamina): I_z = I_x + I_y. For a disc, I_x = I_y = ¼MR², so I_z = ½MR².'
        : 'Parallel-Axis Theorem: I_O = I_C + Mh². Shifting the rotation axis away from the centre of mass increases MI quadratically with h.';

  document.getElementById('formula-container').innerHTML =
    '<div class="formula-block"><div class="formula-label">Moment of Inertia</div>' +
    'I_C = ' + Icm.toFixed(2) + ' kg·m² &nbsp;|&nbsp; Mh² = ' + (p.mass * h * h).toFixed(2) + ' kg·m²<br>' +
    'I_O = I_C + Mh² = ' + I.toFixed(2) + ' kg·m²<br>' +
    'L = Iω = ' + L.toFixed(2) + ' kg·m²/s &nbsp;|&nbsp; K = ½Iω² = ' + K.toFixed(2) + ' J</div>';

  document.getElementById('live-values').innerHTML = [
    { l: 'I_O', v: I.toFixed(2) + ' kg·m²' },
    { l: 'ω', v: this.omega.toFixed(2) + ' rad/s' },
    { l: 'K_rot', v: K.toFixed(1) + ' J' }
  ].map(function (c) { return '<div class="live-chip">' + c.l + ': <span>' + c.v + '</span></div>'; }).join('');
};

MITheoremsSim.prototype.getTheory = function () {
  return [
    '<div class="th-section"><span class="th-board-badge">Maharashtra HSC · 3–4 Marks (Very High)</span>',
    '<div class="th-title">1. Theorem of Parallel Axes</div>',
    '<p>The moment of inertia $I_O$ of a body about any axis is equal to the sum of its MI $I_C$ about a parallel axis through its centre of mass and $Mh^2$:$$I_O = I_C + Mh^2$$</p>',
    '<div class="th-step"><strong>Proof:</strong> For mass element $dm$ at distance $x$ from $C$: $I_O = \\int (x + h)^2\\,dm = \\int x^2\\,dm + 2h\\int x\\,dm + h^2\\int dm = I_C + 0 + Mh^2$.</div>',
    '</div>',
    '<div class="th-section"><span class="th-board-badge">3 Marks</span><div class="th-title">2. Theorem of Perpendicular Axes</div>',
    '<p>For a planar lamina, the MI about an axis perpendicular to its plane equals the sum of MIs about two mutually perpendicular axes in the plane intersecting at the same point:$$I_z = I_x + I_y$$</p>',
    '</div>',
    '<div class="th-section"><span class="th-board-badge">2–3 Marks</span><div class="th-title">3. Conservation of Angular Momentum</div>',
    '<p>Since $\\vec{\\tau} = \\frac{d\\vec{L}}{dt}$, if external torque $\\vec{\\tau} = 0$, then $\\vec{L} = I\\vec{\\omega} = \\text{constant}$:$$I_1\\omega_1 = I_2\\omega_2$$</p>',
    '</div>'
  ].join('');
};
