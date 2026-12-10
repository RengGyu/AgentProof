/**
 * Two independent assessments of the same purpose members, over the same evidence.
 * A row keeps a definite verdict only when every member it covers received the same
 * displayed verdict in both samples. Pure and deterministic; no model call.
 */
export type ConsensusFit = 'supports' | 'contradicts' | 'unknown';
export interface ConsensusRow { members: readonly string[]; fit: ConsensusFit }
export type RowAgreement = 'agreed' | 'unknown_in_a' | 'b_unknown' | 'opposite' | 'b_missing';

/** Member verdict = displayed verdict of the row that covers it. Rows never share members. */
export function memberFits(rows: readonly ConsensusRow[]): Map<string, ConsensusFit> {
  const fits = new Map<string, ConsensusFit>();
  for (const row of rows) for (const member of row.members) fits.set(member, row.fit);
  return fits;
}

/** Agreement of one sample-A row against sample B. Only 'agreed' keeps a definite verdict. */
export function rowAgreement(row: ConsensusRow, fitsB: ReadonlyMap<string, ConsensusFit>): RowAgreement {
  if (row.fit === 'unknown') return 'unknown_in_a';
  let unknown = false;
  for (const member of row.members) {
    const other = fitsB.get(member);
    if (other === undefined) return 'b_missing';
    if (other === 'unknown') unknown = true;
    else if (other !== row.fit) return 'opposite';
  }
  return unknown ? 'b_unknown' : 'agreed';
}

export function consensusFit(row: ConsensusRow, fitsB: ReadonlyMap<string, ConsensusFit>): ConsensusFit {
  return rowAgreement(row, fitsB) === 'agreed' ? row.fit : 'unknown';
}

import {sourceFitImplementation} from './purpose-source-assessment';
import {type PurposeClause,type PurposeSampleConflict,purposeMemberQualifiers,purposeUnitPassedQualifiers,purposeUnitUnmodifiedQualifiers,purposeUnitUnresolvedQualifiers,type PurposeClaimFit,withholdPurposeUnitComparison,type PurposeCheckFocus,type PurposeEvidence,type PurposeSpec,type PurposeUnitProposal} from './purpose-contract';
type Unit = PurposeUnitProposal['units'][number];

/** The verdict a unit would show after projection: no interpretation or refs, or an author conflict, shows as unknown. */
export function unitDisplayedFit(unit: Unit): ConsensusFit {
  const observations = [...unit.changeObservations, ...unit.testObservations];
  if (!observations.some(o => o.basis === 'model_interpretation')) return 'unknown';
  const refs = unit.evidenceRefs.length + unit.counterEvidenceRefs.length + observations.reduce((n, o) => n + o.evidenceRefs.length, 0);
  if (!refs) return 'unknown';
  if (unit.intentRelations?.some(r => r.relation === 'conflicting')) return 'unknown';
  return sourceFitImplementation(unit);
}
const rowOf = (unit: Unit): ConsensusRow => ({members: unit.candidateClauseIds, fit: unitDisplayedFit(unit)});

/** Keep only the change title: no verdict prose, notes or ancillary claims from a sample that was not confirmed. */
function titleOnly(unit: Unit): void {
  unit.implementation = 'unknown';
  unit.changeObservations = []; unit.testObservations = []; unit.remainingQuestions = []; unit.counterEvidenceRefs = [];
  for (const key of ['scopeNotes', 'evidenceNotes', 'sourceNotes', 'sourceAssessment', 'unconfirmed', 'readerPointMemberRefs'] as const) delete unit[key];
}
const capRefs = (ids: string[]) => [...new Set(ids)].slice(0, 16);
/** A projected row cites its refs plus its observations' refs, at most 16 in total; A's own refs stay first. */
function withinRowRefs(unit: Unit, own: string[], extra: string[]): string[] {
  const cited = new Set([...own, ...[...unit.changeObservations, ...unit.testObservations].flatMap(o => o.evidenceRefs)]);
  const kept = [...own];
  for (const id of extra) if (!cited.has(id) && cited.size < 16) { cited.add(id); kept.push(id); }
  return kept;
}

export interface DualRowRecord { members: string[]; a: ConsensusFit; b: ConsensusFit | null; agreement: RowAgreement | 'b_only' | 'single_sample' | 'single_refused'; conflictHint?: 'a' | 'b' }
/** What one sample found that the code does not meet, from its structured judgment only (prose is never searched): its own point that
 * cites its counterevidence (the point citing them most closely), else its first contradicted qualifier as the original condition text. */
export function sampleConflict(unit: Unit | undefined, members: ReadonlyMap<string, PurposeClause>): PurposeSampleConflict | undefined {
  if (!unit) return undefined;
  const counter = new Set(unit.counterEvidenceRefs);
  if (counter.size) {
    const share = (o: Unit['changeObservations'][number]) => o.evidenceRefs.filter(id => counter.has(id)).length / o.evidenceRefs.length;
    const point = unit.changeObservations.filter(o => o.basis === 'model_interpretation' && o.evidenceRefs.some(id => counter.has(id))).sort((x, y) => share(y) - share(x))[0];
    if (point) return {text: point.text, evidenceRefs: capRefs(point.evidenceRefs)};
    if (unit.implementation === 'contradicts') return {evidenceRefs: capRefs([...counter])};
  }
  const verdict = unit.qualifierVerdicts?.find(v => v.implementation === 'contradicts' && v.evidenceRefs.length);
  const qualifier = verdict && unit.candidateClauseIds.flatMap(id => members.has(id) ? purposeMemberQualifiers(members.get(id)!) : []).find(q => q.id === verdict.qualifierId);
  return qualifier ? {text: qualifier.text, evidenceRefs: capRefs(verdict!.evidenceRefs)} : undefined;
}
/**
 * Merge two validated unit proposals for the same spec and evidence. Units of A (the first-dispatched
 * sample) define the rows. Mutates the given proposals in place so server-owned unit markers survive.
 */
export function mergeDualUnitProposals(a: PurposeUnitProposal, b: PurposeUnitProposal | null, spec: PurposeSpec, evidence: readonly PurposeEvidence[], otherRefused = false): {proposal: PurposeUnitProposal; rows: DualRowRecord[]; focus: Map<Unit, PurposeCheckFocus>; claims: Map<Unit, PurposeClaimFit>; unmodified: Map<Unit, PurposeCheckFocus[]>; conflicts: Map<Unit, PurposeSampleConflict>} {
  const records: DualRowRecord[] = [], focus = new Map<Unit, PurposeCheckFocus>(), claims = new Map<Unit, PurposeClaimFit>(), conflicts = new Map<Unit, PurposeSampleConflict>();
  if (!b) {
    for (const unit of a.units) {
      const fit = unitDisplayedFit(unit);
      // A sample the provider refused to run says nothing about the other sample's verdict; an invalid one does.
      if (fit !== 'unknown' && !otherRefused) titleOnly(unit);
      records.push({members: [...unit.candidateClauseIds], a: fit, b: null, agreement: otherRefused ? 'single_refused' : 'single_sample'});
    }
    return {proposal: a, rows: records, focus, claims, unmodified: new Map(), conflicts};
  }
  const fitsB = memberFits(b.units.map(rowOf));
  const units: Unit[] = [];
  const members = new Map(spec.goals.flatMap(g => g.clauses.map(c => [c.id, c] as const)));
  // A row that does not end as contradicts keeps one sample's finding of a conflict visible; read before any unit is reduced to its title.
  const hint = (rowMembers: readonly string[], own: Unit | undefined): {found: PurposeSampleConflict; from: 'a' | 'b'} | undefined => {
    const fromA = sampleConflict(own, members);
    if (fromA) return {found: fromA, from: 'a'};
    const fromB = b.units.filter(o => o.candidateClauseIds.some(m => rowMembers.includes(m))).map(o => sampleConflict(o, members)).find(Boolean);
    return fromB ? {found: fromB, from: 'b'} : undefined;
  };
  const keep = (unit: Unit, found: ReturnType<typeof hint>) => { if (found) { conflicts.set(unit, found.found); records[records.length - 1].conflictHint = found.from; } };
  for (const unit of a.units) {
    const row = rowOf(unit), agreement = rowAgreement(row, fitsB);
    const found = agreement === 'agreed' ? undefined : hint(row.members, unit);
    const claim = agreement === 'agreed' ? undefined : coreClaim(unit, b, spec);
    const open = agreement === 'agreed' || agreement === 'unknown_in_a' ? undefined : disputedQualifier(unit, b, spec);
    records.push({members: [...row.members], a: row.fit, b: row.members.every(m => fitsB.get(m) === fitsB.get(row.members[0])) ? fitsB.get(row.members[0]) ?? null : 'unknown', agreement});
    if (agreement === 'agreed') {
      const members = new Set(row.members);
      for (const other of b.units) {
        if (unitDisplayedFit(other) !== row.fit || !other.candidateClauseIds.every(m => members.has(m))) continue;
        if (row.fit === 'supports') unit.evidenceRefs = withinRowRefs(unit, unit.evidenceRefs, other.evidenceRefs);
        else unit.counterEvidenceRefs = capRefs([...unit.counterEvidenceRefs, ...other.counterEvidenceRefs]);
      }
      units.push(unit);
    } else if (agreement === 'b_unknown') {
      const same = b.units.find(other => other.candidateClauseIds.length === row.members.length && other.candidateClauseIds.every(m => row.members.includes(m)));
      const kept = same ?? unit;
      const fit = claim ?? ancillaryClaim(unit, b, spec, kept);
      if (same && fit) claims.set(kept, fit);
      if (same) same.implementation = 'unknown'; else titleOnly(unit);
      units.push(kept); if (open) focus.set(kept, open); keep(kept, found);
    } else {
      // A row reduced to its title has no explanation left to carry a core verdict.
      if (agreement !== 'unknown_in_a') titleOnly(unit);
      // Reader text comes from a sample that confirmed nothing the merge leaves open: B's same unit when A confirmed a qualifier B did
      // not, and B confirmed none that A did not. If each confirmed one the other did not, A stays (no consistent sample exists).
      const sameB = agreement === 'unknown_in_a' ? b.units.find(o => unitDisplayedFit(o) === 'unknown' && o.candidateClauseIds.length === row.members.length && o.candidateClauseIds.every(m => row.members.includes(m))) : undefined;
      const passedA = purposeUnitPassedQualifiers(unit), passedB = sameB ? purposeUnitPassedQualifiers(sameB) : undefined;
      const kept = sameB && passedB && [...passedA].some(q => !passedB.has(q)) && [...passedB].every(q => passedA.has(q)) ? sameB : unit;
      const fit = agreement === 'unknown_in_a' ? claim ?? ancillaryClaim(unit, b, spec, kept) : undefined;
      if (fit) claims.set(kept, fit);
      units.push(kept); if (open) focus.set(kept, open); keep(kept, found);
    }
  }
  // A member that only B judged as a purpose stays visible as its own row.
  const inA = new Set(units.flatMap(u => u.candidateClauseIds));
  const context = new Set(a.contextClauseIds);
  for (const other of b.units) for (const id of other.candidateClauseIds) {
    if (inA.has(id) || !members.has(id)) continue;
    inA.add(id); context.delete(id);
    const unit: Unit = {candidateClauseIds: [id], purpose: members.get(id)!.expectedObservable, implementation: 'unknown', testRelation: 'unknown',
      evidenceRefs: capRefs(evidence.filter(e => e.clauseIds?.includes(id)).map(e => e.id)), counterEvidenceRefs: [], changeObservations: [], testObservations: [], remainingQuestions: []};
    withholdPurposeUnitComparison(unit);
    units.push(unit);
    records.push({members: [id], a: 'unknown', b: fitsB.get(id) ?? null, agreement: 'b_only'});
    keep(unit, (found => found ? {found, from: 'b' as const} : undefined)(sampleConflict(other, members)));
  }
  // A displayed core verdict needs an explanation and a citation of the current source, like any other.
  const head = new Set(evidence.filter(e => e.side === 'head').map(e => e.id));
  for (const unit of claims.keys()) {
    const observations = [...unit.changeObservations, ...unit.testObservations];
    const cited = [...unit.evidenceRefs, ...observations.flatMap(o => o.evidenceRefs)];
    if (!observations.some(o => o.basis === 'model_interpretation') || !cited.some(id => head.has(id))
      || unit.intentRelations?.some(r => r.relation === 'conflicting') || unit.sourceAssessment?.additionalRequirements.some(r => r.implementation === 'contradicts')) claims.delete(unit);
  }
  // Shown only for conditions both samples passed: an agreed row, or a confirmed condition of a supported core.
  const unmodified = new Map<Unit, PurposeCheckFocus[]>();
  for (const unit of units) {
    const claim = claims.get(unit), facts = purposeUnitUnmodifiedQualifiers(unit);
    if (!claim && unitDisplayedFit(unit) !== 'supports') continue;
    const open = new Set(claim?.conditions.filter(c => c.state === 'open').map(c => c.kind + '\u0000' + c.text));
    const shown = unit.candidateClauseIds.flatMap(id => members.has(id) ? purposeMemberQualifiers(members.get(id)!) : []).filter(q => facts.has(q.id) && !open.has(q.kind + '\u0000' + q.text)).map(q => ({text: q.text, kind: q.kind}));
    if (shown.length) unmodified.set(unit, shown);
  }
  return {proposal: {...a, units, contextClauseIds: a.contextClauseIds.filter(id => context.has(id))}, rows: records, focus, claims, unmodified, conflicts};
}

/** The core is supported in both samples for every member of the row, and at least one condition is not confirmed in both.
 * A counterexample both samples report for the same condition is not an open condition. */
function coreClaim(unit: Unit, b: PurposeUnitProposal, spec: PurposeSpec): PurposeClaimFit | undefined {
  const members = new Map(spec.goals.flatMap(g => g.clauses.map(c => [c.id, c] as const)));
  const conditions: PurposeClaimFit['conditions'] = [], passedA = purposeUnitPassedQualifiers(unit);
  if (unit.coreImplementation !== 'supports') return undefined;
  for (const id of unit.candidateClauseIds) {
    const member = members.get(id), other = b.units.find(u => u.candidateClauseIds.includes(id));
    if (!member || other?.coreImplementation !== 'supports') return undefined;
    const passedB = purposeUnitPassedQualifiers(other);
    for (const q of purposeMemberQualifiers(member)) {
      const refuted = (u: Unit) => u.qualifierVerdicts?.find(v => v.qualifierId === q.id)?.implementation === 'contradicts';
      if (refuted(unit) && refuted(other)) return undefined;
      conditions.push({text: q.text, kind: q.kind, state: passedA.has(q.id) && passedB.has(q.id) ? 'confirmed' : 'open'});
    }
  }
  return conditions.length <= 128 && conditions.some(c => c.state === 'open') ? {version: 1, status: 'core_supported', conditions} : undefined;
}

const contradicted = (u: Unit) => u.implementation === 'contradicts' || u.coreImplementation === 'contradicts'
  || Boolean(u.qualifierVerdicts?.some(v => v.implementation === 'contradicts')) || Boolean(u.sourceAssessment?.additionalRequirements.some(r => r.implementation === 'contradicts'));
/** E86: the core is supported in both samples, every condition passed in both, neither sample records a contradicts, and the kept unit
 * still has ancillary requests whose implementation is unknown. Those requests are the claim's open items, as additional_request
 * entries after the confirmed conditions, so they are never mistaken for the member's own conditions. */
function ancillaryClaim(unit: Unit, b: PurposeUnitProposal, spec: PurposeSpec, kept: Unit): PurposeClaimFit | undefined {
  const members = new Map(spec.goals.flatMap(g => g.clauses.map(c => [c.id, c] as const)));
  if (unit.coreImplementation !== 'supports' || contradicted(unit)) return undefined;
  const conditions: PurposeClaimFit['conditions'] = [], passedA = purposeUnitPassedQualifiers(unit);
  for (const id of unit.candidateClauseIds) {
    const member = members.get(id), other = b.units.find(u => u.candidateClauseIds.includes(id));
    if (!member || !other || other.coreImplementation !== 'supports' || contradicted(other)) return undefined;
    const passedB = purposeUnitPassedQualifiers(other);
    for (const q of purposeMemberQualifiers(member)) {
      if (!passedA.has(q.id) || !passedB.has(q.id)) return undefined;
      conditions.push({text: q.text, kind: q.kind, state: 'confirmed'});
    }
  }
  const open = [...new Set((kept.sourceAssessment?.additionalRequirements ?? []).filter(r => r.implementation === 'unknown').map(r => r.text))];
  if (!open.length || contradicted(kept)) return undefined;
  for (const text of open) conditions.push({text, kind: 'additional_request', state: 'open'});
  return conditions.length <= 128 ? {version: 1, status: 'core_supported', conditions} : undefined;
}

/** First original condition/exception whose verdict differs between the samples or did not pass in either. */
function disputedQualifier(unit: Unit, b: PurposeUnitProposal, spec: PurposeSpec): PurposeCheckFocus | undefined {
  const members = new Map(spec.goals.flatMap(g => g.clauses.map(c => [c.id, c] as const)));
  const unresolved = new Set([...purposeUnitUnresolvedQualifiers(unit), ...b.units.flatMap(purposeUnitUnresolvedQualifiers)].map(q => q.kind + '\u0000' + q.text));
  for (const id of unit.candidateClauseIds) {
    const member = members.get(id), other = b.units.find(u => u.candidateClauseIds.includes(id));
    if (!member) continue;
    for (const q of purposeMemberQualifiers(member)) {
      const x = unit.qualifierVerdicts?.find(v => v.qualifierId === q.id)?.implementation, y = other?.qualifierVerdicts?.find(v => v.qualifierId === q.id)?.implementation;
      if (x !== y || unresolved.has(q.kind + '\u0000' + q.text)) return {text: q.text, kind: q.kind};
    }
  }
  return undefined;
}

/** Union by evidence ID; same-ID intervals merge their purpose associations. Over the cap, counter-evidence,
 * then diff-hunk overlap, then a round-robin across purposes keeps the packet balanced. */
export function unionDualEvidence(lists: readonly (readonly PurposeEvidence[])[], priority: {counter: ReadonlySet<string>; hunk: ReadonlySet<string>}, cap = {items: 32, bytes: 96000}): {evidence: PurposeEvidence[]; omitted: PurposeEvidence[]} {
  const merged = new Map<string, PurposeEvidence>();
  for (const list of lists) for (const e of list) {
    const old = merged.get(e.id);
    merged.set(e.id, old ? {...old, clauseIds: [...new Set([...(old.clauseIds ?? []), ...(e.clauseIds ?? [])])]} : structuredClone(e));
  }
  const all = [...merged.values()];
  const fits = (list: PurposeEvidence[]) => list.length <= cap.items && Buffer.byteLength(JSON.stringify(list)) <= cap.bytes;
  if (fits(all)) return {evidence: all, omitted: []};
  const tier = (e: PurposeEvidence) => priority.counter.has(e.id) ? 0 : priority.hunk.has(e.id) ? 1 : 2;
  const ordered: PurposeEvidence[] = [];
  for (const t of [0, 1, 2]) {
    const queues = new Map<string, PurposeEvidence[]>();
    for (const e of all.filter(x => tier(x) === t)) { const key = e.clauseIds?.[0] ?? ''; queues.set(key, [...(queues.get(key) ?? []), e]); }
    while ([...queues.values()].some(q => q.length)) for (const q of queues.values()) { const next = q.shift(); if (next) ordered.push(next); }
  }
  const evidence: PurposeEvidence[] = [], omitted: PurposeEvidence[] = [];
  for (const e of ordered) (fits([...evidence, e]) ? evidence : omitted).push(e);
  // Keep the original packet order among kept items for stable prompts.
  const order = new Map(all.map((e, i) => [e.id, i]));
  evidence.sort((x, y) => order.get(x.id)! - order.get(y.id)!);
  return {evidence, omitted};
}

import {PaidBudgetError} from './paid-budget';
import {purposeFailureDiagnostic} from './purpose-failure';
import type {localizePurpose} from './purpose-localization';
const fatalCodes = new Set(['hard_pause','duplicate','purpose_cancelled','purpose_call_budget','purpose_private_consent_required','purpose_account_contract_unconfirmed','purpose_cache_usage_unconfirmed',
  'localization_blob_invalid','localization_manifest_invalid','localization_diff_snapshot_invalid','localization_public_required','localization_private_access_changed','localization_disposed']);
/** The provider declined one generation request: a Claude refusal (HTTP 200), or HTTP 400 without a known configuration, quota or access reason.
 * Its reservation stays held in full; only the decision to abandon the other sample changes. */
export function isProviderRefusal(error: unknown): boolean {
  // Claude declines with HTTP 200 and stop_reason "refusal": settled as billed, never sent again (E85).
  if (purposeFailureDiagnostic(error).code === 'purpose_provider_refusal') return true;
  if (!(error instanceof PaidBudgetError) || error.code !== 'purpose_usage_unconfirmed') return false;
  const f = purposeFailureDiagnostic(error);
  return f.providerHTTPStatus === 400 && (f.code === 'purpose_provider_http' || f.code === 'provider_invalid_prompt');
}
/** A failure that ends the whole analysis, never replaced by the other sample: cancellation, budget, access, integrity, source change. */
export function isDualSampleFatal(error: unknown, signal: AbortSignal): boolean {
  if (signal.aborted) return true;
  if (isProviderRefusal(error)) return false;
  if (error instanceof PaidBudgetError) return true;
  if (error instanceof Error && error.message === 'purpose_private_consent_required') return true;
  const f = purposeFailureDiagnostic(error);
  return fatalCodes.has(f.code) || f.code.startsWith('budget_') || f.code.startsWith('github_') || [401, 402, 403, 429].includes(f.providerHTTPStatus ?? 0);
}

type Localization = Awaited<ReturnType<typeof localizePurpose>>;
/** One localization from two parallel samples over separate repositories; evidence is the bounded union. */
export function mergeDualLocalizations(a: Localization, b: Localization) {
  const hunk = new Set([...(a.coverage.diffCoverage?.hunks ?? []), ...(b.coverage.diffCoverage?.hunks ?? [])].flatMap(h => h.evidenceRefs));
  const counter = new Set([...a.clauses, ...b.clauses].flatMap(c => c.counterEvidenceRefs));
  const {evidence, omitted} = unionDualEvidence([a.collector.evidence, b.collector.evidence], {counter, hunk});
  const kept = new Set(evidence.map(e => e.id));
  const limitations = [...new Set([...a.limitations, ...b.limitations, ...(omitted.length ? ['dual_evidence_budget'] : [])])];
  const clauses = a.clauses.map(c => {
    const other = b.clauses.find(x => x.clauseId === c.clauseId);
    const merged = {...c};
    for (const role of ['implementationRefs', 'definitionRefs', 'callerRefs', 'testSetupRefs', 'testAssertionRefs', 'counterEvidenceRefs'] as const)
      merged[role] = [...new Set([...c[role], ...(other?.[role] ?? [])])].filter(id => kept.has(id));
    return merged;
  });
  for (const c of b.clauses) if (!clauses.some(x => x.clauseId === c.clauseId)) clauses.push(c);
  const collectionA = a.coverage.collection, collectionB = b.coverage.collection;
  const collection = collectionA && collectionB ? {
    changedPaths: collectionA.changedPaths.map(p => {
      const q = collectionB.changedPaths.find(x => x.path === p.path && x.side === p.side && x.revision === p.revision);
      const ranges = [...p.ranges, ...(q?.ranges ?? []).filter(r => !p.ranges.some(s => s.startLine === r.startLine && s.endLine === r.endLine))];
      const state = p.state === 'acquired' || q?.state === 'acquired' ? 'acquired' as const : p.state === 'unavailable' || q?.state === 'unavailable' ? 'unavailable' as const : 'unread' as const;
      return {...p, state, ranges};
    }),
    accessFailures: [...collectionA.accessFailures, ...collectionB.accessFailures.filter(f => !collectionA.accessFailures.some(g => g.path === f.path && g.side === f.side))],
    readStops: [...(collectionA.readStops ?? []), ...(collectionB.readStops ?? [])].filter((s, i, all) => all.findIndex(t => t.path === s.path && t.side === s.side) === i)
      .filter(s => !evidence.some(e => e.path === s.path && e.side === s.side)),
    explorationCallExhausted: collectionA.explorationCallExhausted || collectionB.explorationCallExhausted,
    searchActions: collectionA.searchActions + collectionB.searchActions,
  } : collectionA ?? collectionB;
  const diff = a.coverage.diffCoverage;
  const coverage = {
    ...a.coverage,
    omittedEvidence: [...a.coverage.omittedEvidence, ...b.coverage.omittedEvidence, ...omitted.map(({id, path, side, revision, startLine, endLine}) => ({id, path, side, revision, startLine, endLine, reason: 'packet_budget' as const}))]
      .filter((e, i, all) => !kept.has(e.id) && all.findIndex(x => x.id === e.id) === i),
    readOutcomes: [...a.coverage.readOutcomes, ...b.coverage.readOutcomes],
    ...(collection ? {collection} : {}),
    ...(diff ? {diffCoverage: {...diff, hunks: diff.hunks.map(h => ({...h, evidenceRefs: [...new Set([...h.evidenceRefs, ...(b.coverage.diffCoverage?.hunks.find(x => x.id === h.id)?.evidenceRefs ?? [])])].filter(id => kept.has(id))}))}} : {}),
  };
  const collector = {...a.collector, evidence, limitations: [...new Set([...a.collector.limitations, ...b.collector.limitations])],
    metrics: () => { const x = a.collector.metrics(), y = b.collector.metrics(); return {attempts: x.attempts + y.attempts, bytes: x.bytes + y.bytes}; }};
  return {...a, evidence, coverage, clauses, limitations, collector, ...(a.timeBudgetLimited || b.timeBudgetLimited ? {timeBudgetLimited: true as const} : {}),
    trace: [...a.trace, ...b.trace], calls: a.calls + b.calls, elapsedMs: Math.max(a.elapsedMs, b.elapsedMs),
    counts: {a: a.collector.evidence.length, b: b.collector.evidence.length, union: evidence.length, omitted: omitted.length}};
}
