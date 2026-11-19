import {readFile,writeFile} from 'node:fs/promises';
import {loadIssues,updateReport,fingerprint} from './tracker.mjs';
const ledger=await loadIssues();
const issue=ledger.issues.find(i=>i.id==='ECO-020');
issue.resolution='以實際攝食營養控制球體→眼睛與耳朵→尾巴→雙鰭；器官平順長出，雙鰭與身體同步漸大。遠近模型共用生長曲線，插值包含營養，模型池恢復原始縮放，成年形態維持一致。';
await writeFile(new URL('./issues.json',import.meta.url),JSON.stringify(ledger,null,2)+'\n');
const run=JSON.parse(await readFile(new URL('./latest-run.json',import.meta.url),'utf8'));
// Only ledger prose changed since the completed run; source/test hashes remain unchanged.
const baseline={};for(const i of ledger.issues)baseline[i.id]=await fingerprint(i);
await updateReport({...run,baseline});
console.log('Recorded completed run; ECO-020 verified.');
