"use strict";
function derive(ledger, progress) {
  const base={reviewed:284,body:273,non_body:11,pending:0};
  const totals=[519,1047,1545,1050,546], recordings=[1,2,4,7,9];
  let state={...base}, rec=0, index=284, seen=new Set(), count=0, scheduled=0;
  const start=ledger.indexOf("<!-- review-v6 ");
  const legacy=start<0?ledger:ledger.slice(0,start);
  const legacyLast=[...legacy.matchAll(/累計(\d+)\/(\d+)、本文(\d+)、非本文(\d+)、保留(\d+)/g)].at(-1);
  if(!legacyLast || legacyLast.slice(1).map(Number).join(",")!=="284,519,273,11,0")throw Error("legacy baseline changed; migration review required");
  const blocks=start<0?[]:ledger.slice(start).split(/(?=<!-- review-v6 )/);
  for(const block of blocks){
    const m=block.match(/^<!-- review-v6 (\{[^\n]+\}) -->\r?\n([\s\S]+)$/);
    if(!m)throw Error("malformed checkpoint");
    const x=JSON.parse(m[1]);
    if(index===totals[rec]){rec++;index=0;}
    if(rec>=totals.length||x.recording!==recordings[rec]||x.image!==index+1)throw Error("duplicate, gap or recording mismatch");
    if(!["body","non_body","pending"].includes(x.classification)||!["scheduled","manual"].includes(x.kind)||!["00","18","33","55"].includes(x.slot))throw Error("invalid checkpoint metadata");
    if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+09:00$/.test(x.scheduled_jst)||!Number.isFinite(Date.parse(x.scheduled_jst)))throw Error("invalid timestamp");
    if(!m[2].trim()||m[2].trim().length<30||m[2].includes("<!-- review-v6"))throw Error("missing analysis");
    const id=x.recording+":"+x.image;if(seen.has(id))throw Error("duplicate image");seen.add(id);
    index++;state.reviewed++;state[x.classification]++;count++;
    if(x.kind==="scheduled")scheduled++;
    const matches=[...m[2].matchAll(/累計(\d+)\/(\d+)、本文(\d+)、非本文(\d+)、保留(\d+)/g)];
    if(matches.length!==1)throw Error("unmarked or missing cumulative checkpoint");
    const n=matches[0];
    if(!n || n.slice(1).map(Number).join(",")!==[index,totals[rec],state.body,state.non_body,state.pending].join(","))throw Error("cumulative mismatch");
  }
  const k=progress.sources.find(s=>s.key==="kaiouki");
  if(!k||!Array.isArray(k.volumes)||k.volumes.length!==5||k.volumes.some((v,i)=>v.volume!==recordings[i]||v.total!==totals[i]))throw Error("inventory mismatch");
  if(k.reviewed>state.reviewed)throw Error("refusing rollback");
  let left=state.reviewed;
  const volumes=totals.map((total,i)=>{const reviewed=Math.min(total,left);left-=reviewed;return {volume:recordings[i],total,reviewed,remaining:total-reviewed,image_verified:reviewed};});
  let ni=rec, next=index+1;if(next>totals[ni]){ni++;next=1;}
  return {...state,count,scheduled_claims:scheduled,total:4707,remaining:4707-state.reviewed,next:ni>=totals.length?null:`超合本版${recordings[ni]}・${String(next).padStart(6,"0")}.jpg`,volumes};
}
function selfTest(derive){
 const base="累計284/519、本文273、非本文11、保留0\n", p={sources:[{key:"kaiouki",reviewed:284,volumes:[1,2,4,7,9].map((volume,i)=>({volume,total:[519,1047,1545,1050,546][i]}))}]};
 const mark=(image=285,body=274,recording=1,kind="scheduled",cl="body",index=image)=>`<!-- review-v6 ${JSON.stringify({recording,image,kind,slot:"33",scheduled_jst:"2026-12-03T22:33:41+09:00",classification:cl})} -->\n累計${index}/519、本文${body}、非本文11、保留0\n独自分析のテスト用の内容。原画像の実読を示すものではない。\n`;
 let passed=[];function check(name,fn){if(!fn())throw Error("test failed: "+name);passed.push(name);}
 function rejects(l,pr=p){try{derive(l,pr);return false}catch{return true}}
 check("baseline",()=>derive(base,p).reviewed===284);
 check("valid one",()=>derive(base+mark(),p).reviewed===285);
 check("rescheduled slot 55 accepted",()=>derive(base+mark().replace('"slot":"33"','"slot":"55"').replace("T22:33:41+09:00","T22:55:00+09:00"),p).reviewed===285);
 check("invalid slot rejected",()=>rejects(base+mark().replace('"slot":"33"','"slot":"99"')));
 check("valid two",()=>derive(base+mark()+mark(286,275),p).reviewed===286);
 check("duplicate rejected",()=>rejects(base+mark()+mark()));
 check("gap rejected",()=>rejects(base+mark(286,274)));
 check("wrong recording rejected",()=>rejects(base+mark(285,274,2)));
 check("wrong classification rejected",()=>rejects(base+mark(285,274,1,"scheduled","unknown")));
 check("wrong cumulative rejected",()=>rejects(base+mark(285,275)));
 check("manual excluded",()=>derive(base+mark(285,274,1,"manual"),p).scheduled_claims===0);
 check("unmarked append rejected",()=>rejects(base+mark()+"累計286/519、本文275、非本文11、保留0\n"));
 check("legacy drift rejected",()=>rejects(base+"累計285/519、本文274、非本文11、保留0\n"));
 check("rollback refused",()=>rejects(base,{sources:[{...p.sources[0],reviewed:285}]}));
 check("missing analysis rejected",()=>rejects(base+mark().split("\n").slice(0,2).join("\n")));
 return passed;
}

function slotHealth(metas,nowMs){
 const H=3600000, grace=15*60000;
 const cfg=[["00","2026-12-03T23:00:00+09:00"],["18","2026-12-04T00:18:00+09:00"],["55","2026-12-03T22:55:00+09:00"]];
 const scheduled=metas.filter(m=>m.kind==="scheduled");
 return cfg.map(([slot,start])=>{
  const from=Date.parse(start), horizon=nowMs-grace;
  const counts=new Map();let mismatched=0;
  for(const m of scheduled.filter(m=>m.slot===slot)){
   const t=Date.parse(m.scheduled_jst);
   if(!Number.isFinite(t)||t<from||m.scheduled_jst.slice(14,16)!==slot){mismatched++;continue}
   const i=Math.floor((t-from)/H);counts.set(i,(counts.get(i)||0)+1);
  }
  const last=Math.floor((horizon-from)/H);
  const windowStart=Math.max(0,last-23);
  let observed=0,missed=0,streak=0;
  for(let i=windowStart;i<=last;i++){if(counts.get(i)>0){observed++;streak++}else{missed++;streak=0}}
  const latest=[...counts.keys()].sort((a,b)=>b-a)[0];
  const current=Math.floor((nowMs-from)/H);
  return {slot,first_expected_jst:start,grace_minutes:15,elapsed_slots_24h:observed+missed,saved_slots_24h:observed,missing_slots_24h:missed,consecutive_matured_saved_slots:streak,latest_saved_claim_jst:latest===undefined?null:new Date(from+latest*H+9*H).toISOString().slice(0,19)+"+09:00",latest_expected_state:current<0?"not_started":counts.get(current)>0?"saved_claim":nowMs-(from+current*H)<grace?"grace_period":"missing",last_matured_expected_state:last<0?"not_started":counts.get(last)>0?"saved_claim":"missing",mismatched_metadata:mismatched,eligible_for_review_of_3_image_trial:streak>=3&&mismatched===0,independent_scheduler_verification_required:true};
 });
}
function slotHealthIssues(health){
 return health.flatMap(s=>[
  ...(s.last_matured_expected_state==="missing"?["missing_scheduled_checkpoint_slot_"+s.slot]:[]),
  ...(s.mismatched_metadata>0?["invalid_scheduled_metadata_slot_"+s.slot]:[])
 ]);
}
function slotHealthTest(slotHealth){
 const m=(slot,t,kind="scheduled")=>({slot,scheduled_jst:t,kind});
 const run=(ms,meta)=>slotHealth(meta,Date.parse(ms));
 const get=(a,s)=>a.find(x=>x.slot===s);
 const checks=[];
 function test(name,ok){if(!ok)throw Error("slot test failed "+name);checks.push(name)}
 const x=m("55","2026-12-03T22:55:00+09:00");
 test("first slot pending",get(run("2026-12-03T23:45:00+09:00",[x]),"18").latest_expected_state==="not_started");
 test("one save",get(run("2026-12-03T23:45:00+09:00",[x]),"55").consecutive_matured_saved_slots===1);
 test("duplicates not extra runs",get(run("2026-12-03T23:45:00+09:00",[x,x]),"55").saved_slots_24h===1);
 test("manual not counted",get(run("2026-12-03T23:45:00+09:00",[{...x,kind:"manual"}]),"55").saved_slots_24h===0);
 test("grace avoids early alarms",get(run("2026-12-03T23:58:00+09:00",[x]),"55").latest_expected_state==="grace_period");
 test("missing breaks streak",get(run("2026-12-04T00:15:00+09:00",[x]),"55").consecutive_matured_saved_slots===0);
 const three=[x,m("55","2026-12-03T23:55:00+09:00"),m("55","2026-12-04T00:55:00+09:00")];
 test("three consecutive candidate",get(run("2026-12-04T01:15:00+09:00",three),"55").eligible_for_review_of_3_image_trial);
 test("wrong minute not counted",get(run("2026-12-03T23:45:00+09:00",[m("55","2026-12-03T22:54:00+09:00")]),"55").mismatched_metadata===1);
 test("failed mature slot triggers independent alarm",slotHealthIssues(run("2026-12-04T00:15:00+09:00",[x])).includes("missing_scheduled_checkpoint_slot_55"));
 test("new grace period cannot hide prior mature miss",slotHealthIssues(run("2026-12-04T00:58:00+09:00",[x])).includes("missing_scheduled_checkpoint_slot_55"));
 test("unstarted slot has no missing alarm",!slotHealthIssues(run("2026-12-03T23:45:00+09:00",[x])).includes("missing_scheduled_checkpoint_slot_18"));
 test("metadata mismatch triggers alarm",slotHealthIssues(run("2026-12-03T23:45:00+09:00",[m("55","2026-12-03T22:54:00+09:00")])).includes("invalid_scheduled_metadata_slot_55"));
 test("manual evidence gate stays on",get(run("2026-12-04T01:15:00+09:00",three),"55").independent_scheduler_verification_required);
 return checks;
}
function reconcileExecutionKind(metas){
 const evidence={recording:1,image:305,slot:"55",saved_as:"2026-12-04T00:50:59+09:00",scheduled:"2026-12-04T00:55:00+09:00",commit:"a1b76ba856fb8b46483f6241ba9812d96267bb80"};
 let corrections=0;
 const effective=metas.map(m=>{if(m.recording===evidence.recording&&m.image===evidence.image&&m.slot===evidence.slot&&m.kind==="manual"&&m.scheduled_jst===evidence.saved_as){corrections++;return {...m,kind:"scheduled",scheduled_jst:evidence.scheduled,correction_basis:"scheduler history and exact saved commit independently checked in chat"};}return m});
 return {effective,corrections};
}
function executionKindTests(){
 const x={recording:1,image:305,slot:"55",kind:"manual",scheduled_jst:"2026-12-04T00:50:59+09:00"};
 const a=reconcileExecutionKind([x]),b=reconcileExecutionKind([{...x,image:306}]),c=reconcileExecutionKind([{...x,scheduled_jst:"2026-12-04T00:50:58+09:00"}]);
 if(a.corrections!==1||a.effective[0].kind!=="scheduled"||a.effective[0].scheduled_jst!=="2026-12-04T00:55:00+09:00"||x.kind!=="manual"||b.corrections||c.corrections)throw Error("execution correction test failed");
 return ["exact verified correction","unrelated manual remains manual","raw marker preserved"];
}
const fs=require("node:fs"), crypto=require("node:crypto");
const read=p=>fs.readFileSync(p,"utf8");
const sha=s=>crypto.createHash("sha1").update("blob "+Buffer.byteLength(s)+"\0").update(s).digest("hex");
const count=(s,q)=>s.split(q).length-1;
if(process.argv.includes("--test")){console.log(JSON.stringify({passed:[...selfTest(derive),...slotHealthTest(slotHealth),...executionKindTests()]},null,2));process.exit(0);}
const root="source-review/", ledger=read(root+"kaiouki.md"), progress=JSON.parse(read(root+"progress-summary.json"));
const state=derive(ledger,progress), k=progress.sources.find(s=>s.key==="kaiouki"), ledgerSha=sha(ledger);
const overview=read(root+"overview.md"), overviewSha=sha(overview);
const now=new Date(), jst=new Date(now.getTime()+32400000).toISOString(), day=jst.slice(0,10);
const diary=read("diary.html"), history=read("history.html");
const article=count(diary,'id="day-'+day+'"'), link=count(history,'href="diary.html#day-'+day+'"');
const issues=[];
if(k.reviewed!==state.reviewed||k.last_verified_ledger_sha!==ledgerSha)issues.push("precision_summary_stale");
if(progress.overview_status?.observed_ledger_sha!==overviewSha)issues.push("overview_observation_stale");
if(Number(jst.slice(11,13))>=19&&(article!==1||link!==1))issues.push("diary_missing_or_duplicate");
const checkpointMeta=[...ledger.matchAll(/<!-- review-v6 (\{[^\n]+\}) -->/g)].map(m=>JSON.parse(m[1]));
const executionKinds=reconcileExecutionKind(checkpointMeta);
const slot_checkpoint_health=slotHealth(executionKinds.effective,now.getTime());
issues.push(...slotHealthIssues(slot_checkpoint_health));
const recentScheduled=executionKinds.effective.filter(m=>m.kind==="scheduled").sort((a,b)=>Date.parse(a.scheduled_jst)-Date.parse(b.scheduled_jst)).at(-1);
if(!recentScheduled||now.getTime()-Date.parse(recentScheduled.scheduled_jst)>3*3600000||Date.parse(recentScheduled.scheduled_jst)>now.getTime()+120000)issues.push("no_recent_scheduled_checkpoint");
const overviewMarker=[...overview.matchAll(/<!-- overview-v6 kind=scheduled date=([^\n]+?) -->/g)].at(-1);
if(!overviewMarker||!Number.isFinite(Date.parse(overviewMarker[1]))||now.getTime()-Date.parse(overviewMarker[1])>3*3600000)issues.push("no_recent_scheduled_overview");
const report={historical_verified_kind_corrections:executionKinds.corrections,slot_checkpoint_health,checked_at_utc:now.toISOString(),reviewed:state.reviewed,remaining:state.remaining,next:state.next,new_checkpoint_count:state.count,scheduled_claims_not_independently_verified:state.scheduled_claims,ledger_sha:ledgerSha,issues,diary:{date:day,article,link},overview_sha:overviewSha,eta:null};
console.log(JSON.stringify(report,null,2));
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,"## Independent ledger audit\n\n\x60\x60\x60json\n"+JSON.stringify(report,null,2)+"\n\x60\x60\x60\n");
if(process.argv.includes("--sync")){
 if(k.reviewed!==state.reviewed||k.last_verified_ledger_sha!==ledgerSha){
  const delta=state.reviewed-k.reviewed;
  Object.assign(k,{reviewed:state.reviewed,clear_body:state.body,non_body:state.non_body,pending:state.pending,image_verified:state.reviewed,next:state.next,known_reported_remaining:state.remaining,last_verified_ledger_sha:ledgerSha,last_delta_reviewed:delta,last_run_kind:"deterministic_reconciliation",eta_hours:null});
  k.volumes.forEach((v,i)=>Object.assign(v,state.volumes[i]));
 }
 if(progress.eta_actual?.rate_per_hour!=null){progress.eta_previous_v6=progress.eta_actual;}
 progress.eta_actual={as_of_jst:day,rate_per_hour:null,rate_per_day:null,kaiouki_known_remaining:state.remaining,kaiouki_known_days:null,kaiouki_known_eta_jst:null,all_known_days:null,all_known_eta_jst:null,all_works_eta_jst:null,limitations:"v6: independent scheduled run evidence not yet sufficient; previous ETA invalidated"};
 progress.date_jst=day;
 progress.slot_checkpoint_health={as_of_jst:jst.slice(0,19)+"+09:00",basis:"saved checkpoint metadata only; corroborate with actual task run history before promotion",slots:slot_checkpoint_health};
 progress.last_reconciliation={date_jst:day,ledger_sha:ledgerSha,window_complete:false,overview_separate:true,mode:"deterministic_v6",scheduled_claims:state.scheduled_claims,historical_verified_kind_corrections:executionKinds.corrections};
 // Record existence/checksum without claiming semantic review or changing prior verified SHA.
 progress.overview_status={...progress.overview_status,observed_ledger_sha:overviewSha,observed_date_jst:day,semantic_review_pending:progress.overview_status?.verified_ledger_sha!==overviewSha};
 progress.diary_status={date_jst:day,article_verified:article===1,history_verified:link===1,note:"main HTML verification only; not proof of automatic publication"};
 fs.writeFileSync(root+"progress-summary.json",JSON.stringify(progress,null,2)+"\n");
}
if(process.argv.includes("--strict")&&issues.length)process.exitCode=1;
