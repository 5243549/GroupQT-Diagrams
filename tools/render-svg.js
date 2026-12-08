#!/usr/bin/env node
/*
 * Renders a document (laid out, or logical data that is laid out first) to a
 * standalone SVG with the same UML drawing as the editor (PrettyAD renderer).
 *
 *   node tools/render-svg.js <diagram.json> [out.svg]
 */
'use strict';
const fs = require('fs');
const M = require('../public/js/model.js');
const UML = require('../public/js/uml-bridge.js');

function renderSVG(input) {
  const { doc } = M.prepare(input);
  return UML.exportSVG(M.toDrawing(doc), doc.meta && doc.meta.name);
}

module.exports = { renderSVG };

if (require.main === module) {
  const [input, output] = process.argv.slice(2);
  if (!input) { console.error('usage: render-svg.js <diagram.json> [out.svg]'); process.exit(1); }
  const svg = renderSVG(JSON.parse(fs.readFileSync(input, 'utf8')));
  if (output) fs.writeFileSync(output, svg); else process.stdout.write(svg + '\n');
}
