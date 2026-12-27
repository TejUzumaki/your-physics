/* ============================================================
   sims/rolling.js — Rolling Without Slipping on Incline (Phase 1)
   Maharashtra HSC Ch. 1: Rotational Dynamics
   Side-by-side 3D race: Solid Sphere vs Disc vs Ring
   ============================================================ */
function RollingSim(engine) {
  SimBase.call(this, engine);
  this.p = {
    inclineDeg: 22,
    length: 16.0,
    R: 0.75,
    g: 9.81
  };
  this._bodies = [];
}
RollingSim.prototype = Object.create(SimBase.prototype);
RollingSim.prototype.constructor = RollingSim;

RollingSim.prototype._setup = function () {
  var grid = new THREE.GridHelper(36, 36, 0x1a2a4a, 0x111a2e);
  grid.position.y = -7;
  this._add(grid);

  this._rampGroup = new THREE.Group();
  var ramp = new THREE.Mesh(
    this._roundedBox(18, 0.45, 7.5, 0.08),
    ROPE.materials.metalBrushed(0x22304a)
  );
  ramp.receiveShadow = true;
  this._rampGroup.add(ramp);

  var specs = [
    { name: 'Solid Sphere', k2r2: 0.4, color: 0xa8ff78, z: -2.2 },
    { name: 'Solid Disc',   k2r2: 0.5, color: 0x63caff, z:  0.0 },
    { name: 'Hollow Ring',  k2r2: 1.0, color: 0xff9f45, z:  2.2 }
  ];
  var R = this.p.R;
  this._bodies = specs.map(function (sp) {
    var g = new THREE.Group();
    var m;
    if (sp.name === 'Hollow Ring') {
      m = new THREE.Mesh(new THREE.TorusGeometry(R, 0.14, 18, 48), ROPE.materials.metalPolished(sp.color));
    } else if (sp.name === 'Solid Disc') {
      m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.34, 40), ROPE.materials.metalPolished(sp.color));
      m.rotation.x = PI / 2;
    } else {
      m = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 24), ROPE.materials.metalPolished(sp.color));
    }
    m.castShadow = true;
    var dot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), ROPE.materials.emissive(0xffffff, 0.9));
    dot.position.set(R * 0.72, 0, 0.22);
    g.add(m, dot);
    g.position.set(-7.5, R + 0.22, sp.z);
    this._rampGroup.add(g);
    return { name: sp.name, k2r2: sp.k2r2, group: g, s: 0, v: 0 };
  }.bind(this));

  this._mainObject = this._bodies[0].group;
  this._add(this._rampGroup);
  this._add(this._sprite('Green: Sphere | Cyan: Disc | Orange: Ring', 0, 6.2, 0, '#63caff'));

  this.camera.position.set(0, 8, 24);
  this.engine.orbit.target.set(0, 0, 0);
};

RollingSim.prototype.reset = function () {
  this._st = 0;
  this._clearGhosts();
  this._bodies.forEach(function (b) { b.s = 0; b.v = 0; });
};

RollingSim.prototype._buildGui = function () {
  var self = this;
  this.gui = new lil.GUI({ title: 'Rolling Without Slipping', container: document.getElementById('gui-container'), width: 320 });
  this.gui.add(this.p, 'inclineDeg', 8, 40, 1).name('Incline Angle θ (°)').onChange(function () { self.reset(); });
  this.gui.add(this.p, 'g', 1, 20, 0.1).name('Gravity g (m/s²)');
  this.gui.add({ reset: function () { self.reset(); } }, 'reset').name('↺ Reset Race');
};

RollingSim.prototype.update = function (t, dt) {
  if (!SimBase.prototype.update.call(this, t, dt)) return;

  var p = this.p;
  var th = p.inclineDeg * PI / 180;
  this._rampGroup.rotation.z = -th;

  this._bodies.forEach(function (b) {
    var a = (p.g * Math.sin(th)) / (1 + b.k2r2);
    if (b.s < 15.0) {
      b.v += a * dt;
      b.s += b.v * dt;
    }
    b.group.position.x = -7.5 + b.s;
    b.group.rotation.z = -b.s / p.R;
  });

  var bS = this._bodies[0], bD = this._bodies[1], bR = this._bodies[2];
  var aS = (p.g * Math.sin(th)) / 1.4;
  var aD = (p.g * Math.sin(th)) / 1.5;
  var aR = (p.g * Math.sin(th)) / 2.0;

  document.getElementById('overlay-text').innerHTML =
    'Rolling Without Slipping: Acceleration a = g sinθ / (1 + K²/R²). Solid Sphere (K²/R² = 2/5) wins because less gravitational PE is diverted into rotational KE.';
  document.getElementById('formula-container').innerHTML =
    '<div class="formula-block"><div class="formula-label">Incline Accelerations</div>' +
    'Sphere (2/5): a = ' + aS.toFixed(2) + ' m/s²<br>' +
    'Disc (1/2): a = ' + aD.toFixed(2) + ' m/s²<br>' +
    'Ring (1): a = ' + aR.toFixed(2) + ' m/s²</div>';
  document.getElementById('live-values').innerHTML = [
    { l: 'v_Sphere', v: bS.v.toFixed(2) + ' m/s' },
    { l: 'v_Disc', v: bD.v.toFixed(2) + ' m/s' },
    { l: 'v_Ring', v: bR.v.toFixed(2) + ' m/s' }
  ].map(function (c) { return '<div class="live-chip">' + c.l + ': <span>' + c.v + '</span></div>'; }).join('');
};

RollingSim.prototype.getTheory = function () {
  return [
    '<div class="th-section"><span class="th-board-badge">Maharashtra HSC · 3–4 Marks (High)</span>',
    '<div class="th-title">Rolling Motion on an Inclined Plane</div>',
    '<p>For pure rolling without slipping, $v_{\\text{cm}} = \\omega R$. Total kinetic energy is the sum of translational and rotational KE:</p>',
    '<div class="th-step">$$E = \\frac{1}{2}Mv^2 + \\frac{1}{2}I\\omega^2 = \\frac{1}{2}Mv^2\\left(1 + \\frac{K^2}{R^2}\\right)$$</div>',
    '<div class="th-step">Equating loss in gravitational potential energy $Mgh$ to gain in total KE:$$v = \\sqrt{\\frac{2gh}{1 + K^2/R^2}}$$</div>',
    '<div class="th-step">Differentiating or using $v^2 = 2as$ with $h = s\\sin\\theta$ gives linear acceleration down the incline:$$a = \\frac{g\\sin\\theta}{1 + K^2/R^2}$$</div>',
    '</div>'
  ].join('');
};
