import {observePurposeMeasurement,observingPurposeMeasurement,purposeMeasurementHash} from './purpose-measurement';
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

type TrimTrace = {path:(string|number)[];onTrim:(value:string,path:(string|number)[])=>void};
function trimPath(value:unknown,path:readonly string[],index=0,trace?:TrimTrace):unknown {
    if(index===path.length){
        if(typeof value!=='string')return value;
        const normalized=value.trim();
        if(normalized!==value)trace?.onTrim(normalized,trace.path);
        return normalized;
    }
    if(!value||typeof value!=='object')return value;
    const step=path[index];
    if(step==='*') {
        if(!Array.isArray(value))return value;
        const changed=value.map((item,i)=>trimPath(item,path,index+1,trace&&{...trace,path:[...trace.path,i]}));
        return changed.some((item,i)=>item!==value[i])?changed:value;
    }
    if(Array.isArray(value))return value;
    const object=value as Record<string,unknown>;
    if(step==='@interpretation')return object.basis==='model_interpretation'?trimPath(value,path,index+1,trace):value;
    if(!Object.hasOwn(object,step))return value;
    const property=trimPath(object[step],path,index+1,trace&&{...trace,path:[...trace.path,step]});
    return property===object[step]?value:{...object,[step]:property};
}

/** Normalize before validation or hashing, leaving the original witness untouched. */
export function normalizePurposeGeneratedProse(value:unknown,variant:PurposeGeneratedProseVariant,envelope?:'result'):unknown {
    const original=value;
    const trace:TrimTrace|undefined=observingPurposeMeasurement()?{path:[],onTrim:(normalized,path)=>observePurposeMeasurement(()=>{
        const ownerPath=envelope?path.slice(1):path;
        const writer=variant==='writerRows'||variant==='writerUnits'||variant==='writerFacts';
        const root=(envelope?(original as {result?:unknown})?.result:original) as Record<string,unknown>|undefined;
        const group=typeof ownerPath[0]==='string'?root?.[ownerPath[0]]:undefined;
        const row=writer&&typeof ownerPath[1]==='number'&&Array.isArray(group)?group[ownerPath[1]]:undefined;
        const owner=row?.clauseId;
        const rowId=typeof owner==='string'&&/^pc_[a-f0-9]{24}$/.test(owner)?owner:undefined;
        let readerRowPath:(string|number)[]|undefined;
        if(variant==='writerRows'&&rowId){
            if(ownerPath[2]==='result')readerRowPath=['change','text'];
            else if(typeof ownerPath[3]==='number'&&Array.isArray(row.conditions))
                readerRowPath=['notes',ownerPath[3]+(ownerPath[2]==='details'?row.conditions.length:0),'text'];
        }
        return {kind:'trim',variant,path,normalizedHash:purposeMeasurementHash(normalized),...(rowId?{rowId}:{}),...(readerRowPath?{readerRowPath}:{})};
    })}:undefined;
    for(const path of paths[variant])value=trimPath(value,envelope?[envelope,...path]:path,0,trace);
    return value;
}
