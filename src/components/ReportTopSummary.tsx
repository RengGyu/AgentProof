import {purposeIntentScopeKey} from '@/lib/purpose-intent-comparison';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ExternalLink, CircleCheck, CircleDashed, CircleX, CircleHelp } from 'lucide-react';
import { presentEvidenceLimitation } from '@/lib/tenant-report-language';
import type { DashboardReportDetail } from '@/lib/github-dashboard-view-model';
import type { ExecutionEvidenceItem } from '@/lib/execution-evidence';
import {purposeChangeParts, purposeClauseDisplay, purposeConflictingRequests, purposeDisplayedFit, purposeNoteShownInRow, purposeOpenConditions, purposeOpenSplit, purposeReferenceLabel, purposeSampleConflictText, purposeUnboundReferences, purposeTableRows, purposeVerdict, purposeVerdictState, type PurposeRowNote, type PurposeVerdictState} from '@/lib/shared-report-copy';
import {purposeReferenceUrl, type PrEvidenceReview} from '@/lib/pr-evidence-review';
import {reportCopy, type ReportCopy} from './report-copy';
import {ReportRowFeedback} from './ReportRowFeedback';
import {CHANGE_CELL_CHIPS, changeCell, changeCellLiterals, changeSentences, markCodeTokens, middleTruncateFolder, type ChangeCell} from '@/lib/change-cell';
import type {WorkspaceClient} from '@/lib/workspace-client';
type PurposeReview = NonNullable<NonNullable<DashboardReportDetail['report']>['purposeReview']>;
type PurposeClause = PurposeReview['clauses'][number];
export function purposeFitLabel(clause: PurposeClause, t: ReportCopy): ['fit'|'partial'|'conflict'|'none',string] {
  return purposeVerdict(clause,t);
}
/** One shape per state, so the four read apart without colour: closed ring + check, open ring + check, cross, question mark. */
/** A code-fit row with open conditions reads as two chips: the fit, then what is left. The full label stays in aria-label and exports. */
const openChip=(tone:string,label:string)=>tone==='fit'&&label.includes(' · ')?label.slice(label.indexOf(' · ')+3):null;
const StatusIcon=({state}:{state:PurposeVerdictState})=>{const props={size:22,strokeWidth:1.8,'aria-hidden':true} as const;
  return state==='fit'?<CircleCheck {...props}/>:state==='core'?<CircleDashed {...props}><path d="m9 12 2 2 4-4"/></CircleDashed>:state==='conflict'?<CircleX {...props}/>:<CircleHelp {...props}/>;};
/** Long condition lists show this many; the rest sit behind their own disclosure. */
const CONDITIONS_SHOWN=3;
/** Screen label of a row note: one term for what is left to check, its own for a conflict. Exports keep the stored label. */
function rowNoteLabel(note:PurposeRowNote,state:PurposeVerdictState,t:ReportCopy){
  // E88: a contradicted request is what conflicts, not why; the description check keeps its own label beside it.
  if(note.kind==='request_conflict'||note.kind==='description')return note.label;
  if(state==='conflict')return t.rowNoteConflict;
  return note.kind==='condition'||note.kind==='focus'||note.kind==='unconfirmed'?t.rowNoteLeft:note.label;
}
type PurposeRow=ReturnType<typeof purposeTableRows>[number];
/** Screen-only count group of a row: its verdict state, except that a fit row whose core was confirmed with conditions or additional
 *  requests still open (E86 promotion) is counted apart from a fully confirmed fit. The row itself keeps its fit display. */
type CountGroup=PurposeVerdictState|'open';
const COUNT_ORDER:readonly CountGroup[]=['conflict','check','core','open','fit'];
function countGroup(c:PurposeClause):CountGroup{const state=purposeVerdictState(c);return state==='fit'&&purposeDisplayedFit(c).promoted&&purposeOpenConditions(c).length?'open':state;}
/** Name of the open group: conditions, additional requests, or both, summed over its rows (purposeOpenSplit). */
function openGroupName(rows:PurposeRow[],t:ReportCopy){
  const split=rows.filter(r=>countGroup(r.clause)==='open').map(r=>purposeOpenSplit(r.clause));
  const conditions=split.some(x=>x.conditions>0),requests=split.some(x=>x.requests>0);
  return t.openStateName[conditions&&requests?'mixed':requests?'requests':'conditions'];
}
/** The lines a count category opens, in row order. Only text the row already shows is used: its first row note under the same label;
 *  a list note (open conditions, contradicted requests) gives its first item and how many more. A row with no note (a conflict without
 *  a stored reason) shows its change as the table does. A fully confirmed fit row shows its number and purpose only. */
function categoryItems(rows:PurposeRow[],t:ReportCopy,references:PurposeReview['references']){
  return rows.map(row=>{const c=row.clause,group=countGroup(c),state=purposeVerdictState(c),note=row.verdictNotes[0];
    if(group==='fit')return {row,group,state,label:'',text:''};
    if(!note)return {row,group,state,label:'',text:changeCell(c,references)?.label??row.change};
    const list=note.kind==='condition'?purposeOpenConditions(c).map(x=>x.text):note.kind==='request_conflict'?purposeConflictingRequests(c).map(x=>x.text):[];
    const more=list.length-1,text=list.length?list[0]+(more>0?' '+t.moreConditions.replace('{n}',String(more)):''):note.text;
    return {row,group,state,label:rowNoteLabel(note,state,t),text};});
}
/** E90: a file path in row text may break after a slash instead of inside a file name; the text itself is unchanged. */
function pathBreaks(text:string):ReactNode{const out:ReactNode[]=[];let last=0;for(const m of text.matchAll(/\S\/(?=\S)/g)){const end=m.index+2;out.push(text.slice(last,end),<wbr key={end}/>);last=end;}return out.length?[...out,text.slice(last)]:text;}
/** E97: stored text with code-shaped parts in <code>; every character is the stored one, React escapes it. */
function CodeText({text,literals}:{text:string;literals:string[]}):ReactNode{return markCodeTokens(text,literals).map((part,i)=>part.code?<code className="report-change-token" translate="no" key={i}>{part.text}</code>:part.text);}
/** E97: the full stored change of a labelled row, one item per sentence, code-shaped words marked. It sits in the row's details fold. */
function ChangeExplanation({cell,text,t}:{cell:ChangeCell;text:string;t:ReportCopy}){
  const literals=changeCellLiterals(cell),sentences=changeSentences(text);
  return <section className="report-primary-changes report-change-text"><h4>{t.changeExplanation}</h4>{sentences.length>1?<ul>{sentences.map((sentence,i)=><li key={i}><CodeText text={sentence.trim()} literals={literals}/></li>)}</ul>:<p><CodeText text={text} literals={literals}/></p>}</section>;
}
/** E97: the change cell of a row with a stored label: the label and the cited files. The full sentence waits in the row's details. */
function ChangeCellView({cell,clauseId,open,more,saved,t,readCode,isOrigin}:{cell:ChangeCell;clauseId:string;open:boolean;more:number;saved:PurposeReview;t:ReportCopy;readCode?:ReadCode;isOrigin:(origin:CodeOrigin)=>boolean}){
  const origin:CodeOrigin={clauseId,kind:'reader_row_change',index:0},shown=open?cell.files:cell.files.slice(0,CHANGE_CELL_CHIPS),hidden=open?[]:cell.files.slice(CHANGE_CELL_CHIPS);
  // A chip opens the file at its first readable cited location, after-change side first; nothing is chosen from paths alone.
  const readable=(ids:string[])=>[...ids].sort((a,b)=>Number(saved.references.find(r=>r.id===a)?.side==='base')-Number(saved.references.find(r=>r.id===b)?.side==='base')).find(id=>readCode?.readable.has(id));
  const folder=cell.folder?middleTruncateFolder(cell.folder):'';
  return <>
    <p className="report-row-text report-change-label"><strong>{cell.label}</strong></p>
    {cell.files.length?<div className="report-change-files">
      <p className="report-change-folder" title={cell.folder||undefined}>{t.changeFiles(cell.files.length)}{folder?<> · <span translate="no">{folder}</span></>:null}</p>
      <ul className="report-change-chips">{shown.map(file=>{const id=readable(file.referenceIds),pressed=Boolean(id&&readCode?.selected&&file.referenceIds.includes(readCode.selected.id)&&isOrigin(origin));
        return <li key={file.path}>{id?<button type="button" className="report-change-chip" aria-pressed={pressed} title={file.path} aria-label={`${t.viewCode}: ${file.path}`} onClick={event=>readCode!.onRead(id,origin,event.currentTarget)}><code translate="no">{file.name}</code></button>:<span className="report-change-chip" title={file.path}><code translate="no">{file.name}</code></span>}</li>;})}
        {hidden.length?<li><span className="report-change-more" title={hidden.map(file=>file.path).join('\n')} aria-label={t.moreFilesLabel(hidden.length)}>{t.moreFiles(hidden.length)}</span></li>:null}</ul>
    </div>:null}
    {!open&&more?<p className="report-change-more-note"><span className="report-row-more" aria-label={t.moreInRowLabel.replace('{n}',String(more))} title={t.moreInRowLabel.replace('{n}',String(more))}>{t.moreInRow.replace('{n}',String(more))}</span></p>:null}
  </>;
}
/** Same stored sentence, ignoring only a closing full stop: an opened row then shows it once, in the row. */
const sameSentence=(a:string,b:string)=>a.trim().replace(/[.。]$/,'')===b.trim().replace(/[.。]$/,'');
/** Which description (clause + original array kind/index) a code request came from; UI state only, never stored. */
export type CodeOrigin = {clauseId:string;kind:'change'|'test'|'scope'|'unconfirmed'|'reader_summary'|'summary'|'unbound'|'counter'|'sample_conflict'|'note'|'reader_title'|'reader_change'|'reader_essential'|'reader_row_change'|'reader_row_note';index:number};
export const sameCodeOrigin=(a?:CodeOrigin,b?:CodeOrigin)=>Boolean(a&&b&&a.clauseId===b.clauseId&&a.kind===b.kind&&a.index===b.index);
/** readCode: the dashboard's cited-code reader; offered only for references whose exact-revision file the existing code API can read. */
type ReadCode = {readable:Set<string>;onRead:(id:string,origin?:CodeOrigin,trigger?:HTMLElement)=>void;selected?:{id:string;origin?:CodeOrigin}};
export function PurposeReferences({ids,saved,review,t,readCode,origin}: {ids:string[];saved:PurposeReview;review?:PrEvidenceReview;t:ReportCopy;readCode?:ReadCode;origin?:CodeOrigin}) {
  return <ul className="report-cited-refs">{ids.map(id=>{
    const ref=saved.references.find(e=>e.id===id);if(!ref)return null;
    const url=review?purposeReferenceUrl(review,ref):undefined;
    const side=ref.side==='base'?t.beforeChange:t.afterChange;
    const ambiguous=saved.references.some(e=>e.id!==ref.id&&e.path===ref.path&&e.side===ref.side&&e.startLine===ref.startLine&&e.endLine===ref.endLine&&e.revision!==ref.revision);
    const marker=(ref.side==='base'?t.beforeChange:'')+(ambiguous?(ref.side==='base'?' · ':'')+ref.revision.slice(0,7):'');
    const label=<><code translate="no">{purposeReferenceLabel(ref,saved.references)}</code>{marker?<span className="report-ref-side">{marker}</span>:null}</>;
    const github=`${ref.path}, ${side}, ${t.lines} ${ref.startLine}-${ref.endLine}, ${t.openOnGitHub}`;
    // A readable location's file:line label opens the in-app reader; the exact GitHub link stays a separate control.
    // A location with neither opens its full path in place, so no separate "Path" control sits beside every chip.
    const readable=readCode?.readable.has(id),pressed=Boolean(readable&&readCode?.selected?.id===id&&sameCodeOrigin(readCode.selected.origin,origin));
    return <li key={id} data-reference-id={id}>{readable?<button type="button" className="report-ref-read" aria-pressed={pressed} title={ref.path} aria-label={`${t.viewCode}: ${ref.path}, ${side}, ${t.lines} ${ref.startLine}-${ref.endLine}`} onClick={event=>readCode!.onRead(id,origin,event.currentTarget)}>{label}</button>:url?<a className="report-purpose-ref-link" href={url} target="_blank" rel="noreferrer" title={ref.path} aria-label={github}>{label}<ExternalLink size={13} aria-hidden="true"/></a>:<details className="report-ref-full"><summary className="report-ref-location" aria-label={`${ref.path}, ${side}, ${t.lines} ${ref.startLine}-${ref.endLine}`}>{label}</summary><code translate="no">{ref.path}</code></details>}
      {readable&&url?<a className="report-ref-github" href={url} target="_blank" rel="noreferrer" aria-label={github} title="GitHub"><ExternalLink size={15} aria-hidden="true"/></a>:null}</li>;
  })}</ul>;
}
/** Folded notes: an open code view forces them open, and clearing it never collapses them (the trigger must stay focusable). */
function PointNotes({id,keepOpen,label,children,className='report-point-notes'}:{id:string;keepOpen:boolean;label:string;children:ReactNode;className?:string}) {
  const ref=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{if(keepOpen&&ref.current)ref.current.open=true;},[keepOpen]);
  return <details ref={ref} id={id} className={className}><summary>{label}</summary>{children}</details>;
}
/** One renderer owns overview, every claim with its refs, and optional source details. */
/** feedback: a stored report opened by its own workspace member; each opened row then offers the problem report form.
 *  The form is keyed by report, so a draft or a "Sent" state never carries to another saved report with the same row id. */
export function ReportTopSummary({report,review,executionItems=[],actions,readCode,feedback,omitVerdictNotice}: {omitVerdictNotice?:boolean;report:DashboardReportDetail['report'];review?:PrEvidenceReview;stored?:boolean;executionItems?:ExecutionEvidenceItem[];actions?:ReactNode;readCode?:ReadCode;feedback?:{reportId:string;runtime:Pick<WorkspaceClient,'request'>}}) {
  const saved=report?.purposeReview;
  // Row disclosure state; a row holding the selected code origin is opened and stays open so its trigger remains focusable.
  const [openRows,setOpenRows]=useState<ReadonlySet<string>>(()=>new Set());
  // The one count category whose rows are listed under the counts; none at first.
  const [openGroup,setOpenGroup]=useState<CountGroup|null>(null);
  const tableRef=useRef<HTMLTableElement>(null);
  const selectedClause=readCode?.selected?.origin?.clauseId;
  useEffect(()=>{if(selectedClause)setOpenRows(rows=>rows.has(selectedClause)?rows:new Set([...rows,selectedClause]));},[selectedClause]);
  if(!saved?.clauses.length)return <LegacySummary report={report} review={review}/>;
  // Every row note shows on screen as in the exports, including the plain line that nothing specific was named to check.
  const t=reportCopy(saved.locale),rows=purposeTableRows(saved);
  // Screen-only count per verdict state, most urgent first; derived from the same rows the table shows. A fit row with open items counts apart.
  const counts=COUNT_ORDER.map(group=>[group,rows.filter(r=>countGroup(r.clause)===group).length] as const).filter(([,n])=>n>0);
  // Counts only on a report with more than one row; a single-row report keeps its row note only.
  const showCounts=counts.length>0&&rows.length>1,key=rows[0].clause.clauseId,titleId='purpose-table-title-'+key,listId='purpose-count-rows-'+key;
  const countId=(group:CountGroup)=>`purpose-count-${group}-${key}`;
  // Each count opens the short list of its own rows; tapping it again closes the list, another count switches to its rows.
  const shownGroup=showCounts&&counts.some(([group])=>group===openGroup)?openGroup:null;
  const shownItems=shownGroup?categoryItems(rows.filter(r=>countGroup(r.clause)===shownGroup),t,saved.references):[];
  // A line opens its row (same state as the row toggle) and brings it into view with focus on the row's toggle.
  const goToRow=(clauseId:string)=>{setOpenRows(current=>current.has(clauseId)?current:new Set([...current,clauseId]));
    requestAnimationFrame(()=>{const row=[...tableRef.current?.querySelectorAll<HTMLElement>('tr[data-purpose-clause]')??[]].find(r=>r.dataset.purposeClause===clauseId);if(!row)return;
      row.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});row.querySelector<HTMLElement>('.report-row-toggle')?.focus({preventScroll:true});});};
  const toggleRow=(clauseId:string)=>setOpenRows(current=>{const next=new Set(current);if(next.has(clauseId)&&selectedClause!==clauseId)next.delete(clauseId);else next.add(clauseId);return next;});
  const refs=(ids:string[],origin?:CodeOrigin)=><PurposeReferences ids={ids} saved={saved} review={review} t={t} readCode={readCode} origin={origin}/>;
  const originIndex=(c:PurposeClause,kind:'change'|'test'|'scope'|'unconfirmed',item:{text:string;evidenceRefs:string[]})=>(kind==='change'?c.changeDescriptions:kind==='test'?c.testDescriptions:kind==='unconfirmed'?c.unconfirmed??[]:c.scopeNotes??[]).indexOf(item);
  const checks=[['CI',report?.testing?.ciStatus],['Lint',report?.testing?.lintStatus],['Typecheck',report?.testing?.typecheckStatus]];
  const recorded=checks.filter(([,s])=>s==='passed'||s==='failed'||s==='pending');
  // origin uses the item's index in the original clause array, never the index in a filtered display list.
  const isOrigin=(origin:CodeOrigin)=>Boolean(readCode?.selected&&sameCodeOrigin(readCode.selected.origin,origin));
  // Code/test notes stay beside the point they explain, folded; an open code view keeps its note expanded.
  const notesId=(c:PurposeClause,anchor:number)=>`point-notes-${c.clauseId}-${anchor}`;
  const pointNotes=(c:PurposeClause,pointIndex:number)=>{const d=purposeClauseDisplay(c),groups=d.pointNotes(pointIndex),links=[...new Set(d.pointNoteLinks(pointIndex).map(g=>g.anchor))];if(!groups.length&&!links.length)return null;
    // origin keeps the stored note index; a shared note shows once under its first point and later points link to it.
    return <>{groups.length?<PointNotes id={notesId(c,pointIndex)} keepOpen={groups.some(g=>g.noteIndexes.some(index=>isOrigin({clauseId:c.clauseId,kind:'note',index})))} label={t.pointEvidence}>{groups.map(({note,noteIndex,noteIndexes})=>{const origin:CodeOrigin={clauseId:c.clauseId,kind:'note',index:noteIndex};const selected=noteIndexes.some(index=>isOrigin({clauseId:c.clauseId,kind:'note',index}));
      return <div className={`report-claim report-point-note${selected?' is-code-origin':''}`} data-claim="note" data-note-kind={note.kind} key={noteIndex}><p><span className="report-note-kind">{t.noteKind[note.kind]}</span> {note.text}</p>{refs(note.evidenceRefs,origin)}</div>;})}</PointNotes>:null}
      {links.map(anchor=><button type="button" className="report-point-note-link" key={anchor} aria-controls={notesId(c,anchor)} onClick={()=>{const target=document.getElementById(notesId(c,anchor)) as HTMLDetailsElement|null;if(!target)return;target.open=true;target.scrollIntoView({block:'nearest'});target.querySelector('summary')?.focus();}}>{t.sameEvidenceAs.replace('{n}',String(anchor+1))}</button>)}</>;};
  const description=(c:PurposeClause,item:{text:string;evidenceRefs:string[]},kind:'change'|'test'|'scope'|'unconfirmed',index:number,context?:ReactNode,textInRow=false)=>{const origin:CodeOrigin={clauseId:c.clauseId,kind,index:originIndex(c,kind,item)};return <div className={`report-claim${isOrigin(origin)?' is-code-origin':''}`} data-claim={kind} key={index}>{textInRow?null:<p>{context??item.text}</p>}{item.evidenceRefs.length?refs(item.evidenceRefs,origin):null}{kind==='change'?pointNotes(c,origin.index):null}</div>;};
  const readerBlock=(c:PurposeClause,b:import('@/lib/purpose-contract').PurposeReaderBlock,kind:'reader_change'|'reader_essential'|'reader_row_change'|'reader_row_note',index:number)=>{const origin:CodeOrigin={clauseId:c.clauseId,kind,index};return <div className={`report-claim${isOrigin(origin)?' is-code-origin':''}`} data-claim={kind} key={kind+index}><p>{b.text}</p>{refs(b.evidenceRefs,origin)}</div>;};
  // One purpose's evidence: what the PR asks for first, then what changed with exact refs, then caveats. The verdict stays in the row.
  // A note already shown in full above the panel keeps only its evidence here.
  const shownInRow=(c:PurposeClause,kind:'source'|'unconfirmed',index:number)=>purposeVerdict(c,t)[0]!=='fit'&&purposeNoteShownInRow(c,t,kind,index);
  const conditionList=(items:{state:'confirmed'|'open';text:string}[],start=0)=><ul>{items.map((x,i)=><li key={start+i}><span className={`report-condition-state is-${x.state}`}>{x.state==='open'?t.conditionUnconfirmed:t.conditionState.confirmed}</span> {x.text}</li>)}</ul>;
  const rowBody=(row:ReturnType<typeof purposeTableRows>[number])=>{const c=row.clause,d=purposeClauseDisplay(c),unbound=purposeUnboundReferences(c),state=purposeVerdictState(c);
    // The opened row already shows the change and at most one note; the panel adds what they leave out.
    const leftLabel=state==='conflict'&&!d.conflictingRequests.length?t.rowNoteConflict:t.rowNoteLeft,rowNote=row.verdictNotes[0];
    const primary=d.primaryDescriptions.map((item,i)=>({item,i,repeated:d.primaryKind==='change'&&sameSentence(item.text,row.change)})).filter(({item,i,repeated})=>!repeated||item.evidenceRefs.length>0||d.pointNotes(i).length>0||d.pointNoteLinks(i).length>0);
    const unconfirmed=d.unconfirmed.map((item,i)=>{const link=shownInRow(c,'unconfirmed',i);
      // A complete note needs only its evidence here; a shortened one continues with the rest of its stored text.
      const rest=!link&&rowNote?.kind==='unconfirmed'&&rowNote.index===i&&!rowNote.complete?purposeChangeParts(item.text).rest:'';
      return {item,i,link,context:rest||undefined};}).filter(({item,link})=>!link||item.evidenceRefs.length>0);
    // E86: open extra requests of the PR description list under their own heading; a report without any renders as before.
    const requestEntries=(c.claimFit?.conditions??[]).filter(x=>x.kind==='additional_request'),claimEntries=requestEntries.length?(c.claimFit?.conditions??[]).filter(x=>x.kind!=='additional_request'):c.claimFit?.conditions??[];
    // E91: an open condition the row note already shows in full is not listed a second time below it.
    // The opened row lists every condition once, open ones first; the closed row's short note hides while it is open.
    const listed=[...claimEntries.filter(x=>x.state==='open'),...claimEntries.filter(x=>x.state!=='open')];
    const intent=d.intentDetails.filter(m=>m.purpose&&m.purpose!==c.purpose||m.conditions.length||m.exceptions.length);
    return <div className="report-row-panel">
    <div className="report-detail-scope">{t.sourceScope}</div>
    {/* A core match's confirmed and open conditions come first: on a phone they were otherwise one to two screens below the verdict. */}
    {c.claimFit&&(listed.length||!claimEntries.length&&!requestEntries.length)?<section className="report-primary-changes report-condition-states" aria-label={t.conditionStates}><h4>{t.conditionStates}</h4>{conditionList(listed.slice(0,CONDITIONS_SHOWN))}{listed.length>CONDITIONS_SHOWN?<details className="report-row-disclosure report-more-conditions"><summary>{t.moreConditionsShow.replace('{n}',String(listed.length-CONDITIONS_SHOWN))}</summary>{conditionList(listed.slice(CONDITIONS_SHOWN),CONDITIONS_SHOWN)}</details>:null}</section>:null}
    {requestEntries.length?<section className="report-primary-changes report-condition-states report-additional-requests" aria-label={t.openAdditionalRequests}><h4>{t.openAdditionalRequests}</h4><ul>{requestEntries.map((x,i)=><li key={i}>{x.text}</li>)}</ul></section>:null}
    {!d.readerRow&&d.readerPresentation&&d.changeSummary?<div className={`report-summary-evidence report-claim${isOrigin({clauseId:c.clauseId,kind:'summary',index:0})?' is-code-origin':''}`} data-claim="summary"><h4>{t.summaryEvidence}</h4>{refs(d.changeSummary.evidenceRefs,{clauseId:c.clauseId,kind:'summary',index:0})}</div>:null}
    {d.readerRow&&!changeCell(c,saved.references)?.files.length?<section className={`report-row-reader-evidence report-claim${isOrigin({clauseId:c.clauseId,kind:'reader_row_change',index:0})?' is-code-origin':''}`} data-claim="reader_row_change">{!changeCell(c,saved.references)&&purposeChangeParts(d.readerRow.change.text).rest?<p className="report-row-change-rest">{purposeChangeParts(d.readerRow.change.text).rest}</p>:null}<h4>{t.summaryEvidence}</h4>{refs(d.readerRow.change.evidenceRefs,{clauseId:c.clauseId,kind:'reader_row_change',index:0})}</section>:null}
    {!d.readerRow&&d.readerPresentation?<section className="report-primary-changes">{d.readerPresentation.title?<div>{d.changeSummary?<p>{d.readerPresentation.title.text}</p>:null}{refs(d.readerPresentation.title.evidenceRefs,{clauseId:c.clauseId,kind:'reader_title',index:0})}</div>:null}{d.readerPresentation.changes.map((b,i)=>readerBlock(c,b,'reader_change',i))}{d.readerPresentation.essentials.map((b,i)=>readerBlock(c,b,'reader_essential',i))}</section>:null}
    {!d.readerRow&&!d.readerPresentation&&primary.length?<section className="report-primary-changes"><h4>{d.primaryKind==='change'?t.rowChanges:t.relatedTests}</h4>{primary.map(({item,i,repeated})=>description(c,item,d.primaryKind,i,undefined,repeated))}</section>:null}
    {!d.readerRow&&!d.readerPresentation&&d.primaryTests.length?<section className="report-primary-changes"><h4>{t.relatedTests}</h4>{d.primaryTests.map((item,i)=>description(c,item,'test',i))}</section>:null}
    {c.sourceConflicts?.length?<section className="report-primary-changes" aria-label={t.intentConflict}>
      {c.sourceConflicts.map(pair=><div className="report-claim" key={JSON.stringify([pair.memberId,purposeIntentScopeKey(pair)])}>
        {[[pair.prBodySpanId,pair.prBodyMeaning],[pair.linkedIssueSpanId,pair.linkedIssueMeaning]].map(([id,meaning])=>{
          const source=saved.authorReferences!.find(author=>author.id===id)!;
          return <div key={id}><h4>{t.sourceKind[source.kind]}</h4><p>{meaning}</p>
            <blockquote>{source.excerpt}</blockquote>
            {source.url?<a href={source.url} target="_blank" rel="noopener noreferrer">{t.openOnGitHub}</a>:null}
          </div>;
        })}
      </div>)}
    </section>:null}
    {c.unmodifiedConditions?<section className="report-primary-changes" aria-label={t.unmodifiedLines}><h4>{t.unmodifiedLines}</h4><ul>{c.unmodifiedConditions.map((x,i)=><li key={i}>{x.text}</li>)}</ul></section>:null}
    {c.sourceNotes?.length?<PointNotes id={'source-notes-'+c.clauseId} keepOpen={false} label={t.sourceNotes}>{c.sourceNotes.map((note,i)=><div className="report-claim" key={i}>{shownInRow(c,'source',i)?null:<p>{note.text}</p>}{refs(note.evidenceRefs)}<ul>{note.sourceRefs.map(id=>{const a=saved.authorReferences!.find(a=>a.id===id)!;return <li key={id}>{a.url?<a href={a.url} target="_blank" rel="noopener noreferrer">{t.sourceKind[a.kind]}</a>:<span>{t.sourceKind[a.kind]}</span>}<blockquote>{a.excerpt}</blockquote></li>;})}</ul></div>)}</PointNotes>:null}
    {/* E88: the author requests the analysis judged as contradicted; a request shown in full above keeps only its evidence here. */}
    {d.conflictingRequests.length?<section className="report-primary-changes report-request-conflict" aria-label={t.requestConflict}><h4>{t.requestConflict}</h4>{d.conflictingRequests.map((item,i)=><div className="report-claim" data-claim="request_conflict" key={i}>{purposeNoteShownInRow(c,t,'request_conflict',i)?null:<p>{item.text}</p>}{refs(item.evidenceRefs)}</div>)}</section>:null}
    {unconfirmed.length?<section className="report-primary-changes report-unconfirmed"><h4>{leftLabel}</h4>{unconfirmed.map(({item,i,link,context})=>i<(c.unconfirmed?.length??0)?description(c,item,'unconfirmed',i,context,link):<div className="report-claim" key={'requirement-'+i}>{link?null:<p>{context??item.text}</p>}{refs(item.evidenceRefs)}</div>)}</section>:null}
    {!d.readerRow&&!d.readerPresentation&&d.summaryRefs.length?<div className="report-summary-evidence" aria-label={t.summaryEvidence}>{refs(d.summaryRefs,{clauseId:c.clauseId,kind:'summary',index:0})}</div>:null}
    {unbound.length?<section className="report-primary-changes"><h4>{t.selectedLocations}</h4>{refs(unbound,{clauseId:c.clauseId,kind:'unbound',index:0})}</section>:null}
    {c.counterEvidenceRefs?.length?<section className="report-primary-changes"><h4>{t.counterEvidence}</h4>{refs(c.counterEvidenceRefs,{clauseId:c.clauseId,kind:'counter',index:0})}</section>:null}
    {/* E87: the author's text this row differs from; the reason itself is the row note above, shown again only when it is not. */}
    {c.descriptionCheck?<section className="report-primary-changes report-description-check" aria-label={t.descriptionCheck}><h4>{t.descriptionCheck}</h4>{row.verdictNotes.some(n=>n.kind==='description')?null:<p>{c.descriptionCheck.text}</p>}<ul>{c.descriptionCheck.sourceRefs.map(id=>{const a=saved.authorReferences!.find(a=>a.id===id)!;return <li key={id}>{a.url?<a href={a.url} target="_blank" rel="noopener noreferrer">{t.sourceKind[a.kind]}</a>:<span>{t.sourceKind[a.kind]}</span>}<blockquote>{a.excerpt}</blockquote></li>;})}</ul></section>:null}
    {c.sampleConflict?<section className="report-primary-changes report-sample-conflict" aria-label={t.sampleConflict}><h4>{t.sampleConflict}</h4>{rowNote?.kind==='sample_conflict'?null:<p>{purposeSampleConflictText(c,t)}</p>}{refs(c.sampleConflict.evidenceRefs,{clauseId:c.clauseId,kind:'sample_conflict',index:0})}</section>:null}
    {!d.readerRow&&d.readerPresentation?<section className="report-primary-changes"><h4>{t.analysisDetails}</h4>{d.changeDescriptions.map((item,i)=>description(c,item,'change',i))}{d.testDescriptions.map((item,i)=>description(c,item,'test',i))}</section>:null}
    {/* E89: an opened row shows the change, what is left and its evidence; everything else waits behind one fold. */}
    {Boolean(d.readerRow?.notes.length||intent.length||d.readerRow||c.sourceAssessment?.excludedClaims.length||d.scopeNotes.length||(!d.readerRow&&!d.readerPresentation&&d.detailTests.length))?<PointNotes id={`row-more-${c.clauseId}`} keepOpen={Boolean(readCode?.selected?.origin?.clauseId===c.clauseId&&['change','test','note','summary','reader_row_note','scope'].includes(readCode.selected.origin.kind))} label={t.moreDetails} className="report-row-disclosure report-row-details-fold">
    {d.readerRow&&changeCell(c,saved.references)?<ChangeExplanation cell={changeCell(c,saved.references)!} text={d.readerRow.change.text} t={t}/>:null}
    {d.readerRow?.notes.length?<section className="report-primary-changes"><h4>{t.rowNotes}</h4>{d.readerRow!.notes.map((b,i)=>readerBlock(c,b,'reader_row_note',i))}</section>:null}
    {intent.length?<details className="report-row-disclosure report-row-intent"><summary>{t.statedPurpose}</summary><section className="report-primary-changes">{intent.map((member,index)=><div key={index}>{member.purpose&&member.purpose!==c.purpose?<p className="report-row-intent-purpose">{member.purpose}</p>:null}{member.conditions.length||member.exceptions.length?<dl className="report-intent-scope">{member.conditions.length?<div><dt>{t.conditions}</dt><dd><ul>{member.conditions.map((v,i)=><li key={i}>{v}</li>)}</ul></dd></div>:null}{member.exceptions.length?<div><dt>{t.exceptions}</dt><dd><ul>{member.exceptions.map((v,i)=><li key={i}>{v}</li>)}</ul></dd></div>:null}</dl>:null}</div>)}</section></details>:null}
    {d.readerRow?<PointNotes id={`row-analysis-${c.clauseId}`} keepOpen={Boolean(readCode?.selected?.origin?.clauseId===c.clauseId&&['change','test','note','summary'].includes(readCode.selected.origin.kind))} label={t.analysisDetails}>{d.changeSummary?<div className={`report-summary-evidence report-claim${isOrigin({clauseId:c.clauseId,kind:'summary',index:0})?' is-code-origin':''}`} data-claim="summary"><h4>{t.summaryEvidence}</h4><p>{d.changeSummary.text}</p>{refs(d.changeSummary.evidenceRefs,{clauseId:c.clauseId,kind:'summary',index:0})}</div>:null}<section className="report-primary-changes">{d.changeDescriptions.map((item,i)=>description(c,item,'change',i))}{d.testDescriptions.map((item,i)=>description(c,item,'test',i))}</section></PointNotes>:null}
    {c.sourceAssessment?.excludedClaims.length?<section className="report-primary-changes"><h4>{t.outsideScope}</h4><ul>{c.sourceAssessment.excludedClaims.map((item,i)=><li key={i}>{item.text}</li>)}</ul></section>:null}
    {d.scopeNotes.length?<section className="report-scope-notes"><h4>{t.scopeLabel}</h4>{d.scopeNotes.map((item,i)=>description(c,item,'scope',i))}</section>:null}
    {!d.readerRow&&!d.readerPresentation&&d.detailTests.length?<section className="report-primary-changes"><h4>{t.relatedTests}</h4>{d.detailTests.map((item,i)=>description(c,item,'test',i))}</section>:null}
    </PointNotes>:null}
    {feedback?<ReportRowFeedback key={feedback.reportId} reportId={feedback.reportId} clause={c} locale={saved.locale} runtime={feedback.runtime}/>:null}
  </div>;};
  return <section className="report-top-summary report-hierarchy" aria-label={t.summary} lang={saved.locale==='ko'?'ko':undefined}>
    <div className="report-overview">
      {report?.purposeAssessmentSummary?.limitations.includes('localization_no_source_seeded')?<section className="report-localization-seed-limitation" aria-label={t.localizationNoSourceSeeded}><h3>{t.localizationNoSourceSeeded}</h3><p>{t.localizationNoSourceSeededNote}</p></section>:null}
      {report?.purposeAssessmentSummary?.limitations.includes('localization_invalid')?<section className="report-localization-limitation" aria-label={t.localizationInvalid}><h3>{t.localizationInvalid}</h3><p>{t.localizationInvalidNote}</p></section>:null}
      {saved.completionFallbacks?.some(f=>f.origin==='writer_cannot_write')?<section className="report-writer-limitation" aria-label={t.writerLimited}><h3>{t.writerLimited}</h3><p>{saved.completionFallbacks.some(f=>f.origin==='writer_cannot_write'&&f.reason==='provider_refusal')?t.writerRefusedNote:t.writerLimitedNote}</p></section>:null}
      {/* Table first: every assessed purpose, its exact saved modification and its own verdict; details open per row. */}
      {/* Explicit table roles: the narrow layout stacks cells with display, which would otherwise drop the table semantics. */}
      {/* With the count buttons in the caption, the table is named by its heading alone. */}
      <table ref={tableRef} className="report-purpose-table" role="table" aria-labelledby={showCounts?titleId:undefined}>
        <caption className="report-purpose-table-caption"><h3 id={showCounts?titleId:undefined}>{t.purposeTable}</h3>{showCounts?<>
          <p className="report-verdict-counts" role="group" aria-label={t.verdictCounts}>{counts.map(([group,n])=><button type="button" id={countId(group)} className="report-count-toggle" aria-expanded={shownGroup===group} aria-controls={listId} onClick={()=>setOpenGroup(current=>current===group?null:group)} key={group}>
            <span className={`state-${group==='open'?'fit-open':group}`}><i aria-hidden="true"/>{group==='open'?openGroupName(rows,t):t.stateName[group]} <b>{n}</b></span><ChevronDown className="report-count-chevron" size={14} aria-hidden="true"/></button>)}</p>
          <div id={listId} className="report-check-list" role="group" aria-labelledby={shownGroup?countId(shownGroup):undefined} hidden={!shownGroup}>{shownGroup?<ol>{shownItems.map(({row,group,state,label,text})=><li key={row.clause.clauseId}>
            <button type="button" className={`report-check-item state-${group==='open'?'fit-open':state}`} aria-controls={row.detailId} onClick={()=>goToRow(row.clause.clauseId)}>
              <span className="report-check-number">{row.number}</span><span className="report-check-purpose">{row.purpose}</span>
              {text?<span className="report-check-text">{label?<span className="report-note-kind">{label}: </span>:null}{text}</span>:null}</button></li>)}</ol>:null}</div></>:null}</caption>
        <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">{t.purposeColumn}</th><th scope="col" role="columnheader">{t.changeColumn}</th><th scope="col" role="columnheader">{t.verdictColumn}</th></tr></thead>
        <tbody role="rowgroup">{rows.map(row=>{const c=row.clause,state=purposeVerdictState(c),cell=changeCell(c,saved.references),open=openRows.has(c.clauseId)||selectedClause===c.clauseId,[tone,label]=row.verdict,rowName=t.purposeRow.replace('{n}',String(row.number));return [
          <tr className={`report-purpose-row${open?' is-open':''}`} key={c.clauseId} data-purpose-clause={c.clauseId} role="row">
            <th scope="row" role="rowheader" data-label={t.purposeColumn}><span className="report-row-purpose"><span className="report-row-number" aria-hidden="true">{row.number}</span><span className="report-row-text">{pathBreaks(row.purpose)}</span></span>{open&&row.members>1?<span className="report-row-members">{t.combinedPurposes.replace('{n}',String(row.members))}</span>:null}</th>
            <td className={`report-row-change${cell?' has-change-label':''}`} role="cell" data-label={t.changeColumn}>{cell?<ChangeCellView cell={cell} clauseId={c.clauseId} open={open} more={1+(c.readerRow?.notes.length??0)} saved={saved} t={t} readCode={readCode} isOrigin={isOrigin}/>:<p className="report-row-text">{pathBreaks(row.change)}{!open&&row.more?<> <span className="report-row-more" aria-label={t.moreInRowLabel.replace('{n}',String(row.more))} title={t.moreInRowLabel.replace('{n}',String(row.more))}>{t.moreInRow.replace('{n}',String(row.more))}</span></>:null}</p>}</td>
            <td className="report-row-verdict" role="cell" data-label={t.verdictColumn}>
              <button type="button" className={`report-row-toggle tone-${tone} state-${state}`} title={label} aria-expanded={open} aria-controls={row.detailId} aria-label={`${open?t.rowHide:t.rowShow}: ${rowName} · ${label}`} onClick={()=>toggleRow(c.clauseId)}><StatusIcon state={state}/>{openChip(tone,label)?<><span className="report-status-text">{t.fit.supports}</span><span className="report-open-chip"><CircleDashed size={13} strokeWidth={2} aria-hidden="true"/>{openChip(tone,label)}</span></>:<span className="report-status-text">{label}</span>}<ChevronDown className="report-row-chevron" size={14} aria-hidden="true"/></button></td>
          </tr>,
          row.verdictNotes.length&&!(open&&row.verdictNotes[0].kind==='condition')?<tr className={`report-purpose-row-context note-${row.verdictNotes[0].kind} state-${state}${open?' is-open':''}`} key={c.clauseId+'-context'} id={'purpose-context-'+c.clauseId} role="row"><td role="cell" colSpan={3} aria-label={rowName}><div className="report-row-context-notes"><section className="report-primary-changes">{row.verdictNotes.map(note=><div className="report-claim" id={`purpose-context-${c.clauseId}-${note.kind}-${note.index}`} key={note.kind+note.index}><p className="report-row-text"><span className="report-note-kind">{rowNoteLabel(note,state,t)}: </span>{pathBreaks(note.text)}</p></div>)}</section></div></td></tr>:null,
          <tr className="report-purpose-row-detail" key={c.clauseId+'-detail'} id={row.detailId} hidden={!open} role="row"><td role="cell" colSpan={3} aria-label={rowName}>{rowBody(row)}</td></tr>];})}</tbody>
      </table>
      {saved.unreadChanges?.length?<details className="report-row-disclosure report-unread-changes" aria-label={t.unreadChanges}>
        <summary>{t.unreadFiles.replace('{n}',String(saved.unreadChanges.length))}</summary><p>{t.unreadChangesNote}</p>
        <ul>{saved.unreadChanges.slice(0,5).map(change=><li key={change.path}><code translate="no">{change.path}</code></li>)}</ul>
        {saved.unreadChanges.length>5?<p>{t.unreadMore.replace('{n}',String(saved.unreadChanges.length-5))}</p>:null}
      </details>:null}
      {actions??null}
      {/* Report-level summary blocks have no owning clause; their refs may span several purposes. */}
      {saved.readerSummary?<PointNotes id="report-reader-summary" keepOpen={readCode?.selected?.origin?.kind==='reader_summary'} label={t.reportSummary}><section className="report-primary-changes report-reader-summary">{saved.readerSummary.blocks.map((b,i)=>{const origin:CodeOrigin={clauseId:'',kind:'reader_summary',index:i};return <div className={`report-claim${isOrigin(origin)?' is-code-origin':''}`} data-claim="reader_summary" key={i}><p>{b.text}</p>{refs(b.evidenceRefs,origin)}</div>;})}</section></PointNotes>:null}
      <details className="report-execution-records"><summary><span>{t.executionRecords}</span>{recorded.length?<span className="report-execution-compact">{recorded.map(([name,state])=><span key={name} className={`dashboard-status tone-${state==='passed'?'ok':state==='failed'?'fail':'wait'}`}><i aria-hidden="true"/>{name} {t.checkState[state as 'passed'|'failed'|'pending']}</span>)}</span>:null}</summary>
        {saved.readerWriting?<p className="report-section-label">{t.writingTime.replace('{writer}',(saved.readerWriting.wallMs/1000).toFixed(1)).replace('{total}',(saved.readerWriting.totalMs/1000).toFixed(1))}</p>:null}
        {!recorded.length?<p>{t.noChecks}</p>:null}
        {executionItems.length?<ul>{executionItems.map(e=><li key={e.id}>{e.label}: {e.status} — {e.displaySummary}</li>)}</ul>:null}
      </details>
      {/* Said once, after everything else; a host that has more below the summary says it at its own end instead. */}
      {omitVerdictNotice?null:<p className="report-purpose-verdict-notice">{t.verdictEvidenceNotice}</p>}
    </div>
  </section>;
}

function LegacySummary({report,review}: {report:DashboardReportDetail['report'];review?:PrEvidenceReview}) {
  const t=reportCopy(report?.purposeReview?.locale);
  const checks = [["CI", report?.testing?.ciStatus], ["Lint", report?.testing?.lintStatus], ["Typecheck", report?.testing?.typecheckStatus]];
  const recorded = checks.filter(([, state]) => state === "passed" || state === "failed" || state === "pending");
  const failed = checks.find(([, state]) => state === "failed");
  const pending = checks.find(([, state]) => state === "pending");
  const tone = (state?: string) => state === "passed" ? "ok" : state === "failed" ? "fail" : state === "pending" ? "wait" : "none";
  const checkChips = recorded.length
    ? <ul className="report-check-chips">{recorded.map(([name, state]) => <li key={name} className={`dashboard-status tone-${tone(state)}`}><i aria-hidden="true" />{`${name} ${t.checkState[state as "passed" | "failed" | "pending"]}`}</li>)}{recorded.length < checks.length ? <li className="dashboard-status tone-none"><i aria-hidden="true" />{t.otherChecks}</li> : null}</ul>
    : <span className="dashboard-status tone-none"><i aria-hidden="true" />{t.noChecks}</span>;
  const gap = report?.requirements?.find(item => item.gaps.length > 0);
  const first = review?.objectives.flatMap(objective => [objective.firstInspection, ...objective.code, ...objective.tests]).find(Boolean);
  const path = first?.label;
  const contractInvalid = report?.verificationContract?.state === "invalid";
  const blocked = report?.generalPrAssessmentSummary?.overallConclusion === "collection_blocked";
  const next = failed ? `Review the failing ${failed[0]} check.`
    : blocked ? (path ? `Inspect ${path}${first?.line ? ` at line ${first.line}` : ""}; resolve unverified requirements.` : "Inspect the linked source and code for unresolved requirements.")
    : contractInvalid ? "Review the invalid verification contract."
    : pending ? `Wait for ${pending[0]}, then refresh.`
    : gap ? gap.gaps[0]
    : !recorded.length ? "Collect execution results for this commit."
    : path ? `Inspect ${path}${first?.line ? ` at line ${first.line}` : ""}.`
    : "Review the referenced evidence.";
  const presentedNext = presentEvidenceLimitation(next);
  const briefNext = presentedNext.length > 130 ? `${presentedNext.slice(0, 127).trimEnd()}…` : presentedNext;
  const nextTone = failed || blocked || contractInvalid ? "fail" : pending ? "wait" : "focus";
  return <section className="report-top-summary" aria-label={t.summary}><dl><div><dt>Inspect first</dt><dd className={`report-next tone-${nextTone}`}>{briefNext}</dd></div><div><dt>{t.checks}</dt><dd>{checkChips}</dd></div></dl></section>;
}
