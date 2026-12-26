'use strict';
const V = require('..');
const fs = require('node:fs');
const object = (properties) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});
function schema() {
  const properties = { version: { const: V.defaults.version } };
  for (const [group, defaults] of Object.entries(V.defaults)) {
    if (group === 'version') continue;
    const fields = {};
    for (const [name, value] of Object.entries(defaults)) {
      const key = group + '.' + name;
      let field;
      if (group === 'palette') field = { type: 'string', pattern: '^#[a-fA-F0-9]{6}$' };
      else if (V.choices[key]) field = { enum: V.choices[key] };
      else {
        const [minimum, maximum, integer] = V.bounds[key];
        field = { type: integer ? 'integer' : 'number', minimum, maximum };
      }
      fields[name] = { ...field, default: value };
    }
    properties[group] = object(fields);
  }
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Visual DNA version 1',
    ...object(properties),
  };
}
if (require.main === module)
  fs.writeFileSync('docs/visual-dna.schema.json', JSON.stringify(schema(), null, 2) + '\n');
module.exports = { schema };
