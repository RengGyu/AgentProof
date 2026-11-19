import {expect,it} from 'vitest';
import {normalizePurposeGeneratedProse,purposeGeneratedProsePaths,type PurposeGeneratedProseVariant} from './purpose-generated-prose';
import {parsePurposeFinalWire,parsePurposeUnitsWire} from './purpose-contract';

function at(path:readonly string[],leaf:string):unknown {
 const [step,...remaining]=path;
 if(!step)return leaf;
 if(step==='*')return [at(remaining,leaf)];
 if(step==='@interpretation')return {basis:'model_interpretation',...(at(remaining,leaf) as object)};
 return {[step]:at(remaining,leaf)};
}
const inventory=Object.entries(purposeGeneratedProsePaths).flatMap(([variant,fields])=>fields.map(path=>[variant,path] as [PurposeGeneratedProseVariant,string]));
it.each(inventory)('%s trims exactly the generated field %s', (variant,path)=>{
 const leaf='Keep　internal spacing and ` two spaces ` as supplied.';
 const raw=at(path.split('.'),'　\t\n '+leaf+'\r\n　');
 const original=JSON.stringify(raw);
 const normalized=normalizePurposeGeneratedProse(raw,variant);
 expect(normalized).toEqual(at(path.split('.'),leaf));
 expect(JSON.stringify(raw)).toBe(original);
 expect(normalizePurposeGeneratedProse(normalized,variant)).toBe(normalized);
});
it('preserves arbitrary keys, IDs, action addresses, paths, enums, search literals, source quotes and user witnesses',()=>{
 const unit={candidateClauseIds:[' pc_untouched '],implementation:' supports ',qualifierVerdicts:[{qualifierId:' q ',comparison:' preservation ',evidenceRefs:[' pe_untouched ']}],
  ignored:{text:' user description '},author:{text:' author words '},hash:' hash ',
  changeObservations:[{basis:'source_text',text:'\tconst x=" y ";\n',evidenceId:' pe_untouched '}],
 };
 const value={units:[unit],contextClauseIds:[' pc_other ']};
 expect(normalizePurposeGeneratedProse(value,'units')).toBe(value);
 const request={readRequests:[{path:' spaced/path ',reason:'\t Exposed definition.　'}],searchRequests:[{query:' term　 ',paths:[' spaced/path ']}]};
 expect(normalizePurposeGeneratedProse(request,'assessment')).toEqual({...request,readRequests:[{path:' spaced/path ',reason:'Exposed definition.'}]});
 const next={next:{kind:'read',actions:[{literal:' exact search \n',targetId:' lf_quoted '}]},blob:{content:' source content '}};
 expect(normalizePurposeGeneratedProse(next,'directNext')).toBe(next);
});
it('normalizes the legacy final wire before length and language callbacks and retains literal observation bytes',()=>{
 const evidenceRef='pe_'+'1'.repeat(24),literal=' \texact(" spaced ")\n ';
 const row={clauseId:'pc_'+'1'.repeat(24),implementation:'supports',evidenceRefs:[evidenceRef],counterEvidenceRefs:[],
  changeSummary:{text:'\n Keep token spacing.　',evidenceRefs:[evidenceRef]},scopeNotes:[{text:'  Scope  ',evidenceRefs:[evidenceRef]}],
  changeObservations:[{basis:'source_text',text:literal,evidenceId:evidenceRef},{basis:'model_interpretation',text:'\t'+'x'.repeat(600)+'\n',evidenceRefs:[evidenceRef]}],testObservations:[],
 };
 const raw={clauses:[row]};
 const parsed=parsePurposeFinalWire(raw,normalized=>{
  const n=(normalized as typeof raw).clauses[0];expect(n.changeSummary.text).toBe('Keep token spacing.');
  expect(n.changeObservations[0].text).toBe(literal);expect(n.changeObservations[1].text).toBe('x'.repeat(600));
 });
 expect(parsed.clauses[0].changeObservations[0].text).toBe(literal);
 expect(row.changeSummary.text).toBe('\n Keep token spacing.　');
 for(const text of ['　 \n','\t'+'x'.repeat(601)+'　']){
  expect(()=>parsePurposeFinalWire({clauses:[{...row,changeSummary:{...row.changeSummary,text}}]})).toThrow('purpose_final_wire_schema');
 }
});
it.each(['purpose_units_v1','purpose_units_v3'] as const)('normalizes cleanly before the supported %s parser associates IDs',format=>{
 const id='pe_'+'1'.repeat(24),unit={candidateClauseIds:['pc_'+'2'.repeat(24)],implementation:'supports',counterEvidenceRefs:[]};
 const raw={units:[format==='purpose_units_v3'?{...unit,title:'  Same title　\n',points:[{text:'\tChanged outcome.',evidenceRefs:[id]}],unconfirmed:[]}
  :{...unit,purpose:'  Same title　\n',evidenceRefs:[id],changeSummary:{text:'\tChanged outcome.',evidenceRefs:[id]},scopeNotes:[],changeObservations:[],testObservations:[]}],contextClauseIds:[]};
 expect(parsePurposeUnitsWire(raw,format).units[0]).toMatchObject({purpose:'Same title',candidateClauseIds:unit.candidateClauseIds});
});
