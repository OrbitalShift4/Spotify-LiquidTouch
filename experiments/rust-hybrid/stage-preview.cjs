'use strict';
// Stage, but do not publish, the exact update bundle and compatible feed.
// Keeps the current loader transition metadata; no main/stable files touched.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const here=__dirname,root=path.resolve(here,'../..');
const raw=fs.readFileSync(path.join(here,'dist/LiquidTouch-Hybrid-Experimental.json'));
const b=JSON.parse(raw), name='LiquidTouch-Update-v'+b.version+'-r'+b.revision+'.json';
const current=JSON.parse(fs.readFileSync(path.join(root,'beta/latest.json')));
const r4='2.0.0-alpha.3';if(current.version!==r4 && !(current.version===b.version&&current.revision===b.revision))throw Error('Preview has changed; rebase before staging');
const sha=crypto.createHash('sha256').update(raw).digest('hex');
const manifest={schema:1,app:'LiquidTouch',version:b.version,revision:b.revision,build:b.build,minimumProtocol:b.minimumProtocol,minimumLoader:b.minimumLoader,bundleURL:'./'+name,sha256:sha,summary:b.summary,transition:current.transition};
const output=path.join(here,'dist');
fs.writeFileSync(path.join(output,name),raw);
fs.writeFileSync(path.join(output,'latest.json'),JSON.stringify(manifest,null,2)+'\n');
fs.writeFileSync(path.join(output,'LiquidTouch-Alpha4-r1-SHA256SUMS.txt'),sha+'  '+name+'\n');
console.log(name,sha);
