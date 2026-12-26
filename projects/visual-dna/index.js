'use strict';
for (const file of ['schema', 'motifs', 'compose', 'analysis', 'samples']) {
  require('./src/' + file + '.js');
}
module.exports = globalThis.VisualDNA;
