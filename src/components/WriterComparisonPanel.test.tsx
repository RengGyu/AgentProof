import {it,expect} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {WriterComparisonPanel,WriterComparisonResults} from './WriterComparisonPanel';
import {writerComparisonCases} from '../../scripts/purpose-writer-comparison-fixtures';
import {freezeReaderAnalysis,projectWriter} from '../../scripts/purpose-writer-comparison';
it('starts with explicit synthetic/paid scope and a disabled run action; SSR does not execute a comparison',()=>{
 const html=renderToStaticMarkup(createElement(WriterComparisonPanel));
 expect(html).toContain('실제 PR 대신');expect(html).toContain('B+C · 최대 2회');expect(html).toContain('유료 호출 최대 2회');
 expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/);expect(html).toContain('호출 0회');
 expect(html).not.toContain('DEEPSEEK_API_KEY');
});
it.each(['ko','en'] as const)('shows %s prose/exact refs and token unknown honestly while separating B analysis from fixed C',locale=>{
 const s=writerComparisonCases().find(s=>s.id==='config-'+locale)!,f=freezeReaderAnalysis(s.analysis);
 const presentation=projectWriter(f,{status:'ok',units:f.view.units.map(u=>({clauseId:u.clauseId,title:null,changes:[{text:u.statements[0].text,from:[u.statements[0].address]}],essentials:[]}))});
 const view:any={runId:'12345678-1234-4234-8234-123456789abc',state:'complete',source:'synthetic',topic:'config',locale,mode:'both',packetHash:'a'.repeat(64),analysisHash:f.hash,model:'deepseek-flash',effort:'high',maxOutputTokens:32768,startedAt:new Date().toISOString(),wallMs:1000,baseline:s.analysis,results:['B','C'].map(arm=>({metrics:{arm,outcome:'ok',wallMs:900,providerMs:800,usage:{input:100,output:20,reasoning:null},analysisLinksAndVerdicts:arm==='B'?'changed':null},presentation}))};
 const html=renderToStaticMarkup(createElement(WriterComparisonResults,{view}));
 expect(html).toContain('100 / 20 / 미확인');expect(html).toContain('B는 분석도 다시 생성');expect(html).toContain('차이 있음');expect(html).toContain('C · 동결된 분석');
 expect(html).toContain(s.analysis.clauses[0].changeDescriptions[0].text);expect(html).toContain('config.txt:1-2');expect(html).toContain('반대·미확인 근거');expect(html).toContain('수작업 합성 기준');
 expect(html).not.toContain('실행 통과');
});
