import { readFile, writeFile } from 'node:fs/promises';
const seed=JSON.parse(await readFile(new URL('../src/data/cambridge-subjects.json',import.meta.url),'utf8'));
const urls=[...new Set(seed.subjects.flatMap(s=>[s.syllabus_page,s.syllabus_pdf,s.past_papers_page,s.grade_thresholds_page]))];
const queue=[...urls],results=[];
async function check(url){let current=url;for(let i=0;i<4;i++){const parsed=new URL(current);if(parsed.protocol!=='https:'||!['www.cambridgeinternational.org','cambridgeinternational.org'].includes(parsed.hostname))throw Error('Untrusted redirect');const response=await fetch(current,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(15000)});if(response.status>=300&&response.status<400&&response.headers.get('location')){current=new URL(response.headers.get('location'),current).href;continue;}return response.status;}throw Error('Too many redirects');}
await Promise.all(Array.from({length:6},async()=>{while(queue.length){const url=queue.shift();try{results.push({url,status:await check(url),checked_at:new Date().toISOString()});}catch(error){results.push({url,status:null,checked_at:new Date().toISOString(),error:String(error.message)});}}}));
results.sort((a,b)=>a.url.localeCompare(b.url));
const report={checked_at:new Date().toISOString(),total:results.length,failed:results.filter(r=>r.status===null||r.status<200||r.status>=400).length,results};
const path=process.argv[2]??'catalog-link-report.json';await writeFile(path,JSON.stringify(report,null,2)+'\n');console.log(`Checked ${report.total} URLs; ${report.failed} unavailable or could not be checked. Report: ${path}`);if(report.failed)process.exitCode=1;
