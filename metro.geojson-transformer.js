// Metro only parses files ending in .json, so expose .geojson files as JS modules.
const path = require('path');

const upstream = require(
  require.resolve('@expo/metro-config/babel-transformer', {
    paths: [path.dirname(require.resolve('expo/package.json'))],
  }),
);

// The seed carries per-zone demographic figures that the app does not use; keep them out of
// the shipped bundle. The source file itself is left untouched.
const STRIPPED_PROPERTIES = ['minorityPct'];

function toModule(src) {
  const data = JSON.parse(src);
  for (const feature of Array.isArray(data.features) ? data.features : []) {
    for (const key of STRIPPED_PROPERTIES) delete feature?.properties?.[key];
  }
  return `module.exports = ${JSON.stringify(data)};`;
}

module.exports = {
  ...upstream,
  transform(args) {
    return upstream.transform(
      args.filename.endsWith('.geojson') ? { ...args, src: toModule(args.src) } : args,
    );
  },
};
