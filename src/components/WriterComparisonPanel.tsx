"use client";
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import type {WriterComparisonCatalog,WriterComparisonView} from '@/lib/workspace-server/writer-comparison';

const endpoint='/api/experiments/writer',lastKey='diffevidence-writer-comparison-run';
const control={minHeight:44,maxWidth:'100%'};
class ComparisonUiError extends Error {}
const outcomes:Record<string,string>={ok:'작성 완료',cannot_write:'충실한 작성 불가',http_error:'공급자 응답 실패',invalid_output:'출력 검증 실패',incomplete:'출력 미완료',usage_unknown:'사용량 확인 불가',transport_error:'통신 실패',unauthorized:'권한 확인 실패',deadline:'시간 종료',aborted:'요청 중단',credential_missing:'서버 연결 미준비'};
const ms=(value:number|null|undefined)=>typeof value==='number'?(value/1000).toFixed(2)+'초':'미확인';
const fit=(value:string)=>value==='supports'?'근거상 부합':value==='contradicts'?'반대 근거 있음':'미확인';
function remember(runId:string){try{sessionStorage.setItem(lastKey,runId);}catch{/* Optional, never an execution authority. */}}

export function WriterComparisonResults({view}:{view:WriterComparisonView}){
 const refs=(ids:string[],analysis= view.baseline)=>ids.map(id=>{const r=analysis.references.find(r=>r.id===id);return r?`${r.path}:${r.startLine}-${r.endLine}`:id;}).join(' · ');
 return <section aria-label="비교 결과" style={{overflowWrap:'anywhere',minWidth:0}}>
  <h2>{view.state==='running'?'비교 요청 확인됨':'비교 실행 결과'}</h2>
  <p>합성 자료 · {view.topic} · {view.locale.toUpperCase()} · DeepSeek Flash / high</p>
  <p className="muted small">실행 {view.runId}<br/>동결 packet {view.packetHash}<br/>원 분석 {view.analysisHash}</p>
  <p role="status">{view.state==='running'?'서버에서 결과를 확인 중입니다. 이 조회는 새 모델 호출을 만들지 않습니다.':`서버 비교 시간 ${ms(view.wallMs)}. 아래 각 호출 시간은 겹칠 수 있어 합산하지 않습니다.`}</p>
  <div style={{overflowX:'auto'}}><table><caption>각 호출의 시간과 실제 보고된 토큰</caption><thead><tr><th>안</th><th>결과</th><th>전체 / 통신·본문</th><th>입력 / 출력 / 추론</th></tr></thead><tbody>
   {view.results.map(r=><tr key={r.metrics.arm}><th>{r.metrics.arm}</th><td>{outcomes[r.metrics.outcome]??'결과 확인 필요'}</td><td>{ms(r.metrics.wallMs)} / {ms(r.metrics.providerMs)}</td><td>{r.metrics.usage?`${r.metrics.usage.input} / ${r.metrics.usage.output} / ${r.metrics.usage.reasoning??'미확인'}`:'미확인'}</td></tr>)}
  </tbody></table></div>
  <p className="muted small">추론 토큰은 출력에 포함됩니다. 실제 청구액·전체 분석+writer 소요시간은 미확인입니다. 구조 검증 통과는 의미 보존이나 가독성 개선의 보증이 아닙니다.</p>
  {view.results.map(r=><article className="card" key={r.metrics.arm} style={{minWidth:0,marginTop:16}}>
   <h3>{r.metrics.arm==='B'?'B · 같은 final 입력 + 명시 양식':'C · 동결된 분석 + 별도 writer'}</h3>
   {r.metrics.arm==='B'&&<p>B는 분석도 다시 생성합니다. 판정·근거 연결 비교: {r.metrics.analysisLinksAndVerdicts==='same'?'같음(의미 동일성은 별도 확인)':r.metrics.analysisLinksAndVerdicts==='changed'?'차이 있음':'미확인'}.</p>}
   {r.presentation?.status==='ok'?r.presentation.units.map(u=><section key={u.clauseId}>
    {u.title&&<h4>{u.title.text}</h4>}
    {u.title&&<p className="muted small">근거: {refs(u.title.evidenceRefs,r.analysis??view.baseline)}</p>}
    {[...u.changes,...u.essentials].map((b,i)=><div key={i}><p>{b.text}</p><p className="muted small">근거: {refs(b.evidenceRefs,r.analysis??view.baseline)}<br/>원 설명 주소: {b.from.join(', ')}</p></div>)}
   </section>):<p>{outcomes[r.metrics.outcome]??'결과 확인 필요'}. 자동 재시도하지 않았습니다.</p>}
   {r.analysis&&<details><summary style={control}>B가 새로 만든 분석·판정</summary>{r.analysis.clauses.map(c=><div key={c.clauseId}><p>{c.purpose} · {fit(c.implementation)}</p>{c.changeDescriptions.map((d,i)=><p key={i}>{d.text}</p>)}</div>)}</details>}
  </article>)}
  <details style={{marginTop:16}}><summary style={control}>A · 수작업 합성 기준과 원 분석(모델 결과 아님)</summary>
   {view.baseline.clauses.map(c=><section key={c.clauseId}><h3>{c.purpose}</h3><p>판정: {fit(c.implementation)}</p>{c.changeDescriptions.map((d,i)=><p key={i}>{d.text}<br/><small>{refs(d.evidenceRefs)}</small></p>)}
    {(c.intentMembers??[]).map(m=><div key={m.clauseId}>{[...m.conditions,...m.exceptions].map((q,i)=><p key={i}>{q}</p>)}</div>)}
    {(c.evidenceNotes??[]).map((n,i)=><p key={i}>{n.text}<br/><small>{refs(n.evidenceRefs)}</small></p>)}
    {!!c.counterEvidenceRefs?.length&&<p>반대·미확인 근거: {refs(c.counterEvidenceRefs)}</p>}
   </section>)}
  </details>
 </section>;
}

export function WriterComparisonPanel(){
 const[catalog,setCatalog]=useState<WriterComparisonCatalog|null>(null),[topic,setTopic]=useState('behavior'),[locale,setLocale]=useState<'ko'|'en'>('ko'),[mode,setMode]=useState<'both'|'B'|'C'>('both'),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[last,setLast]=useState(''),[view,setView]=useState<WriterComparisonView|null>(null);
 const active=useRef<AbortController|null>(null),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;const c=new AbortController();
  try{setLast(sessionStorage.getItem(lastKey)??'');}catch{}
  void fetch(endpoint,{cache:'no-store',credentials:'same-origin',signal:c.signal}).then(async r=>{if(!r.ok)throw new ComparisonUiError(r.status===401?'로그인이 필요합니다. 대시보드에서 로그인한 뒤 이 주소를 다시 여세요.':r.status===403?'소유자 또는 관리자 계정이 필요합니다.':'비교 화면을 불러오지 못했습니다.');const b=await r.json();if(!b||b.source!=='synthetic'||!Array.isArray(b.cases)||b.maxCalls!==2)throw new ComparisonUiError('비교 설정을 확인하지 못했습니다.');if(mounted.current)setCatalog(b);}).catch(e=>{if(!c.signal.aborted&&mounted.current)setError(e instanceof ComparisonUiError?e.message:'비교 화면을 불러오지 못했습니다. 새로고침으로 다시 조회할 수 있습니다.');});
  return()=>{mounted.current=false;c.abort();active.current?.abort();};
 },[]);
 async function execute(check=false){
  if(active.current||!catalog||!check&&!confirmed)return;
  const controller=new AbortController();active.current=controller;setBusy(true);setError('');
  const runId=check?last:crypto.randomUUID();if(!runId){active.current=null;setBusy(false);return;}
  if(!check){setLast(runId);remember(runId);setConfirmed(false);}
  try{
   const r=await fetch(check?endpoint+'?runId='+encodeURIComponent(runId):endpoint,{method:check?'GET':'POST',cache:'no-store',credentials:'same-origin',signal:controller.signal,headers:check?{}:{'Content-Type':'application/json','x-agentproof-csrf':'same-origin'},...(check?{}:{body:JSON.stringify({topic,locale,mode,runId,confirmed:true})})});
   if(!r.ok)throw new ComparisonUiError(r.status===401?'로그인을 다시 확인하세요.':r.status===403?'이 실행은 허용되지 않았습니다.':r.status===409?'이미 접수된 비교입니다. 마지막 결과 확인을 누르세요.':r.status===404?'임시 결과를 찾지 못했습니다. 미실행·실패라고 단정할 수 없습니다. 자동 재실행하지 않습니다.':'비교를 확인하지 못했습니다. 자동 재실행하지 않습니다.');
   const b=await r.json();if(b?.runId!==runId||b.source!=='synthetic'||!['running','complete'].includes(b.state)||!Array.isArray(b.results))throw new ComparisonUiError('이 요청의 결과를 확인하지 못했습니다.');
   if(mounted.current&&active.current===controller)setView(b);
  }catch(e){if(mounted.current&&active.current===controller)setError(e instanceof ComparisonUiError?e.message:controller.signal.aborted?'요청이 중단됐습니다. 자동 재실행하지 않습니다.':'응답을 받지 못했습니다. 재실행 전에 마지막 결과 확인을 사용하세요.');}
  finally{if(active.current===controller){active.current=null;if(mounted.current)setBusy(false);}}
 }
 return <div style={{minWidth:0}}>
  <p>실제 PR 대신 고정된 합성 자료로 글 작성 방식을 비교합니다. 기존 보고서에서 원래 모델 입력을 복원하지 않습니다.</p>
  <p>B는 같은 입력으로 final을 다시 생성하고, C는 고정된 분석에서 글만 작성합니다. 일반 분석 경로와 저장 보고서는 바꾸지 않습니다.</p>
  <form onSubmit={e=>{e.preventDefault();void execute();}} className="card" aria-busy={busy}>
   <div style={{display:'flex',flexWrap:'wrap',gap:16,alignItems:'end'}}>
    <label>합성 자료<br/><select style={control} value={topic} disabled={busy||!catalog} onChange={e=>setTopic(e.target.value)}><option value="behavior">행동 변경</option><option value="config">설정·예외·미확인</option><option value="docs">문서·라이선스</option></select></label>
    <label>작성 언어<br/><select style={control} value={locale} disabled={busy||!catalog} onChange={e=>setLocale(e.target.value as 'ko'|'en')}><option value="ko">한국어</option><option value="en">English</option></select></label>
    <label>비교 방식<br/><select style={control} value={mode} disabled={busy||!catalog} onChange={e=>setMode(e.target.value as typeof mode)}><option value="both">B+C · 최대 2회</option><option value="B">B만 · 최대 1회</option><option value="C">C만 · 최대 1회</option></select></label>
   </div>
   <p>DeepSeek Flash / high · 최대 출력 32768토큰 · 선택한 자료·언어만 실행 · 자동 재시도 없음</p>
   <label style={{display:'flex',gap:10,alignItems:'center',minHeight:44}}><input type="checkbox" style={{minWidth:24,minHeight:24}} checked={confirmed} disabled={busy||!catalog} onChange={e=>setConfirmed(e.target.checked)}/>선택한 합성 자료로 유료 호출 최대 {mode==='both'?2:1}회를 실행합니다.</label>
   <div style={{display:'flex',flexWrap:'wrap',gap:12,marginTop:12}}>
    <button type="submit" className="button" style={{...control,background:'#33363b',borderColor:'#33363b',color:'#fff'}} disabled={!catalog||!confirmed||busy}>{busy?'결과 확인 중…':'선택한 비교 실행'}</button>
    <button type="button" className="button" style={control} disabled={!last||busy||!catalog} onClick={()=>void execute(true)}>마지막 결과 확인 · 호출 0회</button>
   </div>
   {busy&&<p role="status">선택한 요청을 확인하고 있습니다. 다시 실행하지 마세요.</p>}
  </form>
  {error&&<p role="alert">{error}</p>}
  {!catalog&&<p><Link href="/dashboard">대시보드에서 로그인</Link></p>}
  <p className="muted small">결과는 보고서로 저장하지 않습니다. 임시 서버 결과는 최대 15분이며 재시작으로 사라질 수 있습니다. 이탈·통신 실패 후에는 새 실행 전에 결과 확인을 사용하세요. 브라우저를 닫아도 완료된다고 보장하지 않습니다.</p>
  {view&&<WriterComparisonResults view={view}/>}
 </div>;
}
