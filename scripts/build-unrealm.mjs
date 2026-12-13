import {spawnSync} from 'node:child_process';
import {existsSync, lstatSync, realpathSync, rmSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot=realpathSync(fileURLToPath(new URL('../',import.meta.url)));
process.chdir(projectRoot);
function run(args){
 const result=spawnSync(process.execPath,args,{cwd:projectRoot,stdio:'inherit'});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status??1);
}

// Authored pages and media live in public, independently of generated output.
run(['scripts/build-atlas-viewer.mjs']);
run(['build.mjs']);
run(['check.mjs']);
run(['scripts/namespace-assets.mjs']);
const output=path.resolve(projectRoot,'dist');
if(existsSync(output)){
 const resolved=realpathSync(output);
 if(lstatSync(output).isSymbolicLink()||resolved!==output||path.dirname(resolved)!==projectRoot||path.basename(resolved)!=='dist'){
  throw new Error('Refusing to clean a build directory outside this project.');
 }
 rmSync(resolved,{recursive:true});
}
run(['scripts/run-framework.mjs','build']);
run(['scripts/namespace-assets.mjs','namespace']);
run(['scripts/check-bundle.mjs']);
