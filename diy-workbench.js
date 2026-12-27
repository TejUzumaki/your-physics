/* ============================================================
   diy-workbench.js — R.O.P.E. Your Physics: DIY Simulation Builder
   Categorized scrollable visual SVG Part Library, Snap/Connect
   Assembly, Contextual Inspector, and Real-Time Physics Solver.
   ZERO EMOJIS — custom SVG illustrations + Lucide SVG icons.
   ============================================================ */
function DIYWorkbenchSim(engine) {
  SimBase.call(this, engine);
  this.p = {
    gravityEnabled: true,
    g: 9.81,
    damping: 0.05,
    showVectors: true
  };
  this.parts = [];
  this.links = [];
  this.selectedId = null;
  this.toolMode = 'select'; /* 'select' | 'connect' */
  this._connectFromId = null;
  this._nextId = 1;
  this._draggingId = null;
  this._raycaster = new THREE.Raycaster();
  this._pointer = new THREE.Vector2();
  this._dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  this._uiNodes = [];
  this._world = null;
  this._accum = 0;
}
DIYWorkbenchSim.prototype = Object.create(SimBase.prototype);
DIYWorkbenchSim.prototype.constructor = DIYWorkbenchSim;

DIYWorkbenchSim.prototype._PART_CATALOG = [
  {
    category: 'Anchors & Axes',
    items: [
      {
        type: 'pivot', name: 'Pivot Bearing', tag: 'Fixed',
        svg: '<svg viewBox="0 0 64 48"><rect x="14" y="6" width="36" height="10" rx="3" fill="#475569" stroke="#94a3b8" stroke-width="1.5"/><circle cx="32" cy="24" r="9" fill="none" stroke="#63caff" stroke-width="3"/><circle cx="32" cy="24" r="3" fill="#e2e8f0"/></svg>'
      },
      {
        type: 'axis', name: 'Rotation Axis', tag: 'Z-Axis',
        svg: '<svg viewBox="0 0 64 48"><line x1="32" y1="6" x2="32" y2="42" stroke="#a8ff78" stroke-width="3" stroke-linecap="round"/><path d="M20 18 A14 6 0 1 0 44 18" fill="none" stroke="#63caff" stroke-width="2" stroke-dasharray="3 2"/><polygon points="44,14 48,20 40,20" fill="#63caff"/></svg>'
      }
    ]
  },
  {
    category: 'Rigid Bodies',
    items: [
      {
        type: 'disc', name: 'Solid Disc', tag: '½MR²',
        svg: '<svg viewBox="0 0 64 48"><circle cx="32" cy="24" r="17" fill="#1e3a5f" stroke="#63caff" stroke-width="2.5"/><circle cx="32" cy="24" r="3" fill="#94a3b8"/><circle cx="43" cy="24" r="3.5" fill="#ff9f45"/></svg>'
      },
      {
        type: 'ring', name: 'Hollow Ring', tag: 'MR²',
        svg: '<svg viewBox="0 0 64 48"><circle cx="32" cy="24" r="16" fill="none" stroke="#c084fc" stroke-width="5.5"/><circle cx="48" cy="24" r="3" fill="#a8ff78"/></svg>'
      },
      {
        type: 'sphere', name: 'Solid Sphere', tag: '⅖MR²',
        svg: '<svg viewBox="0 0 64 48"><defs><radialGradient id="sg" cx="38%" cy="35%"><stop offset="0%" stop-color="#a5f3fc"/><stop offset="100%" stop-color="#1d4ed8"/></radialGradient></defs><circle cx="32" cy="24" r="16" fill="url(#sg)"/><ellipse cx="32" cy="24" rx="16" ry="5" fill="none" stroke="#e0f2fe" stroke-width="1.2" stroke-dasharray="3 2"/></svg>'
      },
      {
        type: 'rod', name: 'Thin Rod', tag: '1/12 ML²',
        svg: '<svg viewBox="0 0 64 48"><rect x="8" y="21" width="48" height="6" rx="3" fill="#63caff"/><circle cx="32" cy="24" r="2.5" fill="#0f172a"/></svg>'
      },
      {
        type: 'bob', name: 'Brass Bob', tag: 'Point m',
        svg: '<svg viewBox="0 0 64 48"><circle cx="32" cy="25" r="13" fill="#d97706" stroke="#fbbf24" stroke-width="2"/><ellipse cx="32" cy="25" rx="13" ry="4" fill="none" stroke="#fef3c7" stroke-width="1.3"/><circle cx="32" cy="10" r="2.5" fill="#94a3b8"/></svg>'
      },
      {
        type: 'mass', name: 'Point Mass', tag: 'mr²',
        svg: '<svg viewBox="0 0 64 48"><rect x="20" y="12" width="24" height="24" rx="5" fill="#15803d" stroke="#a8ff78" stroke-width="2"/><circle cx="32" cy="24" r="3.5" fill="#ecfccb"/></svg>'
      }
    ]
  },
  {
    category: 'Links & Connectors',
    items: [
      {
        type: 'connect', name: 'String / Rod Link', tag: 'L = const',
        svg: '<svg viewBox="0 0 64 48"><circle cx="16" cy="14" r="5" fill="#63caff"/><circle cx="48" cy="34" r="6" fill="#ff9f45"/><line x1="20" y1="16.5" x2="43" y2="31" stroke="#e2e8f0" stroke-width="2.5"/></svg>'
      }
    ]
  },
  {
    category: 'Tracks & Ramps',
    items: [
      {
        type: 'ramp', name: 'Inclined Ramp', tag: 'Angle θ',
        svg: '<svg viewBox="0 0 64 48"><polygon points="10,38 54,38 10,14" fill="#1e293b" stroke="#63caff" stroke-width="2"/><path d="M40 38 A14 14 0 0 0 43 31" fill="none" stroke="#ff9f45" stroke-width="2"/></svg>'
      }
    ]
  }
];

DIYWorkbenchSim.prototype._setup = function () {
  var grid = new THREE.GridHelper(44, 44, 0x1a2a4a, 0x111a2e);
  grid.position.y = -7;
  this._add(grid);

  /* Solid visual floor matching Rapier ground collider at y = -7 */
  var floor = this._add(new THREE.Mesh(
    new THREE.BoxGeometry(44, 0.5, 44),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.15, transparent: true, opacity: 0.7 })
  ));
  floor.position.y = -7.25;
  floor.receiveShadow = true;

  this._initRapierWorld();
  this._mountWorkspacePanels();
  this._bindCanvasEvents();
  this.loadTemplate('pendulum');

  var self = this;
  this._onRapierReady = function () {
    self._rebuildRapierFromScene();
  };
  window.addEventListener('rapier-ready', this._onRapierReady);

  this.camera.position.set(0, 4, 24);
  this.engine.orbit.target.set(0, 0, 0);
};

DIYWorkbenchSim.prototype._initRapierWorld = function () {
  if (!window.RAPIER) { this._world = null; return; }
  var R = window.RAPIER;
  var gy = this.p.gravityEnabled ? -this.p.g : 0;
  this._world = new R.World({ x: 0, y: gy, z: 0 });
  /* Ground floor collider */
  this._world.createCollider(R.ColliderDesc.cuboid(22, 0.25, 22).setTranslation(0, -7.25, 0).setRestitution(0.4).setFriction(0.6));
};

DIYWorkbenchSim.prototype._createRapierBodyForPart = function (part) {
  if (!this._world || !window.RAPIER) return;
  var R = window.RAPIER;
  var desc = part.fixed ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic();
  desc.setTranslation(part.pos.x, part.pos.y, part.pos.z)
      .setLinearDamping(this.p.damping)
      .setAngularDamping(this.p.damping);
  var body = this._world.createRigidBody(desc);
  if (part.angle) {
    var q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), part.angle);
    body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
  }
  if (!part.fixed && part.omega) {
    body.setAngvel({ x: 0, y: 0, z: part.omega }, true);
  }

  var colDesc;
  if (part.type === 'ramp') {
    colDesc = R.ColliderDesc.cuboid(7, 0.225, 2.25).setFriction(0.6).setRestitution(0.2);
  } else if (part.type === 'disc' || part.type === 'ring') {
    colDesc = R.ColliderDesc.cylinder(0.16, part.radius).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 });
  } else if (part.type === 'rod') {
    colDesc = R.ColliderDesc.cuboid(part.radius, 0.14, 0.14);
  } else if (part.type === 'pivot' || part.type === 'axis') {
    colDesc = R.ColliderDesc.ball(0.28);
  } else if (part.type === 'sphere') {
    colDesc = R.ColliderDesc.ball(part.radius * 0.45);
  } else {
    colDesc = R.ColliderDesc.ball(0.5);
  }
  colDesc.setMass(Math.max(0.1, part.mass)).setRestitution(0.45).setFriction(0.4);
  this._world.createCollider(colDesc, body);
  part.rBody = body;
};

DIYWorkbenchSim.prototype._createRapierJointForLink = function (link) {
  if (!this._world || !window.RAPIER) return;
  var a = this._findPart(link.aId), b = this._findPart(link.bId);
  if (!a || !b || !a.rBody || !b.rBody) return;
  var R = window.RAPIER;
  var d = new THREE.Vector3().subVectors(a.pos, b.pos);
  var jData = R.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: d.x, y: d.y, z: d.z });
  link.rJoint = this._world.createImpulseJoint(jData, a.rBody, b.rBody, true);
};

DIYWorkbenchSim.prototype._rebuildRapierFromScene = function () {
  if (!window.RAPIER) return;
  this._initRapierWorld();
  var self = this;
  this.parts.forEach(function (pt) { self._createRapierBodyForPart(pt); });
  this.links.forEach(function (lk) { self._createRapierJointForLink(lk); });
};

DIYWorkbenchSim.prototype._mountWorkspacePanels = function () {
  var self = this;
  ['diy-library-dock', 'diy-inspector-dock'].forEach(function (id) {
    var old = document.getElementById(id);
    if (old) old.remove();
  });

  var app = document.getElementById('app');

  /* LEFT DOCK: Categorized Scrollable Visual Part Library */
  var lib = document.createElement('aside');
  lib.id = 'diy-library-dock';
  lib.setAttribute('aria-label', 'Part Library');

  var html = [
    '<div class="diy-dock-hdr">',
    '  <span class="diy-dock-title">PART LIBRARY</span>',
    '  <input type="search" id="diy-part-search" placeholder="Search parts..." aria-label="Search parts">',
    '</div>',
    '<div class="diy-tpl-strip">',
    '  <span class="diy-sec-lbl">STARTER TEMPLATES</span>',
    '  <div class="diy-tpl-row">',
    '    <button type="button" data-tpl="blank">Blank</button>',
    '    <button type="button" data-tpl="pendulum">Pendulum</button>',
    '    <button type="button" data-tpl="double">Double Pend.</button>',
    '    <button type="button" data-tpl="rotor">MI Rotor</button>',
    '    <button type="button" data-tpl="incline">Incline</button>',
    '  </div>',
    '</div>',
    '<div class="diy-lib-scroll" id="diy-lib-scroll">'
  ];

  this._PART_CATALOG.forEach(function (cat) {
    html.push('<div class="diy-cat-group" data-cat="' + cat.category + '">');
    html.push('  <div class="diy-sec-lbl">' + cat.category + '</div>');
    html.push('  <div class="diy-part-grid">');
    cat.items.forEach(function (item) {
      var isConn = item.type === 'connect';
      html.push(
        '<button type="button" class="diy-part-card" data-part="' + item.type + '" data-name="' + item.name.toLowerCase() + '"' +
        (isConn ? ' id="diy-connect-card"' : '') + '>',
        '  <div class="diy-card-thumb">' + item.svg + '</div>',
        '  <div class="diy-card-meta">',
        '    <span class="diy-card-name">' + item.name + '</span>',
        '    <span class="diy-card-tag">' + item.tag + '</span>',
        '  </div>',
        '</button>'
      );
    });
    html.push('  </div></div>');
  });
  html.push('</div>');
  lib.innerHTML = html.join('');
  app.appendChild(lib);
  this._uiNodes.push(lib);

  /* RIGHT DOCK: Contextual Inspector & Live Telemetry */
  var insp = document.createElement('aside');
  insp.id = 'diy-inspector-dock';
  insp.setAttribute('aria-label', 'Part Inspector');
  insp.innerHTML = [
    '<div class="diy-dock-hdr">',
    '  <span class="diy-dock-title">INSPECTOR</span>',
    '  <button type="button" id="diy-clear-board-btn" title="Clear all parts">Clear Board</button>',
    '</div>',
    '<div class="diy-gravity-bar">',
    '  <span>World Gravity</span>',
    '  <button type="button" id="diy-gravity-toggle" class="diy-grav-btn">Gravity: ON (9.81)</button>',
    '</div>',
    '<div id="diy-inspector-body" class="diy-insp-body">',
    '  <p class="diy-empty-msg">Select a part on the board to edit its mass, torque, or pin it in space.</p>',
    '</div>',
    '<div class="diy-telemetry" id="diy-telemetry"></div>'
  ].join('');
  app.appendChild(insp);
  this._uiNodes.push(insp);

  var gravBtn = document.getElementById('diy-gravity-toggle');
  if (gravBtn) {
    gravBtn.addEventListener('click', function () {
      self.p.gravityEnabled = !self.p.gravityEnabled;
      gravBtn.textContent = self.p.gravityEnabled ? 'Gravity: ON (' + self.p.g.toFixed(2) + ')' : 'Zero-G (OFF)';
      gravBtn.classList.toggle('zero-g', !self.p.gravityEnabled);
      if (self._world) {
        self._world.gravity = { x: 0, y: self.p.gravityEnabled ? -self.p.g : 0, z: 0 };
        self.parts.forEach(function (pt) { if (pt.rBody) pt.rBody.wakeUp(); });
      }
    });
  }

  /* Wire Part Cards */
  lib.querySelectorAll('.diy-part-card').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var type = btn.getAttribute('data-part');
      if (type === 'connect') {
        self.toolMode = self.toolMode === 'connect' ? 'select' : 'connect';
        self._connectFromId = null;
        self._updateToolButtons();
        self._setStatusMsg(self.toolMode === 'connect'
          ? 'Connect Mode: Click the 1st part, then click the 2nd part to link them.'
          : 'Select Mode: Drag parts on the board.');
        return;
      }
      self.toolMode = 'select';
      self._connectFromId = null;
      self._updateToolButtons();
      var rx = (Math.random() - 0.5) * 6;
      var ry = 1.5 + (Math.random() - 0.5) * 3;
      var part = self.addPart(type, new THREE.Vector3(rx, ry, 0));
      self.selectPart(part.id);
    });
  });

  /* Wire Templates */
  lib.querySelectorAll('[data-tpl]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      self.loadTemplate(btn.getAttribute('data-tpl'));
    });
  });

  /* Wire Search */
  var searchEl = document.getElementById('diy-part-search');
  if (searchEl) {
    searchEl.addEventListener('input', function () {
      var q = searchEl.value.trim().toLowerCase();
      lib.querySelectorAll('.diy-part-card').forEach(function (card) {
        var match = !q || card.getAttribute('data-name').indexOf(q) > -1;
        card.style.display = match ? 'flex' : 'none';
      });
      lib.querySelectorAll('.diy-cat-group').forEach(function (grp) {
        var anyVis = Array.prototype.some.call(grp.querySelectorAll('.diy-part-card'), function (c) {
          return c.style.display !== 'none';
        });
        grp.style.display = anyVis ? 'block' : 'none';
      });
    });
  }

  var clrBtn = document.getElementById('diy-clear-board-btn');
  if (clrBtn) clrBtn.addEventListener('click', function () { self.loadTemplate('blank'); });
};

DIYWorkbenchSim.prototype._updateToolButtons = function () {
  var c = document.getElementById('diy-connect-card');
  if (c) c.classList.toggle('active', this.toolMode === 'connect');
};

DIYWorkbenchSim.prototype._setStatusMsg = function (msg) {
  var body = document.getElementById('diy-inspector-body');
  if (body) body.innerHTML = '<p class="diy-empty-msg">' + msg + '</p>';
};

DIYWorkbenchSim.prototype.addPart = function (type, pos, opts) {
  opts = opts || {};
  var id = 'p' + (this._nextId++);
  var mesh;
  var fixed = (type === 'pivot' || type === 'axis' || type === 'ramp');
  var mass = opts.mass !== undefined ? opts.mass : (type === 'disc' || type === 'ring' || type === 'sphere' ? 3.0 : 1.0);
  var radius = opts.radius !== undefined ? opts.radius : (type === 'bob' || type === 'mass' ? 0.55 : 2.2);
  var angle = opts.angle !== undefined ? opts.angle : (type === 'ramp' ? -0.35 : 0);

  if (type === 'pivot') {
    mesh = new THREE.Group();
    var br = new THREE.Mesh(this._roundedBox(1.2, 0.5, 0.8, 0.08), ROPE.materials.metalBrushed(0x445566));
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 14, 28), ROPE.materials.metalPolished(0xaabbcc));
    ring.position.y = -0.25;
    mesh.add(br, ring);
  } else if (type === 'bob') {
    mesh = new THREE.Group();
    var sph = new THREE.Mesh(new THREE.SphereGeometry(0.55, 36, 20), ROPE.materials.metalPolished(0xff9f45));
    var band = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 10, 36), ROPE.materials.metalPolished(0xcc7733));
    mesh.add(sph, band);
  } else if (type === 'axis') {
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 8, 16), ROPE.materials.metalPolished(0xa8ff78));
    mesh.rotation.x = PI / 2;
  } else if (type === 'disc') {
    mesh = new THREE.Group();
    var d = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.32, 40), ROPE.materials.metalPolished(0x63caff));
    d.rotation.x = PI / 2;
    var dot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), ROPE.materials.emissive(0xff9f45, 0.8));
    dot.position.set(radius * 0.72, 0, 0.24);
    mesh.add(d, dot);
  } else if (type === 'ring') {
    mesh = new THREE.Group();
    var rg = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.2, 18, 48), ROPE.materials.metalPolished(0xc084fc));
    var dotR = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), ROPE.materials.emissive(0xa8ff78, 0.8));
    dotR.position.set(radius, 0, 0.24);
    mesh.add(rg, dotR);
  } else if (type === 'sphere') {
    mesh = new THREE.Group();
    var sp = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.45, 36, 20), ROPE.materials.metalPolished(0x63caff));
    var eq = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.45, 0.04, 10, 36), ROPE.materials.metalPolished(0xff9f45));
    mesh.add(sp, eq);
  } else if (type === 'rod') {
    mesh = new THREE.Group();
    var rod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, radius * 2, 16), ROPE.materials.metalPolished(0x63caff));
    rod.rotation.z = PI / 2;
    mesh.add(rod);
  } else if (type === 'ramp') {
    mesh = new THREE.Mesh(this._roundedBox(14, 0.45, 4.5, 0.08), ROPE.materials.metalBrushed(0x22304a));
    mesh.rotation.z = angle;
  } else {
    mesh = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 16), ROPE.materials.emissive(0xa8ff78, 0.85));
  }

  mesh.position.copy(pos);
  mesh.userData.partId = id;
  mesh.traverse(function (ch) { ch.userData.partId = id; });
  this._add(mesh);

  var arrow = this._add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), pos.clone(), 1.5, 0x63caff, 0.35, 0.2));
  arrow.visible = false;

  var part = {
    id: id,
    type: type,
    name: type.charAt(0).toUpperCase() + type.slice(1) + ' #' + id.slice(1),
    pos: pos.clone(),
    initPos: pos.clone(),
    vel: (opts.vel ? opts.vel.clone() : new THREE.Vector3()),
    mass: mass,
    radius: radius,
    angle: angle,
    initAngle: angle,
    omega: opts.omega !== undefined ? opts.omega : (type === 'disc' || type === 'ring' || type === 'rod' ? 1.5 : 0),
    torque: opts.torque !== undefined ? opts.torque : 0,
    fixed: fixed,
    axisId: opts.axisId || null,
    mesh: mesh,
    arrow: arrow
  };
  this.parts.push(part);

  if ((type === 'disc' || type === 'ring' || type === 'sphere' || type === 'rod' || type === 'mass') && !part.axisId) {
    this._snapToNearestAxis(part);
  }
  this._createRapierBodyForPart(part);
  return part;
};

DIYWorkbenchSim.prototype._snapToNearestAxis = function (part) {
  var best = null, bestD = 3.8;
  for (var i = 0; i < this.parts.length; i++) {
    var ax = this.parts[i];
    if (ax.type !== 'axis') continue;
    var d = part.pos.distanceTo(ax.pos);
    if (d < bestD) { bestD = d; best = ax; }
  }
  if (best) {
    part.axisId = best.id;
    part.offsetVec = new THREE.Vector3().subVectors(part.pos, best.pos);
  } else {
    part.axisId = null;
  }
};

DIYWorkbenchSim.prototype.addLink = function (aId, bId) {
  if (!aId || !bId || aId === bId) return null;
  var a = this._findPart(aId), b = this._findPart(bId);
  if (!a || !b) return null;
  var len = Math.max(0.5, a.pos.distanceTo(b.pos));
  var mesh = this._add(new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 1, 10),
    ROPE.materials.metalPolished(0xaabbcc)
  ));
  var link = { id: 'l' + (this._nextId++), aId: aId, bId: bId, length: len, mesh: mesh };
  this.links.push(link);
  this._syncLinkMesh(link, a, b);
  this._createRapierJointForLink(link);
  return link;
};

DIYWorkbenchSim.prototype._syncLinkMesh = function (link, a, b) {
  var dir = new THREE.Vector3().subVectors(b.pos, a.pos);
  var len = Math.max(dir.length(), 0.01);
  link.mesh.position.copy(a.pos).addScaledVector(dir, 0.5);
  link.mesh.scale.y = len;
  link.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
};

DIYWorkbenchSim.prototype._findPart = function (id) {
  for (var i = 0; i < this.parts.length; i++) if (this.parts[i].id === id) return this.parts[i];
  return null;
};

DIYWorkbenchSim.prototype.clearBoard = function () {
  var self = this;
  this.parts.forEach(function (p) {
    self.scene.remove(p.mesh);
    self.scene.remove(p.arrow);
  });
  this.links.forEach(function (l) {
    self.scene.remove(l.mesh);
  });
  this.parts = [];
  this.links = [];
  this.selectedId = null;
  this._connectFromId = null;
  this._initRapierWorld();
};

DIYWorkbenchSim.prototype.loadTemplate = function (tpl) {
  this.clearBoard();
  this._st = 0;
  if (tpl === 'pendulum') {
    var pv = this.addPart('pivot', new THREE.Vector3(0, 5, 0));
    var bb = this.addPart('bob', new THREE.Vector3(3.2, 1.2, 0), { mass: 1.5 });
    this.addLink(pv.id, bb.id);
    this.selectPart(bb.id);
  } else if (tpl === 'double') {
    var p0 = this.addPart('pivot', new THREE.Vector3(0, 5.5, 0));
    var b1 = this.addPart('bob', new THREE.Vector3(2.5, 2.5, 0), { mass: 1.5 });
    var b2 = this.addPart('bob', new THREE.Vector3(4.5, -0.5, 0), { mass: 1.0 });
    this.addLink(p0.id, b1.id);
    this.addLink(b1.id, b2.id);
    this.selectPart(b2.id);
  } else if (tpl === 'rotor') {
    var ax = this.addPart('axis', new THREE.Vector3(0, 0, 0));
    var dc = this.addPart('disc', new THREE.Vector3(0, 0, 0), { mass: 3.0, radius: 2.5, omega: 1.5, torque: 1.5, axisId: ax.id });
    var ms = this.addPart('mass', new THREE.Vector3(2.2, 0, 0), { mass: 1.2, axisId: ax.id });
    ms.offsetVec = new THREE.Vector3(2.2, 0, 0);
    this.selectPart(dc.id);
  } else if (tpl === 'incline') {
    var rmp = this.addPart('ramp', new THREE.Vector3(0, -1, 0), { angle: -0.35 });
    var sph = this.addPart('sphere', new THREE.Vector3(-4.5, 1.6, 0), { mass: 2.0, radius: 2.0 });
    this.selectPart(sph.id);
  } else {
    this._setStatusMsg('Blank Board: Pull any part from the visual Part Library on the left.');
  }
};

DIYWorkbenchSim.prototype.selectPart = function (id) {
  this.selectedId = id;
  var part = this._findPart(id);
  var body = document.getElementById('diy-inspector-body');
  if (!body || !part) return;
  var self = this;
  body.innerHTML = [
    '<div class="diy-insp-name">' + part.name + ' <span class="diy-insp-type">' + part.type.toUpperCase() + '</span></div>',
    '<button type="button" id="diy-fixed-toggle" class="diy-toggle-btn' + (part.fixed ? ' is-fixed' : '') + '">' +
    (part.fixed ? 'State: Fixed in Space (Static)' : 'State: Dynamic Physics') + '</button>',
    '<label class="diy-field"><span>Mass (kg)</span><input type="number" id="diy-in-m" step="0.5" min="0.1" max="20" value="' + part.mass + '"></label>',
    '<label class="diy-field"><span>Radius (m)</span><input type="number" id="diy-in-r" step="0.2" min="0.3" max="5" value="' + part.radius + '"></label>',
    '<label class="diy-field"><span>Torque τ (N·m)</span><input type="number" id="diy-in-t" step="0.5" min="-10" max="10" value="' + part.torque + '"></label>',
    '<label class="diy-field"><span>Angular ω (rad/s)</span><input type="number" id="diy-in-w" step="0.5" min="-15" max="15" value="' + part.omega.toFixed(1) + '"></label>',
    '<button type="button" id="diy-push-btn" class="diy-push-btn">Apply Impulse (+X)</button>',
    '<button type="button" id="diy-del-btn" class="diy-del-btn">Remove Part</button>'
  ].join('');

  document.getElementById('diy-fixed-toggle').addEventListener('click', function () {
    part.fixed = !part.fixed;
    if (part.rBody && window.RAPIER) {
      part.rBody.setBodyType(part.fixed ? window.RAPIER.RigidBodyType.Fixed : window.RAPIER.RigidBodyType.Dynamic, true);
    }
    self.selectPart(part.id);
  });
  document.getElementById('diy-in-m').addEventListener('change', function (e) {
    part.mass = Math.max(0.1, parseFloat(e.target.value) || 1);
    if (part.rBody) part.rBody.setAdditionalMass(part.mass, true);
  });
  document.getElementById('diy-in-r').addEventListener('change', function (e) { part.radius = Math.max(0.3, parseFloat(e.target.value) || 1); });
  document.getElementById('diy-in-t').addEventListener('change', function (e) { part.torque = parseFloat(e.target.value) || 0; });
  document.getElementById('diy-in-w').addEventListener('change', function (e) {
    part.omega = parseFloat(e.target.value) || 0;
    if (part.rBody && !part.fixed) part.rBody.setAngvel({ x: 0, y: 0, z: part.omega }, true);
  });
  document.getElementById('diy-push-btn').addEventListener('click', function () {
    if (part.fixed) return;
    if (part.rBody) part.rBody.applyImpulse({ x: 4 * part.mass, y: 2 * part.mass, z: 0 }, true);
    else part.vel.x += 4;
  });
  document.getElementById('diy-del-btn').addEventListener('click', function () { self.removePart(part.id); });
};

DIYWorkbenchSim.prototype.removePart = function (id) {
  for (var i = this.links.length - 1; i >= 0; i--) {
    var l = this.links[i];
    if (l.aId === id || l.bId === id) {
      this.scene.remove(l.mesh);
      this.links.splice(i, 1);
    }
  }
  for (var j = 0; j < this.parts.length; j++) {
    if (this.parts[j].id === id) {
      this.scene.remove(this.parts[j].mesh);
      this.scene.remove(this.parts[j].arrow);
      this.parts.splice(j, 1);
      break;
    }
  }
  this.selectedId = null;
  this._setStatusMsg('Part removed. Select another part or pull one from the library.');
};

DIYWorkbenchSim.prototype._bindCanvasEvents = function () {
  var self = this;
  var dom = this.renderer.domElement;

  this._onPointerDown = function (e) {
    var rect = dom.getBoundingClientRect();
    self._pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    self._pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    self._raycaster.setFromCamera(self._pointer, self.engine.camera);
    var meshes = self.parts.map(function (p) { return p.mesh; });
    var hits = self._raycaster.intersectObjects(meshes, true);
    if (!hits.length) return;
    var pid = hits[0].object.userData.partId;
    if (!pid) return;

    if (self.toolMode === 'connect') {
      if (!self._connectFromId) {
        self._connectFromId = pid;
        self._setStatusMsg('1st part selected (' + pid + '). Click the 2nd part to link.');
      } else {
        self.addLink(self._connectFromId, pid);
        self._connectFromId = null;
        self.toolMode = 'select';
        self._updateToolButtons();
        self._setStatusMsg('Parts connected! Drag to adjust or watch the live motion.');
      }
      return;
    }

    self.selectPart(pid);
    self._draggingId = pid;
    self.engine.orbit.enabled = false;
  };

  this._onPointerMove = function (e) {
    if (!self._draggingId) return;
    var part = self._findPart(self._draggingId);
    if (!part) return;
    var rect = dom.getBoundingClientRect();
    self._pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    self._pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    self._raycaster.setFromCamera(self._pointer, self.engine.camera);
    var target = new THREE.Vector3();
    if (self._raycaster.ray.intersectPlane(self._dragPlane, target)) {
      part.pos.copy(target);
      part.initPos.copy(target);
      part.vel.set(0, 0, 0);
      part.mesh.position.copy(target);
      if (part.type === 'disc' || part.type === 'ring' || part.type === 'sphere' || part.type === 'rod' || part.type === 'mass') {
        self._snapToNearestAxis(part);
      }
      self.links.forEach(function (l) {
        if (l.aId === part.id || l.bId === part.id) {
          var a = self._findPart(l.aId), b = self._findPart(l.bId);
          if (a && b) {
            l.length = Math.max(0.5, a.pos.distanceTo(b.pos));
            self._syncLinkMesh(l, a, b);
          }
        }
      });
    }
  };

  this._onPointerUp = function () {
    if (self._draggingId) {
      self._draggingId = null;
      self.engine.orbit.enabled = true;
    }
  };

  dom.addEventListener('pointerdown', this._onPointerDown);
  window.addEventListener('pointermove', this._onPointerMove);
  window.addEventListener('pointerup', this._onPointerUp);
};

DIYWorkbenchSim.prototype.reset = function () {
  this._st = 0;
  this._clearGhosts();
  this.parts.forEach(function (p) {
    p.pos.copy(p.initPos);
    p.vel.set(0, 0, 0);
    p.angle = p.initAngle || 0;
    p.mesh.position.copy(p.pos);
    p.mesh.rotation.set(0, 0, p.angle);
  });
  this._rebuildRapierFromScene();
};

DIYWorkbenchSim.prototype._buildGui = function () {
  var self = this;
  this.gui = new lil.GUI({ title: 'Environment', container: document.getElementById('gui-container'), width: 320 });
  this.gui.add(this.p, 'gravityEnabled').name('Enable Gravity').onChange(function (v) {
    if (self._world) self._world.gravity = { x: 0, y: v ? -self.p.g : 0, z: 0 };
    var btn = document.getElementById('diy-gravity-toggle');
    if (btn) {
      btn.textContent = v ? 'Gravity: ON (' + self.p.g.toFixed(2) + ')' : 'Zero-G (OFF)';
      btn.classList.toggle('zero-g', !v);
    }
  });
  this.gui.add(this.p, 'g', 1, 20, 0.1).name('Gravity g (m/s²)').onChange(function (v) {
    if (self._world && self.p.gravityEnabled) self._world.gravity = { x: 0, y: -v, z: 0 };
  });
  this.gui.add(this.p, 'damping', 0, 0.5, 0.01).name('Damping');
  this.gui.add(this.p, 'showVectors').name('Show Velocity Vectors');
  this.gui.add({ reset: function () { self.reset(); } }, 'reset').name('Reset Assembly');
};

DIYWorkbenchSim.prototype.update = function (t, dt) {
  if (!SimBase.prototype.update.call(this, t, dt)) return;

  var p = this.p, self = this;
  var gEff = p.gravityEnabled ? p.g : 0;

  /* Step Rapier3D Rigid-Body World for unattached/linked bodies */
  if (this._world) {
    this._accum = Math.min(this._accum + dt, 0.1);
    var STEP = 1 / 60;
    while (this._accum >= STEP) {
      this.parts.forEach(function (pt) {
        if (!pt.rBody) return;
        if (pt.id === self._draggingId) {
          pt.rBody.setTranslation({ x: pt.pos.x, y: pt.pos.y, z: pt.pos.z }, true);
          pt.rBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
        } else if (!pt.fixed && !pt.axisId && Math.abs(pt.torque) > 0.01) {
          pt.rBody.applyTorqueImpulse({ x: 0, y: 0, z: pt.torque * STEP }, true);
        }
      });
      this._world.step();
      this._accum -= STEP;
    }
    this.parts.forEach(function (pt) {
      if (!pt.rBody || pt.fixed || pt.axisId || pt.id === self._draggingId) return;
      var tr = pt.rBody.translation();
      var rt = pt.rBody.rotation();
      var lv = pt.rBody.linvel();
      pt.pos.set(tr.x, tr.y, tr.z);
      pt.mesh.quaternion.set(rt.x, rt.y, rt.z, rt.w);
      pt.vel.set(lv.x, lv.y, lv.z);
    });
  } else {
    /* Fallback Constraint + Gravity Solver when Rapier WASM is unavailable */
    var subSteps = 4, h = dt / subSteps;
    var linkedIds = {};
    this.links.forEach(function (l) { linkedIds[l.aId] = true; linkedIds[l.bId] = true; });
    for (var s = 0; s < subSteps; s++) {
      this.parts.forEach(function (pt) {
        if (pt.fixed || pt.axisId || pt.id === self._draggingId) return;
        pt.vel.y -= gEff * h;
        pt.vel.multiplyScalar(1 - p.damping * h);
        pt.pos.addScaledVector(pt.vel, h);
        if (pt.pos.y < -6.5) { pt.pos.y = -6.5; pt.vel.y *= -0.45; }
      });
      for (var iter = 0; iter < 4; iter++) {
        this.links.forEach(function (l) {
          var a = self._findPart(l.aId), b = self._findPart(l.bId);
          if (!a || !b) return;
          var delta = new THREE.Vector3().subVectors(b.pos, a.pos);
          var d = Math.max(delta.length(), 0.0001);
          var diff = (d - l.length) / d;
          var aFix = a.fixed || a.id === self._draggingId;
          var bFix = b.fixed || b.id === self._draggingId;
          if (aFix && bFix) return;
          if (aFix) {
            b.pos.addScaledVector(delta, -diff);
            var n = delta.clone().normalize();
            b.vel.addScaledVector(n, -b.vel.dot(n));
          } else if (bFix) {
            a.pos.addScaledVector(delta, diff);
          } else {
            var invA = 1 / a.mass, invB = 1 / b.mass, tot = invA + invB;
            a.pos.addScaledVector(delta, diff * (invA / tot));
            b.pos.addScaledVector(delta, -diff * (invB / tot));
          }
        });
      }
    }
  }

  /* 3. Rotational Solver for Axis-Attached Bodies (Parallel-Axis Theorem) */
  var totalI = 0, totalAlpha = 0, activeOmega = 0;
  this.parts.forEach(function (ax) {
    if (ax.type !== 'axis') return;
    var attached = self.parts.filter(function (pt) { return pt.axisId === ax.id; });
    if (!attached.length) return;
    var Iax = 0, tauSum = 0;
    attached.forEach(function (b) {
      var k = b.type === 'ring' ? 1.0 : b.type === 'disc' ? 0.5 : b.type === 'sphere' ? 0.4 : b.type === 'rod' ? 1 / 12 : 0;
      var Icm = b.type === 'rod' ? k * b.mass * (2 * b.radius) * (2 * b.radius) : k * b.mass * b.radius * b.radius;
      var d = b.offsetVec ? b.offsetVec.length() : b.pos.distanceTo(ax.pos);
      Iax += Icm + b.mass * d * d;
      tauSum += b.torque;
    });
    var alpha = tauSum / Math.max(Iax, 0.1);
    ax.omega = clamp(ax.omega + alpha * dt, -14, 14);
    ax.angle += ax.omega * dt;
    totalI += Iax;
    totalAlpha = alpha;
    activeOmega = ax.omega;

    attached.forEach(function (b) {
      b.omega = ax.omega;
      b.angle = ax.angle;
      if (b.offsetVec) {
        var c = Math.cos(ax.angle), sn = Math.sin(ax.angle);
        b.pos.set(
          ax.pos.x + b.offsetVec.x * c - b.offsetVec.y * sn,
          ax.pos.y + b.offsetVec.x * sn + b.offsetVec.y * c,
          ax.pos.z
        );
      } else {
        b.pos.copy(ax.pos);
      }
      b.mesh.rotation.z = b.angle;
    });
  });

  /* Sync meshes & velocity vectors */
  this.parts.forEach(function (pt) {
    pt.mesh.position.copy(pt.pos);
    if (p.showVectors && pt.vel.length() > 0.15 && !pt.fixed) {
      self._setArr(pt.arrow, pt.vel.clone(), clamp(pt.vel.length() * 0.4, 0.5, 3.5), pt.pos);
    } else {
      pt.arrow.visible = false;
    }
  });
  this.links.forEach(function (l) {
    var a = self._findPart(l.aId), b = self._findPart(l.bId);
    if (a && b) self._syncLinkMesh(l, a, b);
  });

  var tele = document.getElementById('diy-telemetry');
  if (tele) {
    tele.innerHTML =
      '<div><span>Parts</span><strong>' + this.parts.length + '</strong></div>' +
      '<div><span>Links</span><strong>' + this.links.length + '</strong></div>' +
      '<div><span>I_total</span><strong>' + totalI.toFixed(2) + ' kg·m²</strong></div>' +
      '<div><span>ω</span><strong>' + activeOmega.toFixed(2) + ' rad/s</strong></div>';
  }

  document.getElementById('overlay-text').innerHTML =
    'DIY Physics Workbench: Select visual parts from the categorized Part Library, snap bodies onto axes, or connect pivots & bobs with links.';
  document.getElementById('formula-container').innerHTML =
    '<div class="formula-block"><div class="formula-label">DIY Assembly Readout</div>' +
    'I_total = Σ(I_cm + m d²) = ' + totalI.toFixed(2) + ' kg·m²<br>' +
    'α = τ / I_total = ' + totalAlpha.toFixed(2) + ' rad/s²</div>';
  document.getElementById('live-values').innerHTML = [
    { l: 'I_total', v: totalI.toFixed(2) + ' kg·m²' },
    { l: 'ω', v: activeOmega.toFixed(2) + ' rad/s' }
  ].map(function (c) { return '<div class="live-chip">' + c.l + ': <span>' + c.v + '</span></div>'; }).join('');
};

DIYWorkbenchSim.prototype.getTheory = function () {
  return [
    '<div class="th-section"><span class="th-board-badge">DIY Teacher Sandbox</span>',
    '<div class="th-title">How the DIY Solver Works</div>',
    '<div class="th-step"><strong>1. Composite Moment of Inertia:</strong> For any rigid body or point mass attached at distance $d_i$ from an axis:$$I_{\\text{total}} = \\sum_i \\left(I_{\\text{cm},i} + m_i d_i^2\\right), \\quad \\alpha = \\frac{\\sum \\tau}{I_{\\text{total}}}$$</div>',
    '<div class="th-step"><strong>2. Linked Pendulums &amp; VCM:</strong> Connecting Pivots and Bobs with String/Rod links enforces $|\\vec{r}_2 - \\vec{r}_1| = L$ under gravity $g$.</div>',
    '<div class="th-step"><strong>3. Rolling Incline:</strong> Any Sphere, Disc, or Ring placed on an Inclined Ramp accelerates at $a = \\frac{g\\sin\\theta}{1 + K^2/R^2}$.</div>',
    '</div>'
  ].join('');
};

DIYWorkbenchSim.prototype.dispose = function () {
  var dom = this.renderer ? this.renderer.domElement : null;
  if (dom && this._onPointerDown) dom.removeEventListener('pointerdown', this._onPointerDown);
  if (this._onPointerMove) window.removeEventListener('pointermove', this._onPointerMove);
  if (this._onPointerUp) window.removeEventListener('pointerup', this._onPointerUp);
  if (this._onRapierReady) window.removeEventListener('rapier-ready', this._onRapierReady);
  this._uiNodes.forEach(function (n) { if (n && n.parentNode) n.parentNode.removeChild(n); });
  this._uiNodes = [];
  this._world = null;
  SimBase.prototype.dispose.call(this);
};
