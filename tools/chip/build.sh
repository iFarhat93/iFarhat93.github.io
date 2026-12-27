#!/usr/bin/env bash
# Rebuild docs/assets/chip/ from model.js. usage: tools/chip/build.sh <3d-design skill folder> <work folder>
# Needs Node 18+ and Chrome or Edge; the packages go in the work folder, not in the repository.
set -euo pipefail
skill=$1; mkdir -p "$2"; work=$(cd "$2" && pwd)
here=$(cd "$(dirname "$0")" && pwd); out="$here/../../docs/assets/chip"
mkdir -p "$out"; cp "$here/model.js" "$work/"; cd "$work"
[ -d node_modules ] || { npm init -y >/dev/null; npm install three @google/model-viewer @gltf-transform/cli sharp; }
node "$skill/scripts/studio.mjs" model.js --out out
npx gltf-transform webp out/model.glb out/web.glb
npx gltf-transform meshopt out/web.glb out/small.glb --level medium --quantize-position 16 --quantize-normal 16 --quantize-texcoord 16
node -e "require('sharp')('out/poster.webp').trim().webp({quality: 82}).toFile('out/trimmed.webp').then(i => console.log('poster', i.width, i.height))"
cp out/small.glb "$out/model.glb"; cp out/trimmed.webp "$out/poster.webp"
cp node_modules/@google/model-viewer/dist/model-viewer.min.js "$out/"
cp node_modules/meshoptimizer/meshopt_decoder.cjs "$out/meshopt_decoder.js"
