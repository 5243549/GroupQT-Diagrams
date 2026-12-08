#!/usr/bin/env node
/*
 * Command line layout: reads a logical activity diagram (JSON from another
 * team), writes the laid-out document that the editor can open.
 *
 *   node tools/layout-cli.js input.json -o output.json [--keep-lane-order] [--svg out.svg]
 *   node tools/layout-cli.js --pa "i1 . i2 . ◉" [--context defs.json] [--structured] -o output.json
 *
 * --pa builds the diagram from process algebra (PrettyAD parser); without
 * --structured the smart initial layout places it.
 *
 * If the input already contains coordinates it is restored as-is (use --force
 * to re-layout anyway).
 */
'use strict';
const fs = require('fs');
const AL = require('../public/js/layout-engine.js');
const M = require('../public/js/model.js');
const { renderSVG } = require('./render-svg.js');

const args = process.argv.slice(2);
const flag = f => args.includes(f);
const val = f => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const input = args.find((a, i) => !a.startsWith('-') && !['-o', '--svg', '--pa', '--context'].includes(args[i - 1]));
if (!input && !val('--pa')) {
  console.error('usage: layout-cli.js <input.json> [-o out.json] [--svg out.svg] [--keep-lane-order] [--force]\n' +
    '       layout-cli.js --pa "<process algebra>" [--context defs.json] [--structured] [-o out.json] [--svg out.svg]');
  process.exit(1);
}
const data = val('--pa')
  ? require('../public/js/uml-bridge.js').fromProcessAlgebra(val('--pa'),
    val('--context') ? JSON.parse(fs.readFileSync(val('--context'), 'utf8')) : {}, flag('--structured') ? 'structured' : 'smart')
  : JSON.parse(fs.readFileSync(input, 'utf8'));
const opts = { laneOrder: flag('--keep-lane-order') ? 'keep' : 'optimize' };
let res;
if (flag('--force')) {
  const { doc, warnings } = M.normalize(data);
  M.autoLayout(doc, opts);
  res = { doc, warnings, mode: 'auto' };
} else res = M.prepare(data, opts);
res.warnings.forEach(w => console.error('warning:', w));
const out = M.serialize(res.doc);
const m = AL.computeMetrics(res.doc);
console.error(`mode=${res.mode} nodes=${m.nodes} edges=${m.edges} lanes=${m.lanes} crossings=${m.crossings} bends=${m.bends} laneSpan=${m.laneSpan}`);
if (res.doc.meta.lastAutoLayout) console.error('lane order:', res.doc.meta.lastAutoLayout.laneOrder.join(' | '));
const text = JSON.stringify(out, null, 2);
if (val('-o')) fs.writeFileSync(val('-o'), text); else if (!val('--svg')) process.stdout.write(text + '\n');
if (val('--svg')) fs.writeFileSync(val('--svg'), renderSVG(out));
