import {GET as handleGet,POST as handlePost} from '@/lib/workspace-server/writer-comparison';
import {verifyOpsRequest} from '@/lib/ops-auth';

export const maxDuration=300;

// Paid DeepSeek experiment: in production it exists only for a request carrying the operator token.
function hidden(request:Request){
 if(process.env.NODE_ENV!=='production')return null;
 return verifyOpsRequest(request).ok?null:new Response(null,{status:404,headers:{'cache-control':'no-store'}});
}
export async function GET(request:Request){return hidden(request)??handleGet(request);}
export async function POST(request:Request){return hidden(request)??handlePost(request);}
