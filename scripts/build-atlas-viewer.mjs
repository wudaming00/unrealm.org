// Rebuild the self-contained client from the same lockfile on GitHub and Sites.
import {build} from 'esbuild'
await build({
 entryPoints:['scripts/atlas-viewer.mjs'],
 bundle:true,format:'esm',minify:true,target:'es2022',
 legalComments:'eof',outfile:'public/specimens/viewer.js'
})
