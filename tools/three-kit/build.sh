#!/bin/sh
# Rebuilds shared/vendor/three-kit.js. Run in an empty folder: npm i three@0.188 esbuild, copy kit.js in, then run this.
npx esbuild kit.js --bundle --minify --format=esm --outfile=three-kit.js \
  --banner:js="/* three.js r188, MIT licence, https://threejs.org. Only the parts Orbit Estates 3D uses; built with tools/three-kit/build.sh */"
