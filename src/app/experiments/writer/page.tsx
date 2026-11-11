import Link from 'next/link';
import {WriterComparisonPanel} from '@/components/WriterComparisonPanel';
export default function WriterComparisonPage(){return <main className="shared-layout" style={{maxWidth:1000,padding:'24px 16px',margin:'0 auto'}}><header><Link href="/dashboard" className="button" style={{minHeight:44}}>작업 공간</Link><h1>출력 작성 비교 · 실험</h1></header><WriterComparisonPanel/></main>;}
