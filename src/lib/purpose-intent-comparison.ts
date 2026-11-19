import type {PurposeClause} from './purpose-contract';

export type PurposeQualifierAssessment = 'member_v1' | 'member_comparison_v2';
export type PurposeAuthorSpan = {id:string;kind?:string};
export type PurposeIntentPair = {
    memberId:string;
    prBodySpanId:string;
    linkedIssueSpanId:string;
    prBodyMeaning:string;
    linkedIssueMeaning:string;
};
export type PurposeIntentRelation = PurposeIntentPair & {relation:'compatible'|'independent'|'ambiguous'|'conflicting'};

/** Explicit prior-state wording is a lower bound. The model also identifies contextual paraphrases. */
export function explicitlyRequiresPriorState(prose:string):boolean {
    return /\b(?:unchanged|(?:preserv(?:e|es|ing)|retain(?:s|ing)?|keep(?:s|ing)?) (?:[\w-]+ ){0,4}behaviou?r|backward[- ]compatib\w*|without regressions?|same (?:behavior|behaviour|result|output) as before|as (?:before|previously)|existing (?:behavior|behaviour)|(?:remain|stay)s? the same|continu(?:e|es) to (?:ignore|honou?r|support|use|handle|return|reject|accept))\b|기존\s*(?:동작|행동|결과|호환성|대로)|이전과\s*(?:같|동일)|그대로\s*유지|(?:동작|행동)(?:을|를)\s*(?:보존|유지)|(?:동작|행동|결과|출력)(?:이|가)?\s*(?:바뀌지|달라지지|변경되지)\s*않|여전히|従来(?:通り|どおり)|変更しない|維持原有|保持原有|与以前相同/iu.test(prose);
}

export function compareAuthorSources(spans:readonly PurposeAuthorSpan[]) {
    return {
        prBody:spans.filter(s=>s.kind==='pr_body').map(s=>s.id),
        linkedIssue:spans.filter(s=>s.kind==='linked_issue').map(s=>s.id),
    };
}

/** Each compared member must have a requirement anchor from the PR body or linked issue. */
export function comparableMemberSpans(member:PurposeClause,sides:ReturnType<typeof compareAuthorSources>) {
    if(!sides.prBody.length||!sides.linkedIssue.length)return [];
    return member.sourceRefs.filter(id=>sides.prBody.includes(id)||sides.linkedIssue.includes(id));
}

export function intentPairRefIds(pair:PurposeIntentPair) {
    return [pair.prBodySpanId,pair.linkedIssueSpanId];
}

/** A shared span can contain several obligations. Match only the same issued pair and stated meanings. */
export function purposeIntentScopeKey(pair:PurposeIntentPair) {
    return JSON.stringify([...intentPairRefIds(pair),pair.prBodyMeaning,pair.linkedIssueMeaning]);
}
