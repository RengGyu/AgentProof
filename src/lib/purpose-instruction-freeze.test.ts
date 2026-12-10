import {expect,it} from 'vitest';
import {createHash} from 'node:crypto';
import {purposeProviderInput,CLAUDE_PURPOSE_EDITS,CLAUDE_ASSESS_MEMBER_EDITS,CLAUDE_LOCATE_CACHE_EDITS} from './purpose-provider';

/**
 * E82 C-0: purpose, locate and assess instructions are frozen at c6f51da8. Structural changes may not
 * edit them. E83 adds exactly the sentences listed here to assess; without them the old hash must match. A failure here means an instruction string changed; that requires a new experiment entry.
 */
const sources={documents:[{sourceUnitId:'su',kind:'pr_body',authority:'authoritative',spans:[{id:'s1',start:0,end:4,text:'Keep'}]}],comparisonBasis:{version:1,policy:'pr_body_first_v1',primaryKind:'pr_body'}};
const spec={version:1,sourceBundleHash:'h',headSha:'a'.repeat(40),baseSha:'b'.repeat(40),goals:[{id:'pg',sourceRefs:['s1'],authority:'authoritative',clauses:[{id:'pc',sourceRefs:['s1'],canonicalRequirementIds:[],expectedObservable:'Keep',conditions:['when x'],exceptions:[],obligation:'required',evidenceNeed:'static'}]}],unprocessedSourceRefs:[],ambiguities:[]};
const requests:Record<string,any>={
 purpose:{stage:'purpose',flow:'explore_final_v1',sources},
 locate:{stage:'locate',flow:'explore_final_v1',sources,spec,localization:{round:0}},
 assess:{stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',qualifierAssessment:'member_comparison_v2',sources,spec,evidence:[]},
};
const frozen={
 en:{purpose:'b90608f447e0d8af48aafc248020b557d61f1be0004c019801696a9bdce4f3f0',locate:'8c9b3b01f0447faa0b50569b4fddfb869e9d5faa673c6a86fc21feb2d8e4d5f2',assess:'9f089f87dff8089a874b0219aa8e0bb7a210214a57255acdc913513d6006719b'},
 ko:{purpose:'1cbb7dd2033d5e668b7082f8969f16fab55cd7967cad732de6a7c04b601065aa',locate:'af060824d7413fdab47a1d48d302856b01e8f7d441d4a36ee121e1b39ad2868e',assess:'051ae8e89bf5e36da10df71f8e1ac10aef9c2831a51c39909a8a3284ed22e41b'},
};
const added=[' coreImplementation judges the requested change itself without its issued conditions and exceptions; it never changes implementation.',' evidence changeStatus is a server-computed diff fact saying whether those lines were added, modified or left unmodified by this change, not proof of behavior.'];
const developer=(request:any)=>(purposeProviderInput(request) as {role:string;content:string}[]).find(m=>m.role==='developer')!.content;
const hash=(text:string)=>createHash('sha256').update(text).digest('hex');
it.each(['en','ko'] as const)('keeps the %s purpose, locate and assess instructions byte-identical',locale=>{
 const actual=Object.fromEntries(Object.entries(requests).map(([stage,request])=>{
  let text=developer({...request,reportLanguage:locale});
  for(const sentence of added){expect(text.split(sentence)).toHaveLength(stage==='assess'?2:1);text=text.replace(sentence,'');}
  return [stage,hash(text)];
 }));
 expect(actual).toEqual(frozen[locale]);
});

/** E85 S1: the Claude route differs from GPT in exactly the two purpose sentences; locate and assess are identical. GPT hashes above stay untouched. */
const frozenClaude={en:'743c55534b2d491b800ac6b2ad151e115fde1e0be884fe12f496049f82cfde84',ko:'51131aeef4547b714b1fc10b0763b9d15af605d7114e77d45c71cfb4d93fab0a'};
const claudeDeveloper=(request:any)=>(purposeProviderInput(request,{claude:true}) as {role:string;content:string}[]).find(m=>m.role==='developer')!.content;
it.each(['en','ko'] as const)('freezes the %s Claude purpose instruction as the GPT text with exactly two edits',locale=>{
 const gpt=developer({...requests.purpose,reportLanguage:locale}),claude=claudeDeveloper({...requests.purpose,reportLanguage:locale});
 let expected=gpt;
 for(const [from,to] of CLAUDE_PURPOSE_EDITS){expect(gpt.split(from)).toHaveLength(2);expected=expected.replace(from,()=>to);}
 expect(claude).toBe(expected);expect(claude).not.toBe(gpt);
 expect(CLAUDE_PURPOSE_EDITS).toHaveLength(2);
 expect(hash(claude)).toBe(frozenClaude[locale]);
 for(const stage of ['locate','assess'])expect(claudeDeveloper({...requests[stage],reportLanguage:locale})).toBe(developer({...requests[stage],reportLanguage:locale}));
});
it('keeps non-purpose-flow input identical on the Claude route',()=>{
 const q={stage:'purpose',sources};expect(purposeProviderInput(q as any,{claude:true})).toEqual(purposeProviderInput(q as any));
});

/** E85 S3: a Claude member request (focus) uses the GPT assess text with exactly the listed edits; the focus is its own last user turn. */
const frozenClaudeMember={en:'5cd6abcb1b2a3194fc48465eb2cac3b6142e606dd4cd559b6969d509c51319ad',ko:'25c4c219059acc05e509aa27dab6fc578ade1665d678074be564d5106df48f5f'};
it.each(['en','ko'] as const)('freezes the %s Claude member assess instruction as the GPT assess text with exactly the listed edits',locale=>{
 const request={...requests.assess,reportLanguage:locale},gpt=developer(request);
 const input=purposeProviderInput({...request,focus:{clauseId:'pc'}},{claude:true});
 let expected=gpt;
 for(const [from,to] of CLAUDE_ASSESS_MEMBER_EDITS){expect(gpt.split(from)).toHaveLength(2);expected=expected.replace(from,()=>to);}
 expect(CLAUDE_ASSESS_MEMBER_EDITS).toHaveLength(3);
 expect(input.map(m=>m.role)).toEqual(['developer','user','user']);
 expect(input[0].content).toBe(expected);expect(input[0].content).not.toContain('Assign each candidate exactly once');
 expect(input[1].content).toBe((purposeProviderInput(request) as {role:string;content:string}[])[1].content);
 expect(JSON.parse(input[2].content)).toEqual({focus:{clauseId:'pc'}});
 expect(hash(input[0].content)).toBe(frozenClaudeMember[locale]);
 expect(()=>purposeProviderInput({...request,focus:{clauseId:'pc'}})).toThrow('purpose_focus_unsupported');
});

/** E85 S6: a Claude cached-locate request uses the GPT locate text with exactly one added sentence. */
const frozenClaudeLocate={en:'20f2bcc3c8bfdaf0da299501cc9404bb65bd6f9408b4d130666c940a7d9dfa9e',ko:'45f377c8bb99a0126574b243078da3aa03d618039b021182250272bcfb26dbb7'};
it.each(['en','ko'] as const)('freezes the %s Claude cached-locate instruction as the GPT locate text with one added sentence',locale=>{
 const request={...requests.locate,reportLanguage:locale},gpt=developer(request);
 const input=purposeProviderInput({...request,locateCache:true},{claude:true});
 let expected=gpt;
 for(const [from,to] of CLAUDE_LOCATE_CACHE_EDITS){expect(gpt.split(from)).toHaveLength(2);expected=expected.replace(from,()=>to);}
 expect(CLAUDE_LOCATE_CACHE_EDITS).toHaveLength(1);
 expect(input.map(m=>m.role)).toEqual(['developer','user','user']);
 expect(input[0].content).toBe(expected);
 expect(hash(input[0].content)).toBe(frozenClaudeLocate[locale]);
 expect(purposeProviderInput({...request,locateCache:true})).toEqual(purposeProviderInput(request));
});

/** E86: the S2b preservation edits are reverted; the Claude member and final assess texts are the ones commit 04306730 sends (hashes computed from that commit). */
const atBaseline={
 en:{member:'5cd6abcb1b2a3194fc48465eb2cac3b6142e606dd4cd559b6969d509c51319ad',final:'90ab8f99f03d9b63d87de6ae1016cb96dbecc6367c511ca6958c4665c4200519'},
 ko:{member:'25c4c219059acc05e509aa27dab6fc578ade1665d678074be564d5106df48f5f',final:'fa4df4f7c7853dc2077a636009d2059d3f1d2254cc2f0db35147365446753445'},
};
it.each(['en','ko'] as const)('sends the %s Claude member and final assess instructions of commit 04306730',locale=>{
 const request={...requests.assess,reportLanguage:locale};
 expect(hash(claudeDeveloper({...request,focus:{clauseId:'pc'}}))).toBe(atBaseline[locale].member);
 expect(hash(claudeDeveloper(request))).toBe(atBaseline[locale].final);
 expect(hash(developer(request))).toBe(atBaseline[locale].final);
});
