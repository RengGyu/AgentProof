import type {PurposeReview} from '../purpose-contract';
import type {ReaderSource} from '../purpose-reader-writing';
import {writerComparisonCases} from '../../../scripts/purpose-writer-comparison-fixtures';
/** A synthetic analysis with n units (copies of one comparison-fixture clause, each with its own IDs) and matching source lines, for sent-schema size checks. */
export function syntheticWriterAnalysis(n:number):{analysis:PurposeReview;sources:ReaderSource[]} {
 const analysis=structuredClone(writerComparisonCases().find(c=>c.id==='config-en')!.analysis),base=analysis.clauses[0];
 analysis.clauses=Array.from({length:n},(_,i)=>{const c=structuredClone(base),id='pc_'+String(i).padStart(24,'0');c.clauseId=id;c.goalId='pg_'+String(i).padStart(24,'0');c.intentMembers=c.intentMembers?.map(m=>({...m,clauseId:id}));return c;});
 const sources=analysis.references.map(r=>({...r,content:Array.from({length:r.endLine-r.startLine+1},()=>'synthetic source line').join('\n')}));
 return {analysis,sources};
}
