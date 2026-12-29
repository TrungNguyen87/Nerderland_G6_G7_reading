# Local assets

The meadow, fox, character sheet and picture stories are original game
artwork generated with OpenAI image generation and stored as WebP. Each
story sheet has two columns and three rows in reading order. The first six
entries of `data/mini.js` use `zadi.webp`, the next six use `tales.webp`.
The small cover on the reading hub is a crop from Zadi’s third picture.

Fontsource supplied the Latin WOFF2 files for Nunito, Baloo 2 and Lilita
One. Each font has its SIL Open Font License in `fonts/`.

## Three.js

The MIT licence is in `js/vendor/three-LICENSE.txt`. A classic script allows
the game to run from a downloaded folder. To reproduce the bundle, run the
following in an empty temporary directory outside the project. Copy the
resulting file and the licence from `node_modules/three/LICENSE` into
`js/vendor/` when updating Three.js.

```sh
npm install --no-save --no-package-lock three@0.188.0 esbuild@0.28.2
echo 'export {WebGLRenderer, Scene, OrthographicCamera, Mesh, Group, MeshStandardMaterial, Shape, ExtrudeGeometry, SphereGeometry, BoxGeometry, HemisphereLight, DirectionalLight, Color} from "three";' > three-entry.js
node_modules/.bin/esbuild three-entry.js --bundle --minify --format=iife --global-name=THREE --outfile=three.min.js --banner:js='/*! Three.js r188, MIT license. See three-LICENSE.txt */'
```
