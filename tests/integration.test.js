/*
 * Integration of the static renderer (PrettyAD) and the dynamic editor:
 * one document format, UML symbols for every node kind, process-algebra
 * import, regions / pins / notes that stay correct while editing.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const AL = require('../public/js/layout-engine.js');
const M = require('../public/js/model.js');
const UML = require('../public/js/uml-bridge.js');
const AD = UML.PrettyAD;

const VALID = AD.examples.filter(ex => !/^Invalid/.test(ex.category));
const near = (a, b, eps = 0.6) => Math.abs(a - b) <= eps;
const load = (ex, layout) => M.prepare(UML.fromProcessAlgebra(ex.pa, ex.context, layout)).doc;

test('every valid process-algebra example imports with both layouts and draws a valid UML model', () => {
  assert.ok(VALID.length >= 30);
  for (const ex of VALID) {
    for (const layout of ['smart', 'structured']) {
      const doc = load(ex, layout);
      const model = M.toDrawing(doc);
      assert.deepStrictEqual(AD.model.validateModel(model), [], `${ex.name} (${layout})`);
      assert.strictEqual(model.edges.length, doc.edges.length, `${ex.name}: every edge is drawn`);
      const svg = UML.drawingMarkup(model);
      assert.ok(svg.includes('data-layer="nodes"'), ex.name);
      assert.ok(!/NaN|undefined/.test(svg), `${ex.name} (${layout}) drawing has no NaN`);
    }
  }
});

test('invalid process algebra is rejected with a message', () => {
  for (const ex of AD.examples.filter(e => /^Invalid/.test(e.category))) {
    assert.throws(() => UML.fromProcessAlgebra(ex.pa, ex.context, 'smart'), /./, ex.name);
  }
});

test('save and reopen reproduce the drawing exactly (regions, pins, notes included)', () => {
  for (const ex of VALID) {
    const doc = load(ex, 'structured');
    const before = JSON.stringify(M.toDrawing(doc));
    const reopened = M.prepare(JSON.parse(JSON.stringify(M.serialize(doc))));
    assert.strictEqual(reopened.mode, 'restored', ex.name);
    assert.strictEqual(JSON.stringify(M.toDrawing(reopened.doc)), before, ex.name);
  }
});

test('structured layout keeps PrettyAD coordinates (centre -> top-left conversion)', () => {
  const ex = VALID.find(e => e.name === 'Lanes with decision and parallel work');
  const positioned = AD.layoutDiagram(AD.buildActivityDiagram(AD.parseProcessAlgebra(ex.pa, ex.context), ex.context));
  const doc = load(ex, 'structured');
  const a = positioned.nodes.find(n => n.label === 'Place Order'), b = positioned.nodes.find(n => n.label === 'Issue Invoice');
  const A = doc.nodes.find(n => n.id === a.id), B = doc.nodes.find(n => n.id === b.id);
  // relative positions are kept exactly
  assert.ok(near((B.x + B.width / 2) - (A.x + A.width / 2), b.x - a.x));
  assert.ok(near((B.y + B.height / 2) - (A.y + A.height / 2), b.y - a.y));
  assert.deepStrictEqual(doc.lanes.map(l => l.name), ['Customer', 'Sales', 'Warehouse']);
  assert.strictEqual(doc.nodes.find(n => n.label === 'Pick and Pack').lane, doc.lanes[2].id);
});

test('node sizes come from the UML symbols, so the layout reserves the drawn size', () => {
  for (const type of AL.TYPES) {
    const n = { type, label: 'Receive Order', objectType: 'Order' };
    const s = AL.nodeSize(n, true);
    const m = UML.padNode(Object.assign({}, n, { x: 0, y: 0, width: 0, height: 0 }));
    delete m.w; delete m.h;
    AD.symbols.measureNode(m);
    if (type === 'fork' || type === 'join') assert.strictEqual(s.height, AD.STYLE.barThickness, type);
    else assert.deepStrictEqual(s, { width: Math.ceil(m.w), height: Math.ceil(m.h) }, type);
  }
});

test('old saved files (version 1, type "final") still open', () => {
  const v1 = {
    format: 'activity-diagram-layout', version: 1,
    lanes: [{ id: 'a', name: 'A', order: 0, width: 220 }],
    nodes: [{ id: 's', type: 'initial', lane: 'a', x: 90, y: 60, width: 30, height: 30 },
      { id: 'e', type: 'final', lane: 'a', x: 88, y: 160, width: 34, height: 34 }],
    edges: [{ id: 'E1', from: 's', to: 'e', sourcePort: { side: 'bottom', ratio: 0.5 }, targetPort: { side: 'top', ratio: 0.5 }, waypoints: [] }],
  };
  const { doc, mode } = M.prepare(v1);
  assert.strictEqual(mode, 'restored');
  assert.strictEqual(M.nodeById(doc, 'e').type, 'activityFinal');
  assert.strictEqual(M.nodeById(doc, 'e').x, 88);
  assert.strictEqual(M.toDrawing(doc).edges[0].kind, 'control');
});

test('arrow tips touch the outline of AcceptEventAction (notch) and pins', () => {
  const doc = M.prepare({
    nodes: [{ id: 'a', label: 'Start work', outputs: [] }, { id: 'b', type: 'accept', label: 'Cancel' }],
    edges: [{ id: 'e', from: 'a', to: 'b' }],
  }).doc;
  const a = M.nodeById(doc, 'a'), b = M.nodeById(doc, 'b');
  // put b to the right, same row: the edge enters the notch on the left side
  M.moveNode(doc, 'b', a.x + a.width + 120, a.y + (a.height - b.height) / 2);
  const e = doc.edges[0];
  M.resetEdge(doc, e);
  const pts = M.edgePoints(doc, e);
  const tip = pts[pts.length - 1];
  assert.strictEqual(e.targetPort.side, 'left');
  assert.ok(near(tip.x, b.x + 14, 1), `tip ${tip.x} should be at the notch ${b.x + 14}`);

  // pins: the edge ends on the pin's outer side, outside the node
  M.setPins(doc, 'a', [{ dir: 'out', name: 'order', type: 'Order', side: 'bottom' }]);
  const pinId = M.nodeById(doc, 'a').pins[0].id;
  e.sourcePin = pinId;
  M.resetEdge(doc, e);
  const start = M.edgePoints(doc, e)[0];
  const g = AD.symbols.pinGeometry(UML.padNode(M.nodeById(doc, 'a')), M.nodeById(doc, 'a').pins[0]);
  assert.ok(near(start.x, g.outer[0]) && near(start.y, g.outer[1]), 'edge starts at the pin');
});

test('regions follow their members, and edges to a structured node stay attached', () => {
  const ex = VALID.find(e => e.name === 'T10 Exception handling');
  const doc = load(ex, 'structured');
  const region = doc.regions[0];
  const member = M.nodeById(doc, region.members[0]);
  const box0 = UML.regionBox(doc, region);
  M.moveNode(doc, member.id, member.x + 60, member.y + 40);
  const box1 = UML.regionBox(doc, region);
  assert.ok(near(box1.x - box0.x, 60) && near(box1.y - box0.y, 40), 'region moved with its member');
  for (const e of doc.edges.filter(x => x.from === region.id)) {
    const p = M.edgePoints(doc, e)[0];
    const onOutline = near(p.x, box1.x) || near(p.x, box1.x + box1.width) || near(p.y, box1.y) || near(p.y, box1.y + box1.height);
    assert.ok(onOutline, `edge ${e.id} starts on the region outline`);
  }
  // deleting the only member removes the empty region and its edges
  M.deleteNode(doc, member.id);
  assert.strictEqual(doc.regions.length, 0);
  assert.ok(!doc.edges.some(e => e.from === region.id || e.to === region.id));
});

test('smart layout keeps regions apart and non-members out of them', () => {
  for (const ex of VALID.filter(e => /Exception|Interrupt/i.test(e.name))) {
    const doc = load(ex, 'smart');
    const boxes = doc.regions.map(r => ({ r, b: UML.regionBox(doc, r) }));
    const inter = (p, q) => p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height;
    const nested = (a, b) => (b.r.members.includes(a.r.id) || a.r.members.includes(b.r.id));
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      if (!nested(boxes[i], boxes[j])) assert.ok(!inter(boxes[i].b, boxes[j].b), `${ex.name}: regions overlap`);
    }
    for (const { r, b } of boxes) for (const n of doc.nodes) {
      if (M.regionsOf(doc, n.id).includes(r.id)) continue;
      assert.ok(!inter(b, n), `${ex.name}: ${n.label || n.type} is inside region ${r.id}`);
    }
  }
});

test('PrettyAD Diagram Models from other tools are accepted by the normal import', () => {
  const model = {
    version: 1,
    nodes: [{ id: 's', kind: 'initial' }, { id: 'o', kind: 'object', label: 'order', type: 'Order', state: 'paid' }, { id: 'f', kind: 'activityFinal' }],
    edges: [{ id: 'e1', kind: 'control', source: 's', target: 'o' }, { id: 'e2', kind: 'object', source: 'o', target: 'f', guard: '[ok]' }],
  };
  const { doc, mode } = M.prepare(model);
  assert.strictEqual(mode, 'auto');
  const o = M.nodeById(doc, 'o');
  assert.strictEqual(o.type, 'object');
  assert.strictEqual(o.objectType, 'Order');
  assert.strictEqual(doc.edges[1].kind, 'object');
  assert.strictEqual(doc.edges[1].label, '[ok]');
  assert.ok(M.isImplicit(doc), 'no swimlanes -> one implicit lane that is not drawn');
  assert.strictEqual(M.toDrawing(doc).partitions.length, 0);
});

test('notes and lanes: notes move with their lane when lanes are reordered', () => {
  const doc = M.prepare({
    lanes: ['A', 'B'],
    nodes: [{ id: 'x', lane: 'A', label: 'Do x' }, { id: 'y', lane: 'B', label: 'Do y' }],
    edges: [{ from: 'x', to: 'y' }],
    notes: [{ id: 'q', text: 'about y', attachTo: 'y' }],
  }, { laneOrder: 'keep' }).doc;
  const q = M.noteById(doc, 'q');
  const laneB = M.laneById(doc, 'B');
  const offset = q.x - laneB.x;
  M.reorderLanes(doc, ['B', 'A']);
  assert.ok(near(q.x - M.laneById(doc, 'B').x, offset), 'note followed lane B');
  const drawn = M.toDrawing(doc).notes[0];
  assert.strictEqual(drawn.attachTo, 'y');
});
