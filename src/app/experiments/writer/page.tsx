import Link from 'next/link';
import {notFound} from 'next/navigation';
import {WriterComparisonPanel} from '@/components/WriterComparisonPanel';
export default function WriterComparisonPage(){
 // Paid experiment: not reachable in production (the page cannot carry the operator token).
 if(process.env.NODE_ENV==='production')notFound();
 return <main className="shared-layout" style={{maxWidth:1000,padding:'24px 16px',margin:'0 auto'}}><header><Link href="/dashboard" className="button" style={{minHeight:44}}>작업 공간</Link><h1>출력 작성 비교 · 실험</h1></header><WriterComparisonPanel/></main>;
}
