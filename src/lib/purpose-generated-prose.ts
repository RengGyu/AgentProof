// Model response fields only. A path names a string leaf, "*" traverses an
// array, and "@interpretation" selects generated observations rather than quotes.
const purpose = ['goals.*.clauses.*.expectedObservable','goals.*.clauses.*.conditions.*','goals.*.clauses.*.exceptions.*','ambiguities.*'];
const assessment = ['clauses.*.openQuestions.*','readRequests.*.reason'];
const finalFields = [
    'changeSummary.text','scopeNotes.*.text','changeObservations.*.@interpretation.text',
    'testObservations.*.@interpretation.text','remainingQuestions.*.text',
];
const units = [
    'purpose',...finalFields,'readerPoints.*.text','evidenceNotes.*.text','sourceNotes.*.text',
    'sourceAssessment.additionalRequirements.*.text','sourceAssessment.excludedClaims.*.text','unconfirmed.*.text',
    'intentRelations.*.prBodyMeaning','intentRelations.*.linkedIssueMeaning',
];
const direct = ['purpose','result.text','notes.*.text','unconfirmed.*.text','additionalRequirements.*.text','excludedClaims.*.text'];
const under = (prefix:string,fields:string[])=>fields.map(field=>prefix+'.'+field);
export const purposeGeneratedProsePaths = {
    purpose, assessment,
    final:under('clauses.*',finalFields),
    units:under('units.*',units),
    unitsV3:under('units.*',['title','points.*.text','unconfirmed.*.text']),
    direct:under('units.*',direct),
    directNext:under('next.report.units.*',direct),
    writerUnits:under('units.*',['title.text','changes.*.text','essentials.*.text']),
    writerRows:under('rows.*',['result.text','conditions.*.text','details.*.text']),
    writerSummary:['summary.*.text'],
    writerFacts:under('rows.*',[
        'changes.*.target','changes.*.applicability.*','changes.*.result','changes.*.exceptions.*',
        'changes.*.before.text','unresolved.*.text','details.*.text',
    ]),
} as const;

export type PurposeGeneratedProseVariant = keyof typeof purposeGeneratedProsePaths;
const paths = Object.fromEntries(Object.entries(purposeGeneratedProsePaths).map(([variant,fields])=>[variant,fields.map(field=>field.split('.'))])) as Record<PurposeGeneratedProseVariant,string[][]>;

function trimPath(value:unknown,path:readonly string[],index=0):unknown {
    if(index===path.length)return typeof value==='string'?value.trim():value;
    if(!value||typeof value!=='object')return value;
    const step=path[index];
    if(step==='*') {
        if(!Array.isArray(value))return value;
        const changed=value.map(item=>trimPath(item,path,index+1));
        return changed.some((item,i)=>item!==value[i])?changed:value;
    }
    if(Array.isArray(value))return value;
    const object=value as Record<string,unknown>;
    if(step==='@interpretation')return object.basis==='model_interpretation'?trimPath(value,path,index+1):value;
    if(!Object.hasOwn(object,step))return value;
    const property=trimPath(object[step],path,index+1);
    return property===object[step]?value:{...object,[step]:property};
}

/** Normalize before validation or hashing, leaving the original witness untouched. */
export function normalizePurposeGeneratedProse(value:unknown,variant:PurposeGeneratedProseVariant,envelope?:'result'):unknown {
    for(const path of paths[variant])value=trimPath(value,envelope?[envelope,...path]:path);
    return value;
}
