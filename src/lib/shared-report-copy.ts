import type { PurposeReview } from './purpose-contract';
import { sourceFitImplementation, unconfirmedAncillaryRequests, type SourceRequirement } from './purpose-source-assessment';
import { reportCopy } from '@/components/report-copy';
import { isPurposeReview, purposeClauseHasInterpretation, purposeClauseReferences, purposeVisibleClauses } from './purpose-summary';

/** Preserve each original qualifier's owner; legacy flat fields remain unchanged. */
export function purposeIntentDetails(clause: PurposeReview['clauses'][number]) {
  return clause.intentMembers ?? [{purpose:'', conditions:clause.conditions??[], exceptions:clause.exceptions??[]}];
}
/** Display grouping only (storage unchanged): one note object, or byte-identical notes in the same clause with the same kind, text and ref set, shows once under its first point; other points link to it. */
export function purposeNoteGroups(clause: PurposeReview['clauses'][number]) {
  if (!clause.changeDescriptions.length) return [];
  const groups: {key: string; note: NonNullable<PurposeReview['clauses'][number]['evidenceNotes']>[number]; noteIndexes: number[]; points: number[]}[] = [];
  (clause.evidenceNotes ?? []).forEach((note, noteIndex) => {
    const key = JSON.stringify([note.kind, note.text, [...note.evidenceRefs].sort()]);
    let group = groups.find(g => g.key === key);
    if (!group) groups.push(group = {key, note, noteIndexes: [], points: []});
    group.noteIndexes.push(noteIndex);
    for (const point of note.explainsPointIndexes) if (!group.points.includes(point)) group.points.push(point);
  });
  return groups.map(({key: _key, ...g}) => ({...g, points: [...g.points].sort((a, b) => a - b), anchor: Math.min(...g.points), noteIndex: g.noteIndexes[0]}));
}
/** Shared display contract. Missing legacy fields stay missing; titles never synthesize claims. */
export function purposeClauseDisplay(clause: PurposeReview['clauses'][number]) {
  const primaryDescriptions=clause.changeDescriptions.length?clause.changeDescriptions:clause.testDescriptions;
  const primaryTests=clause.changeDescriptions.length&&(clause.implementation==='contradicts'||clause.counterEvidenceRefs?.length)?clause.testDescriptions:[];
  const cited=new Set([...primaryDescriptions.flatMap(d=>d.evidenceRefs),...primaryTests.flatMap(d=>d.evidenceRefs),...(clause.counterEvidenceRefs??[])]);
  const conflicting=purposeConflictingRequests(clause);
  return {intentDetails:purposeIntentDetails(clause), hasReferences:purposeClauseReferences(clause).length>0, readerRow:clause.readerRow, readerPresentation:clause.readerPresentation, title: clause.readerRow?.change.text ?? clause.readerPresentation?.title?.text ?? clause.changeSummary?.text ?? clause.purpose, changeSummary: clause.changeSummary,
    primaryDescriptions, primaryTests, primaryKind:clause.changeDescriptions.length?'change' as const:'test' as const,
    summaryRefs:(clause.changeSummary?.evidenceRefs??[]).filter(id=>!cited.has(id)),
    detailTests:clause.changeDescriptions.length&&!primaryTests.length?clause.testDescriptions:[],
    scopeNotes: clause.scopeNotes ?? [], changeDescriptions: clause.changeDescriptions,
    /** Main body, after the points: what the selected evidence could not establish (stored only by single-final reports). */
    unconfirmed: [...(clause.unconfirmed??[]),...(clause.sourceAssessment?.additionalRequirements??[]).filter(r=>r.implementation!=='supports'&&!conflicting.includes(r)&&!(clause.unconfirmed??[]).some(n=>n.text===r.text)).map(r=>({text:r.text,evidenceRefs:r.evidenceRefs}))],
    /** E88: explicit author requests of the row the analysis judged as contradicted, when they decide the row's conflict display. */
    conflictingRequests: conflicting,
    testDescriptions: clause.testDescriptions, hasInterpretation: purposeClauseHasInterpretation(clause),
    /** Notes for a main-body change point, by its index in changeDescriptions; legacy reports have none. */
    pointNotes:(index:number)=>purposeNoteGroups(clause).filter(g=>g.anchor===index),
    /** Notes shown under an earlier point that this point also relies on. */
    pointNoteLinks:(index:number)=>purposeNoteGroups(clause).filter(g=>g.anchor!==index&&g.points.includes(index))};
}

/** All selected purposes stay visible in supplied order; only background and auxiliary tests fold away.
 * With a report-level reader summary, the summary is the overview and every purpose's original analysis and verdict move to details. */
export function purposeReviewSections(review:PurposeReview) {
  const visible=purposeVisibleClauses(review);
  if(review.readerSummary)return {primary:[] as typeof visible,details:visible};
  const primary=visible;
  const details=visible.filter(c=>c.readerRow||c.readerPresentation||c.intentMembers?.length||c.scopeNotes?.length||c.conditions?.length||c.exceptions?.length||purposeClauseDisplay(c).detailTests.length);
  return {primary,details};
}

export type PurposeVerdictState='fit'|'core'|'conflict'|'check';
export type CorePromotionBlocker='sample_conflict'|'additional_requirement_contradicts'|'counter_evidence'|'author_source_conflict'|'source_note';
/** E88: the explicit author requests of a row that the stored analysis judged as contradicted by the code
 * (`sourceAssessment.additionalRequirements[*].implementation === 'contradicts'`), when they decide the row's display: not for a row whose
 * stored verdict is already contradicts (a plain conflict) or whose PR body and linked issue conflict (no settled request). Stored order. */
export function purposeConflictingRequests(clause:PurposeReview['clauses'][number]):SourceRequirement[] {
  if(clause.implementation==='contradicts'||clause.sourceConflicts?.length)return [];
  return (clause.sourceAssessment?.additionalRequirements??[]).filter(r=>r.implementation==='contradicts');
}
/** Display options for analysis-side callers only. `beforeRequestConflict` gives the display as it was before E88, for the E87
 * description check's row selection and the feedback value, so model input and stored feedback semantics stay unchanged. */
export type PurposeDisplayOptions={beforeRequestConflict?:boolean};
/** The one place that decides how a stored row's verdict is displayed (screen, counts, exports, feedback). Stored values are never changed.
 * A row whose core change both judgments confirmed (implementation unknown + claimFit core_supported) is shown as fit with its open
 * condition count, unless a contrary signal is present: then it keeps the weaker core display and `blockers` names why.
 * E87: a row whose description check found that it differs from the author's text is shown as needs confirmation, whatever its stored
 * verdict; `descriptionCheck` is then set. Rows without that stored field display exactly as before.
 * E88: a row with an explicit author request the analysis judged as contradicted (purposeConflictingRequests) is shown as a conflict
 * that names the request; this wins over the E86 promotion, the core display, needs confirmation and the E87 description check (whose
 * reason stays visible as a second row note). A stored contradicts row stays a plain conflict. Rows without such a request are unchanged. */
export function purposeDisplayedFit(clause:PurposeReview['clauses'][number],options:PurposeDisplayOptions={}):{state:PurposeVerdictState;promoted:boolean;openConditions:number;blockers:CorePromotionBlocker[];descriptionCheck?:true;conflictingRequests?:SourceRequirement[]} {
  const none={promoted:false,openConditions:0,blockers:[] as CorePromotionBlocker[]};
  if(!purposeClauseHasInterpretation(clause))return {state:'check',...none};
  const requests=options.beforeRequestConflict?[]:purposeConflictingRequests(clause);
  if(requests.length)return {state:'conflict',...none,conflictingRequests:requests};
  if(clause.descriptionCheck?.status==='differs')return {state:'check',...none,descriptionCheck:true};
  const implementation=sourceFitImplementation(clause);
  if(implementation==='contradicts'&&!clause.sourceConflicts?.length)return {state:'conflict',...none};
  const candidate=clause.implementation==='unknown'&&clause.claimFit?.status==='core_supported';
  const blockers:CorePromotionBlocker[]=[];
  if(candidate){
    if(clause.sampleConflict)blockers.push('sample_conflict');
    if(clause.sourceAssessment?.additionalRequirements.some(r=>r.implementation==='contradicts'))blockers.push('additional_requirement_contradicts');
    if(clause.counterEvidenceRefs?.length)blockers.push('counter_evidence');
    if(clause.sourceConflicts?.length)blockers.push('author_source_conflict');
    if(clause.sourceNotes?.length)blockers.push('source_note');
  }
  if(clause.sourceConflicts?.length)return {state:'check',promoted:false,openConditions:0,blockers};
  if(implementation==='supports')return {state:'fit',...none};
  if(!clause.claimFit)return {state:'check',...none};
  const promoted=candidate&&!blockers.length;
  return {state:promoted?'fit':'core',promoted,openConditions:purposeOpenConditions(clause).length,blockers};
}
/** Original condition sentences not confirmed in both samples; empty unless the core itself was. */
export function purposeOpenConditions(clause:PurposeReview['clauses'][number]) {return (clause.claimFit?.conditions??[]).filter(c=>c.state==='open');}
/** Open claim entries split by what they are: stated conditions/exceptions, and explicit extra requests of the PR description (E86 additional_request). */
export function purposeOpenSplit(clause:PurposeReview['clauses'][number]) {
  const open=purposeOpenConditions(clause);
  const requests=open.filter(c=>c.kind==='additional_request');
  return {conditions:open.length-requests.length,requests:requests.length};
}
/** Promoted-row label: today's condition wording unless open additional requests are involved. */
function promotedLabel(clause:PurposeReview['clauses'][number],t:ReturnType<typeof reportCopy>,n:number):string {
  const {conditions,requests}=purposeOpenSplit(clause);
  if(!requests)return (n===1?t.fitOneConditionOpen:t.fitConditionsOpen).replace('{n}',String(n));
  if(!conditions)return (requests===1?t.fitOneRequestOpen:t.fitRequestsOpen).replace('{n}',String(requests));
  return t.fitMixedOpen.replace('{n}',String(n));
}
/** The verdict of one assessed purpose as displayed; no overall fit is derived. A promoted core row is fit with its open-condition count. */
export function purposeVerdict(clause:PurposeReview['clauses'][number],t:ReturnType<typeof reportCopy>,options:PurposeDisplayOptions={}):['fit'|'partial'|'conflict'|'none',string] {
  if(clause.sourceConflicts?.length)return ['partial',t.intentConflict];
  if(!purposeClauseHasInterpretation(clause))return ['partial',t.fit.unknown];
  const shown=purposeDisplayedFit(clause,options);
  if(shown.conflictingRequests)return ['conflict',t.requestConflictVerdict];
  if(shown.descriptionCheck)return ['partial',t.descriptionDiffers];
  if(shown.promoted)return ['fit',shown.openConditions?promotedLabel(clause,t,shown.openConditions):t.fit.supports];
  if(shown.state==='core')return ['partial',t.coreSupported.replace('{n}',String(shown.openConditions))];
  return shown.state==='fit'?['fit',t.fit.supports]:shown.state==='conflict'?['conflict',t.fit.contradicts]:['partial',t.fit.unknown];
}
/** Screen-only state of a verdict (icon and colour), from the same displayed fit as the label, counts and exports. Conflicting purposes are never a core match. */
export function purposeVerdictState(clause:PurposeReview['clauses'][number]):PurposeVerdictState {return purposeDisplayedFit(clause).state;}
/** Splits stored text at its first sentence end, unchanged. Anything ambiguous (code, quotes, abbreviations, a lowercase continuation) stays in the lead. */
export function purposeChangeParts(text:string):{lead:string;rest:string} {
  let code=false,quote=false;
  for(let i=0;i<text.length-1;i++){
    const ch=text[i];
    if(ch==='`')code=!code;else if(ch==='"')quote=!quote;
    if(code||quote||!/[.!?]/.test(ch)||!/\s/.test(text[i+1]))continue;
    if(/(?:^|[\s(.])(?:[A-Za-z]|e\.g|i\.e|etc|vs|cf|approx|no)$/i.test(text.slice(0,i)))continue;
    const rest=text.slice(i+1).trimStart();
    if(/^[\p{Lu}\p{Script=Hangul}`"'(\d]/u.test(rest))return {lead:text.slice(0,i+1),rest};
  }
  return {lead:text,rest:''};
}
/** A refused writer leaves a cited observation in place of the title. Keep its full text in details. */
function observationPreview(text: string | undefined, originalTitle: string | undefined) {
  if (!text || !originalTitle) return text;
  const characters = Array.from(text);
  const limit = Array.from(originalTitle).length;
  if (characters.length <= limit) return text;
  const prefix = characters.slice(0, limit - 1).join('');
  const boundary = /\s/.test(characters[limit - 1]) ? prefix : prefix.replace(/\s+\S*$/u, '');
  return boundary.trimEnd().replace(/[,，、]$/u, '') + '…';
}

/** One row per stored assessed unit, in stored order: its purpose, its exact reader change (legacy title fallback), and its own verdict. */
export function purposeTableRows(review:PurposeReview) {
  const t=reportCopy(review.locale);
  const writerLackedDescription = review.completionFallbacks?.some(
    fallback => fallback.origin === 'writer_cannot_write' && fallback.reason === 'insufficient_description'
  );
  return purposeVisibleClauses(review).map((clause,i)=>{const d=purposeClauseDisplay(clause);
    const parts=clause.readerRow?purposeChangeParts(clause.readerRow.change.text):null;
    const descriptions = [...clause.changeDescriptions, ...clause.testDescriptions];
    const detailsLabel = descriptions.length
      ? t.changesInDetails.replace('{n}', String(descriptions.length))
      : t.noInterpretedChange;
    // A refused writer can leave a request-like assessment title in the change column.
    const originalTitle = clause.changeSummary?.text ?? clause.readerPresentation?.title?.text;
    const fallbackChange = writerLackedDescription
      ? observationPreview(descriptions.find(point => point.evidenceRefs.length > 0)?.text, originalTitle)
      : originalTitle;
    const change = parts?.lead ?? fallbackChange ?? detailsLabel;
    const verdict=purposeVerdict(clause,t);
    // Surface stored context for a non-aligned verdict; never infer a reason from prose or references.
    // Author/code provenance remains in details, linked to the visible note.
    const verdictNotes=purposeRowNotes(clause,verdict[0],t);
    return {clause,number:i+1,purpose:clause.purpose,members:clause.intentMembers?.length??0,change,changeRest:parts?.rest??'',more:(parts?.rest?1:0)+(clause.readerRow?.notes.length??0),verdict,verdictNotes,detailId:'purpose-row-'+clause.clauseId};});
}

export type PurposeRowNote={kind:'request_conflict'|'description'|'sample_conflict'|'condition'|'focus'|'source'|'unconfirmed'|'ancillary';index:number;label:string;text:string;complete:boolean};
/** One sample's conflict finding as the reader sees it: its stored sentence, or the fixed line when none could be stored. */
export function purposeSampleConflictText(clause:PurposeReview['clauses'][number],t:ReturnType<typeof reportCopy>) {return clause.sampleConflict?clause.sampleConflict.text??t.sampleConflictDefault:null;}
/** At most one short line under a row: what is left to check. Priority for an unconfirmed row: the stored open
 * condition/exception, the first unconfirmed point, the first source note, then a fixed line. A supported row
 * only counts its unconfirmed ancillary requests. Never describes how the verdict was produced. */
export function purposeRowNote(clause:PurposeReview['clauses'][number],verdict:'fit'|'partial'|'conflict'|'none',t:ReturnType<typeof reportCopy>):PurposeRowNote|null {
  // A conflict keeps its whole stored reason; an unconfirmed row shows the first sentence and the details keep the rest.
  const short=(kind:PurposeRowNote['kind'],label:string,text:string,index=0):PurposeRowNote=>{const lead=verdict==='conflict'?text:purposeChangeParts(text).lead;return {kind,index,label,text:lead,complete:lead===text};};
  // A core row shown as fit keeps its stored open-condition line under the label, like the core display did.
  const promoted=verdict==='fit'&&purposeDisplayedFit(clause).promoted;
  // E88: the contradicted author request comes first and in full (two at most, then a count; the details list every one).
  const requests=purposeDisplayedFit(clause).conflictingRequests;
  if(requests){const more=requests.length-2;return {kind:'request_conflict',index:0,label:t.requestConflict,text:requests.slice(0,2).map(r=>r.text).join(' / ')+(more>0?' '+t.moreConditions.replace('{n}',String(more)):''),complete:requests.length===1};}
  // E87: the difference from the author's text comes first and in full on a row it lowered.
  if(clause.descriptionCheck&&purposeDisplayedFit(clause).descriptionCheck)return {kind:'description',index:0,label:t.descriptionCheck,text:clause.descriptionCheck.text,complete:true};
  if(verdict==='fit'&&!promoted){const n=unconfirmedAncillaryRequests(clause).length;return n?{kind:'ancillary',index:0,label:t.ancillaryRequests,text:t.ancillaryUnconfirmed.replace('{n}',String(n)),complete:false}:null;}
  // A conflict one of the two samples found comes first and in full; the row's verdict stays as merged.
  const conflict=verdict!=='conflict'?purposeSampleConflictText(clause,t):null;
  if(conflict)return {kind:'sample_conflict',index:0,label:t.sampleConflict,text:conflict,complete:true};
  const open=(verdict==='partial'||promoted)&&!clause.sourceConflicts?.length?purposeOpenConditions(clause):[];
  if(open.length){const more=open.length-2;return {kind:'condition',index:0,label:t.openConditions,text:open.slice(0,2).map(c=>c.text).join(' / ')+(more>0?' '+t.moreConditions.replace('{n}',String(more)):''),complete:false};}
  const d=purposeClauseDisplay(clause);
  if(verdict!=='conflict'&&clause.checkFocus)return short('focus',t.checkFocus,clause.checkFocus.text);
  if(d.unconfirmed.length)return short('unconfirmed',t.unconfirmed,d.unconfirmed[0].text);
  if(clause.sourceNotes?.length)return short('source',t.sourceNotes,clause.sourceNotes[0].text);
  // Nothing stored says what to check: a purpose whose PR body and linked issue disagree points to that stored pair; any other row says plainly that no part was named.
  return verdict==='conflict'?null:{kind:'focus',index:0,label:t.checkFocus,text:clause.sourceConflicts?.length?t.intentConflictFocus:t.checkFocusDefault,complete:false};
}
/** Every note under a row: the one row note, and on a row shown as a conflict for a contradicted request that the description check
 * also found differing, that difference as a second note (E88), so neither hides the other. Other rows have at most the one note. */
export function purposeRowNotes(clause:PurposeReview['clauses'][number],verdict:'fit'|'partial'|'conflict'|'none',t:ReturnType<typeof reportCopy>):PurposeRowNote[] {
  const note=purposeRowNote(clause,verdict,t);
  if(!note)return [];
  if(note.kind==='request_conflict'&&clause.descriptionCheck?.status==='differs')return [note,{kind:'description',index:0,label:t.descriptionCheck,text:clause.descriptionCheck.text,complete:true}];
  return [note];
}
/** Whether the details may point to the row note instead of repeating it: only the one complete note shown there. */
export function purposeNoteShownInRow(clause:PurposeReview['clauses'][number],t:ReturnType<typeof reportCopy>,kind:'source'|'unconfirmed'|'request_conflict',index:number):boolean {
  const note=purposeRowNote(clause,purposeVerdict(clause,t)[0],t);
  return Boolean(note&&note.complete&&note.kind===kind&&note.index===index);
}

/** Compact display label only; full path, side, revision and ID still own the source link. */
export function purposeReferenceLabel(reference: PurposeReview['references'][number], all: PurposeReview['references']) {
  const parts = reference.path.split('/'); let count = 1;
  while (count < parts.length && all.some(other => other.path !== reference.path && other.path.split('/').slice(-count).join('/') === parts.slice(-count).join('/'))) count++;
  return parts.slice(-count).join('/') + ':' + reference.startLine + '-' + reference.endLine;
}

export function purposeUnboundReferences(clause: PurposeReview['clauses'][number]) {
  const bound = new Set([...(clause.readerRow?[clause.readerRow.change,...clause.readerRow.notes].flatMap(d=>d.evidenceRefs):[]), ...(clause.changeSummary?.evidenceRefs ?? []), ...(clause.scopeNotes ?? []).flatMap(d => d.evidenceRefs),
    ...[...clause.changeDescriptions, ...clause.testDescriptions, ...(clause.evidenceNotes ?? []), ...(clause.unconfirmed ?? []), ...(clause.sourceNotes??[])].flatMap(d => d.evidenceRefs), ...(clause.counterEvidenceRefs ?? []), ...(clause.sampleConflict?.evidenceRefs ?? [])]);
  return purposeClauseReferences(clause).filter(id => !bound.has(id));
}

/** Tenant-authorized reviewer prose only. Never call this on a portable/public summary. */
export function formatPurposeReview(review: PurposeReview, options: {
  format?: 'text' | 'markdown';
  part?: 'main' | 'details';
  limitations?: readonly string[];
  referenceUrl?: (reference: PurposeReview['references'][number]) => string | undefined;
} = {}): string {
  if (!isPurposeReview(review)) return '';
  const markdown = options.format === 'markdown', t = reportCopy(review.locale);
  const escape = (text: string) => markdown ? text.replace(/[\\`*_{}[\]<>#!|]/g, '\\$&') : text;
  const heading = (text: string, level = 3) => markdown ? '#'.repeat(level) + ' ' + escape(text) : text;
  const lines:string[] = [];
  const rows=purposeTableRows(review);
  const cite = (ids: string[]) => ids.flatMap(id => {
    const ref = review.references.find(r => r.id === id)!;
    const url = options.referenceUrl?.(ref);
    const sameRangeAtOtherRevision = review.references.some(other => other.id !== ref.id && other.path === ref.path && other.side === ref.side && other.startLine === ref.startLine && other.endLine === ref.endLine && other.revision !== ref.revision);
    const marker = [ref.side === 'base' ? t.beforeChange : '', sameRangeAtOtherRevision ? ref.revision.slice(0, 7) : ''].filter(Boolean).join(' · ');
    const label = (url ? purposeReferenceLabel(ref, review.references) : `${ref.path}:${ref.startLine}-${ref.endLine}`) + (marker ? ` (${marker})` : '');
    return markdown ? [`  - ${url ? `[${escape(label)}](${url.replace(/[()]/g, c => c === '(' ? '%28' : '%29')})` : escape(label)}`]
      : [label, ...(url ? [url] : [])];
  });
  const description = (d: {text: string; evidenceRefs: string[]}) => {
    lines.push((markdown ? '- ' : '') + escape(d.text), ...cite(d.evidenceRefs), '');
  };
  // Author span excerpts with their GitHub links, as the source notes list them.
  const authorExcerpts=(ids:string[])=>{for(const id of ids){const r=review.authorReferences!.find(r=>r.id===id)!;lines.push(escape(t.sourceKind[r.kind])+': '+escape(r.excerpt),...(r.url?[markdown?`[${escape(t.openOnGitHub)}](${r.url})`:r.url]:[]),'');}};
  // Row details: everything stored for one assessed purpose, in the same order as the expanded UI row.
  const rowBody=(clause:PurposeReview['clauses'][number])=>{
    const d=purposeClauseDisplay(clause);
    // Full exports already contain these notes in the main table; details-only exports remain self-contained.
    const contextInMain=options.part!=='details'&&purposeVerdict(clause,t)[0]!=='fit';
    if(!d.readerRow&&d.readerPresentation&&d.changeSummary){lines.push(heading(t.summaryEvidence,4),'',...cite(d.changeSummary.evidenceRefs),'');}
    if(d.readerRow){const rest=purposeChangeParts(d.readerRow.change.text).rest;if(rest)lines.push((markdown?'- ':'')+escape(rest),'');lines.push(heading(t.summaryEvidence,4),'',...cite(d.readerRow.change.evidenceRefs),'');if(d.readerRow.notes.length){lines.push(heading(t.rowNotes,4),'');d.readerRow.notes.forEach(description);}}
    else if(d.readerPresentation){const r=d.readerPresentation;if(r.title){if(d.changeSummary)description(r.title);else lines.push(...cite(r.title.evidenceRefs),'');}r.changes.forEach(description);r.essentials.forEach(description);}
    else if(d.primaryDescriptions.length){lines.push(heading(d.primaryKind==='change'?t.changes:t.relatedTests,4),'');d.primaryDescriptions.forEach((item,index)=>{description(item);
      const notes=d.primaryKind==='change'?d.pointNotes(index):[],links=d.primaryKind==='change'?d.pointNoteLinks(index):[];
      if(notes.length){lines.push((markdown?'  ':'')+escape(t.pointEvidence));for(const {note} of notes){lines.push((markdown?'  - ':'')+escape(t.noteKind[note.kind]+': '+note.text),...cite(note.evidenceRefs).map(line=>markdown?'  '+line:line));}lines.push('');}
      for(const anchor of [...new Set(links.map(g=>g.anchor))])lines.push((markdown?'  ':'')+escape(t.sameEvidenceAs.replace('{n}',String(anchor+1))),'');
    });}
    if(!d.readerRow&&!d.readerPresentation&&d.primaryTests.length){lines.push(heading(t.relatedTests,4),'');d.primaryTests.forEach(description);}
    if(clause.sourceConflicts?.length){
      lines.push(heading(t.intentConflict,4),'');
      for(const pair of clause.sourceConflicts){
        for(const [id,meaning] of [[pair.prBodySpanId,pair.prBodyMeaning],[pair.linkedIssueSpanId,pair.linkedIssueMeaning]]){
          const r=review.authorReferences!.find(r=>r.id===id)!;
          lines.push(heading(t.sourceKind[r.kind],5),escape(meaning),escape(r.excerpt),
            ...(r.url?[markdown?'['+escape(t.openOnGitHub)+']('+r.url+')':r.url]:[]),'');
        }
      }
    }
    if(clause.sourceNotes?.length){lines.push(heading(t.sourceNotes,4),'');for(const [index,note] of clause.sourceNotes.entries()){if(contextInMain&&purposeNoteShownInRow(clause,t,'source',index))lines.push(escape(t.sourceNotes+' '+(index+1)),...cite(note.evidenceRefs),'');else description(note);for(const id of note.sourceRefs){const r=review.authorReferences!.find(r=>r.id===id)!;lines.push(escape(t.sourceKind[r.kind])+': '+escape(r.excerpt),...(r.url?[markdown?`[${escape(t.openOnGitHub)}](${r.url})`:r.url]:[]),'');}}}
    if(d.conflictingRequests.length){lines.push(heading(t.requestConflict,4),'');d.conflictingRequests.forEach((item,index)=>{if(contextInMain&&purposeNoteShownInRow(clause,t,'request_conflict',index))lines.push(escape(t.requestConflict+' '+(index+1)),...cite(item.evidenceRefs),'');else description(item);});}
    if(d.unconfirmed.length){lines.push(heading(t.unconfirmed,4),'');d.unconfirmed.forEach((item,index)=>{if(contextInMain&&purposeNoteShownInRow(clause,t,'unconfirmed',index))lines.push(escape(t.unconfirmed+' '+(index+1)),...cite(item.evidenceRefs),'');else description(item);});}
    if(!d.readerRow&&!d.readerPresentation&&d.summaryRefs.length)lines.push(...cite(d.summaryRefs),'');
    const unbound=purposeUnboundReferences(clause);if(unbound.length)lines.push(heading(t.selectedLocations,4),'',...cite(unbound),'');
    if(clause.counterEvidenceRefs?.length)lines.push(heading(t.counterEvidence,4),'',...cite(clause.counterEvidenceRefs),'');
    if(clause.sampleConflict){const text=purposeSampleConflictText(clause,t)!;lines.push(heading(t.sampleConflict,4),'');if(contextInMain&&purposeRowNote(clause,purposeVerdict(clause,t)[0],t)?.kind==='sample_conflict')lines.push(...cite(clause.sampleConflict.evidenceRefs),'');else description({text,evidenceRefs:clause.sampleConflict.evidenceRefs});}
    if(clause.descriptionCheck){lines.push(heading(t.descriptionCheck,4),'');if(!(contextInMain&&purposeRowNotes(clause,purposeVerdict(clause,t)[0],t).some(n=>n.kind==='description')))lines.push((markdown?'- ':'')+escape(clause.descriptionCheck.text),'');authorExcerpts(clause.descriptionCheck.sourceRefs);}
    if(clause.sourceAssessment){
      if(clause.sourceAssessment.excludedClaims.length){lines.push(heading(t.outsideScope,4),'',...clause.sourceAssessment.excludedClaims.map(claim=>(markdown?'- ':'')+escape(claim.text)),'');}
    }
    lines.push(purposeVerdict(clause,t)[1],'');
    if(clause.claimFit){
      const entries=clause.claimFit.conditions,requests=entries.filter(c=>c.kind==='additional_request'),rest=requests.length?entries.filter(c=>c.kind!=='additional_request'):entries;
      if(!requests.length||rest.length)lines.push(heading(t.conditionStates,4),'',...rest.map(c=>(markdown?'- ':'')+t.conditionState[c.state]+': '+escape(c.text)),'');
      if(requests.length)lines.push(heading(t.openAdditionalRequests,4),'',...requests.map(c=>(markdown?'- ':'')+escape(c.text)),'');
    }
    if(clause.unmodifiedConditions)lines.push(heading(t.unmodifiedLines,4),'',...clause.unmodifiedConditions.map(c=>(markdown?'- ':'')+escape(c.text)),'');
    if(d.readerPresentation){lines.push(heading(t.analysisDetails,4),'');d.changeDescriptions.forEach(description);d.testDescriptions.forEach(description);for(const {note} of purposeNoteGroups(clause))description(note);}
    if(d.scopeNotes.length){lines.push(heading(t.scopeLabel,4),'');d.scopeNotes.forEach(description);}
    for(const member of d.intentDetails){
      if(member.purpose&&(!d.readerRow||member.purpose!==clause.purpose))lines.push(heading(member.purpose,4),'');
      for(const [label,values]of [[t.conditions,member.conditions],[t.exceptions,member.exceptions]] as const)if(values.length)lines.push(heading(label,member.purpose?5:4),'',...values.map(v=>(markdown?'- ':'')+escape(v)),'');
    }
    if(!d.readerRow&&!d.readerPresentation&&d.detailTests.length){lines.push(heading(t.relatedTests,4),'');d.detailTests.forEach(description);}
  };
  const cell=(text:string)=>escape(text.replace(/\s*\n\s*/g,' '));
  const purposeCell=(row:typeof rows[number])=>row.purpose+(row.members>1?' ('+t.combinedPurposes.replace('{n}',String(row.members))+')':'');
  if(options.part!=='details'){
    // Table first: every assessed purpose with its own change title and verdict.
    lines.push(heading(t.changeSummary+' · '+t.fitLabel,2),'',t.sourceScope,'');
    if(options.limitations?.includes('localization_no_source_seeded'))lines.push(heading(t.localizationNoSourceSeeded,3),'',t.localizationNoSourceSeededNote,'');
    if(options.limitations?.includes('localization_invalid'))lines.push(heading(t.localizationInvalid,3),'',t.localizationInvalidNote,'');
    if(review.completionFallbacks?.some(f=>f.origin==='writer_cannot_write'))lines.push(heading(t.writerLimited,3),'',review.completionFallbacks.some(f=>f.origin==='writer_cannot_write'&&f.reason==='provider_refusal')?t.writerRefusedNote:t.writerLimitedNote,'');
    lines.push(t.verdictEvidenceNotice,'');
    if(markdown){
      lines.push('| # | '+[t.purposeColumn,t.changeColumn,t.verdictColumn].map(cell).join(' | ')+' |','|---|---|---|---|',...rows.map(r=>{
        const change=[cell(r.change),...r.verdictNotes.map(n=>cell(n.label+': '+n.text))].join(' · ');
        return '| '+r.number+' | '+cell(purposeCell(r))+' | '+change+' | '+cell(r.verdict[1])+' |';
      }));
    }else{
      lines.push([t.purposeColumn,t.changeColumn,t.verdictColumn].join(' | '));
      for(const r of rows){lines.push(r.number+'. '+[purposeCell(r),r.change,r.verdict[1]].join(' | '));for(const n of r.verdictNotes)lines.push('  '+n.label+': '+n.text);}
    }
    lines.push('');
    if(review.unreadChanges?.length){
      lines.push(heading(t.unreadChanges,3),'',t.unreadChangesNote,'');
      for(const change of review.unreadChanges){
        lines.push((markdown?'- ':'')+escape(change.path));
        if(!change.hunks.length)lines.push('  '+t.unreadRangesUnavailable);
        for(const h of change.hunks)lines.push('  '+escape([h.before?`${t.beforeChange}: ${h.before.startLine}-${h.before.endLine}`:'',h.after?`${t.afterChange}: ${h.after.startLine}-${h.after.endLine}`:'',h.context??''].filter(Boolean).join(' · ')));
      }
      lines.push('');
    }
    // Report-level supporting summary: may span several purposes, so it is never assigned to one row.
    if(review.readerSummary){lines.push(heading(t.reportSummary,3),'');review.readerSummary.blocks.forEach(description);}
    if(review.readerWriting)lines.push(t.writingTime.replace('{writer}',(review.readerWriting.wallMs/1000).toFixed(1)).replace('{total}',(review.readerWriting.totalMs/1000).toFixed(1)),'');
  }
  if(options.part!=='main'&&rows.length){
    lines.push(heading(t.details,2),'');
    for(const row of rows){lines.push(heading(row.clause.readerRow?t.purposeRow.replace('{n}',String(row.number)):row.number+'. '+purposeCell(row),3),'');rowBody(row.clause);}
  }
  return lines.join('\n').trimEnd();
}
