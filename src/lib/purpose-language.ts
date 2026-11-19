import type {ReportLanguage} from './tenant-report-language';
import {annotatePurposeValidationFailure} from './purpose-failure';
export class PurposeLanguageMismatchError extends Error {
 readonly code = 'purpose_language_mismatch';
 constructor() {super('purpose_language_mismatch');}
}
// Unicode Script aliases, not language guessing. The runtime's Unicode tables decide
// character membership; aliases newer than its engine are ignored.
// https://www.unicode.org/Public/UCD/latest/ucd/PropertyValueAliases.txt (Script)
const scripts = `Adlm Aghb Ahom Arab Armi Armn Avst Bali Bamu Bass Batk Beng Berf Bhks Bopo Brah Brai Bugi Buhd Cakm Cans Cari Cham Cher Chrs Copt Cpmn Cprt Cyrl Deva Diak Dogr Dsrt Dupl Egyp Elba Elym Ethi Gara Geor Glag Gong Gonm Goth Gran Grek Gujr Gukh Guru Hang Hani Hano Hatr Hebr Hira Hluw Hmng Hmnp Hung Ital Java Jurc Kali Kana Kawi Khar Khmr Khoj Kits Knda Krai Kthi Lana Laoo Lepc Limb Lina Linb Lisu Lyci Lydi Mahj Maka Mand Mani Marc Medf Mend Merc Mero Mlym Modi Mong Mroo Mtei Mult Mymr Nagm Nand Narb Nbat Newa Nkoo Nshu Ogam Olck Onao Orkh Orya Osge Osma Ougr Palm Pauc Pcun Perm Phag Phli Phlp Phnx Plrd Prti Rjng Rohg Runr Samr Sarb Saur Seal Sgnw Shaw Shrd Sidd Sidt Sind Sinh Sogd Sogo Sora Soyo Sund Sunu Sylo Syrc Tagb Takr Tale Talu Taml Tang Tavt Tayo Telu Tfng Tglg Thaa Thai Tibt Tirh Tnsa Todr Tols Toto Tutg Ugar Vaii Vith Wara Wcho Xpeo Xsux Yezi Yiii Zanb`.split(' ').flatMap(name => {
 try {return [{name, pattern: new RegExp(`\\p{Script=${name}}`, 'u')}];} catch {return [];}
});
const neutral = /[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}\p{Number}]/u;
const hangul = /\p{Script=Hangul}/u;
const han = /\p{Script=Han}/u;
const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const proseKeys = new Set(['text', 'title', 'purpose', 'expectedObservable', 'conditions', 'exceptions', 'ambiguities', 'openQuestions'] as const);
type ProseKey = typeof proseKeys extends Set<infer K> ? K : never;
function mismatch(fieldCategory:ProseKey,scriptName?:string) {
 const error=new PurposeLanguageMismatchError();
 const scriptCategory=!scriptName?'unclassified':scriptName==='Hang'?'hangul':scriptName==='Hani'?'han':scriptName==='Hira'||scriptName==='Kana'?'kana':scriptName==='Cyrl'?'cyrillic':scriptName==='Arab'?'arabic':'other_known';
 annotatePurposeValidationFailure(error,{languageFailure:{fieldCategory,scriptCategory}});
 return error;
}
function inputStrings(value: unknown): string[] {
 if (typeof value === 'string') return [value];
 if (Array.isArray(value)) return value.flatMap(inputStrings);
 return value && typeof value === 'object' ? Object.values(value).flatMap(inputStrings) : [];
}
function prose(value: unknown, key = ''): {text:string;fieldCategory:ProseKey}[] {
 if (typeof value === 'string') return proseKeys.has(key as ProseKey) ? [{text:value,fieldCategory:key as ProseKey}] : [];
 if (Array.isArray(value)) return value.flatMap(v => prose(v, key));
 if (!value || typeof value !== 'object') return [];
 const object = value as Record<string, unknown>;
 if (object.basis === 'source_text') return []; // schema-validated original quote, not generated prose
 return Object.entries(object).flatMap(([k, v]) => ['quote', 'quotedText', 'sourceText'].includes(k) ? [] : prose(v, ['prBodyMeaning','linkedIssueMeaning'].includes(k)?'text':k));
}
function needsKoreanFraming(literal: string, code: boolean): boolean {
 const text = literal.trim();
 // An explicit assignment or call can contain sentence punctuation in its string data.
 if (code && /^(?:(?:const|let|var)\s+)?[A-Za-z_$][\w$.]*\s*=/u.test(text)) return false;
 if (code && /^(?:[A-Za-z_$][\w$.]*|[\p{L}_$]{1,4})\([\s\S]*\);?$/u.test(text)) return false;
 if (/[。！？]|[.!?]$/u.test(text)) return true;
 // A short label, an identifier/path, or explicit code can be the whole field.
 if (/^[\p{L}\p{N}_./:\\-]+$/u.test(text) && ([...text].length <= 4 || /[A-Za-z0-9_./:\\-]/u.test(text))) return false;
 return true;
}
function withoutLiterals(text: string, locale: ReportLanguage, input: readonly string[]) {
 const isAttested = (literal: string) => input.some(supplied => supplied.includes(literal));
 let markedProse: 'Kana' | 'Hani' | undefined;
 const remove = (full: string, literal: string, code: boolean) => {
  if (!han.test(literal) && !kana.test(literal)) return code ? '' : full;
  if (!isAttested(literal)) return full;
  if (needsKoreanFraming(literal,code)) markedProse ??= kana.test(literal) ? 'Kana' : 'Hani';
  return '';
 };
 // Matched runs support inline and fenced code, including literal backticks inside a run.
 const outsideCode = text.replace(/(?<!`)(`+)(?!`)([\s\S]*?)(?<!`)\1(?!`)/g, (full, _delimiter, literal: string) =>
  locale === 'ko' ? remove(full,literal,true) : '');
 if (locale !== 'ko') return {text:outsideCode,markedProse};
 // Quoted Han/kana is source material only when the complete quoted fragment is supplied.
 const outsideQuotes = outsideCode.replace(/"([^"\r\n]+)"|'([^'\r\n]+)'|“([^”\r\n]+)”|‘([^’\r\n]+)’|「([^」\r\n]+)」|『([^』\r\n]+)』/gu,
  (full, straight, single, doubleCurly, singleCurly, corner, doubleCorner) =>
   remove(full,straight ?? single ?? doubleCurly ?? singleCurly ?? corner ?? doubleCorner,false));
 return {text:outsideQuotes,markedProse};
}
function unsupportedKoreanHan(text: string): boolean {
 if (!han.test(text)) return false;
 return text.split(/[.!?。！？\r\n]+/u).some(sentence => {
  const terms = sentence.match(/\p{Script=Han}+/gu) ?? [];
  if (!terms.length) return false;
  // Short names and Hanja glosses are conventional inside Korean sentences.
  const counts = terms.map(term => [...term].length);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const korean = sentence.match(/\p{Script=Hangul}/gu)?.length ?? 0;
  return !korean || counts.some(count => count > 4) || (total > 4 && total > korean);
 });
}
/** Call after shape validation at generated prose boundaries.
 * ko deliberately allows Latin prose: it cannot be distinguished from identifiers here.
 * Unmarked kana and Han-dominant prose cannot be justified by an unrelated term in the source.
 * Han-script rules describe acceptable Korean report text, without identifying a source language.
 */
export function assertPurposeLanguage(proposal: unknown, locale: ReportLanguage, suppliedInput: unknown): void {
 const supplied = inputStrings(suppliedInput), input = supplied.join('\n'), attested = new Map<string, boolean>();
 for (const sentence of prose(proposal)) {
  const {text,markedProse} = withoutLiterals(sentence.text, locale, supplied);
  if (locale === 'ko') {
   if (kana.test(text)) throw mismatch(sentence.fieldCategory,'Kana');
   if (unsupportedKoreanHan(text)) throw mismatch(sentence.fieldCategory,'Hani');
   if (markedProse && !hangul.test(text)) throw mismatch(sentence.fieldCategory,markedProse);
  }
  for (const char of text) {
   if (neutral.test(char) || locale === 'ko' && (hangul.test(char) || han.test(char))) continue;
   const script = scripts.find(s => s.pattern.test(char));
   if (!script) {if (input.includes(char)) continue; throw mismatch(sentence.fieldCategory);}
   if (!attested.has(script.name)) attested.set(script.name, script.pattern.test(input));
   if (!attested.get(script.name)) throw mismatch(sentence.fieldCategory,script.name);
  }
 }
}
