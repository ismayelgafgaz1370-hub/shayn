// Shayn Tiny-Ava v2 Persian TTS worker.
// tiny-ava v2: offline after first cache, ONNX Runtime Web.
const ORT_CDN = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
importScripts(ORT_CDN + "ort.wasm.min.js");

const CACHE_NAME = "shayn-tiny-ava-v2-1";
const BASE = "https://raw.githubusercontent.com/mallahyari/tiny-ava/main/demo/assets/";
const HF = "https://huggingface.co/mehdi-hf/tiny-ava/resolve/main/onnx/tiny-ava-v2.onnx";
const CACHE_URLS = [
  BASE + "g2p/g2p_encoder.onnx",
  BASE + "g2p/g2p_decoder.onnx",
  BASE + "lexicon_en.tsv",
  HF
];
const SAMPLE_RATE = 24000;
const PEAK = 0.99;
const SYMBOLS = ["<pad>","<bos>","<eos>","<sp>","<unk>",",",".","?","!",";",":","\"","'","(",")","—","…","p","b","t","d","k","ɡ","f","v","θ","ð","s","z","ʃ","ʒ","h","m","n","ŋ","l","ɹ","j","w","tʃ","dʒ","ɾ","ʔ","q","x","r","ə","ɐ","ɚ","ᵻ","ɪ","i","iː","ɛ","æ","ʌ","ɑː","ɔ","ɔː","ʊ","uː","ɜː","eɪ","aɪ","ɔɪ","oʊ","aʊ","iə","oː","ɑːɹ","ɔːɹ","oːɹ","ɪɹ","ɛɹ","ʊɹ","aɪɚ","aɪə","əl","n̩","a","e","o","u","ɑ"];
const BOS="<bos>", EOS="<eos>", SP="<sp>", UNK="<unk>";
const PUNCTUATION=new Set([",",".","?","!",";",":",'"',"("," )".trim(),"—","…"]);
const SYMBOL_TO_ID=Object.fromEntries(SYMBOLS.map((s,i)=>[s,i]));
const PHONE_SET=new Set(SYMBOLS.slice(17));
const VOWELS=new Set(SYMBOLS.slice(46));
const VOICES=["parisa","voa_man","mana","en_f2"];
const REPR1_TO_IPA={a:"a",A:"ɑ",e:"e",o:"o",i:"i",u:"u",p:"p",b:"b",t:"t",d:"d",k:"k",g:"ɡ",q:"q","?":"ʔ",f:"f",v:"v",s:"s",z:"z",S:"ʃ",Z:"ʒ",";":"ʒ",x:"x",h:"h",C:"tʃ",j:"dʒ",m:"m",n:"n",l:"l",r:"r",y:"j"};
const CHAR_MAP={"\u064a":"\u06cc","\u0649":"\u06cc","\u0643":"\u06a9","\u0629":"\u0647","\u06c0":"\u0647","\u0623":"\u0627","\u0625":"\u0627","\u0671":"\u0627","\u0640":"","\u200b":"","\u200d":"","\ufeff":"","\u00a0":" ","،":",","؟":"?","؛":";","«":'"',"»":'"',"‘":"'","’":"'","“":'"',"”":'"',"–":"—","―":"—"};
const EN_LETTERS={a:"ˈeɪ",b:"b ˈiː",c:"s ˈiː",d:"d ˈiː",e:"ˈiː",f:"ˈɛ f",g:"dʒ ˈiː",h:"ˈeɪ tʃ",i:"ˈaɪ",j:"dʒ ˈeɪ",k:"k ˈeɪ",l:"ˈɛ l",m:"ˈɛ m",n:"ˈɛ n",o:"ˈoʊ",p:"p ˈiː",q:"k j ˈuː",r:"ˈɑːɹ",s:"ˈɛ s",t:"t ˈiː",u:"j ˈuː",v:"v ˈiː",w:"d ˈʌ b əl j uː",x:"ˈɛ k s",y:"w ˈaɪ",z:"z ˈiː"};
const utf8Enc=new TextEncoder(),utf8Dec=new TextDecoder("utf-8",{fatal:false});
let g2pEncSess=null,g2pDecSess=null,ttsSess=null,enLex=null,cancelledId=-1;
function status(text,progress=null){postMessage({type:"status",text,progress});}
async function cached(){try{const c=await caches.open(CACHE_NAME);return (await Promise.all(CACHE_URLS.map(u=>c.match(u)))).every(Boolean);}catch(_){return false;}}
async function bytes(url,label,base,span){
  let store=null; try{store=await caches.open(CACHE_NAME);const hit=await store.match(url);if(hit){status(label+" (cached)",base+span);return new Uint8Array(await hit.arrayBuffer());}}catch(_){}
  const resp=await fetch(url); if(!resp.ok) throw new Error("HTTP "+resp.status+" fetching "+url);
  const buf=new Uint8Array(await resp.arrayBuffer()); if(store) store.put(url,new Response(buf)).catch(()=>{}); status(label,base+span); return buf;
}
async function loadAll(){
  if(ttsSess&&g2pEncSess&&g2pDecSess&&enLex){postMessage({type:"ready"});return;}
  ort.env.wasm.wasmPaths=ORT_CDN; ort.env.wasm.numThreads=1;
  const enc=await bytes(CACHE_URLS[0],"در حال بارگذاری G2P فارسی…",0,.12);
  const dec=await bytes(CACHE_URLS[1],"در حال بارگذاری G2P فارسی…",.12,.16);
  const lex=await bytes(CACHE_URLS[2],"در حال بارگذاری واژه‌نامه انگلیسی…",.28,.10);
  const tts=await bytes(CACHE_URLS[3],"در حال بارگذاری مدل Tiny-Ava…",.38,.54);
  enLex=new Map(); for(const line of utf8Dec.decode(lex).split("\n")){const t=line.indexOf("\t");if(t>0)enLex.set(line.slice(0,t),line.slice(t+1).trim());}
  g2pEncSess=await ort.InferenceSession.create(enc,{executionProviders:["wasm"]});
  g2pDecSess=await ort.InferenceSession.create(dec,{executionProviders:["wasm"]});
  ttsSess=await ort.InferenceSession.create(tts,{executionProviders:["wasm"]});
  postMessage({type:"ready"});
}
function normalizeText(text){let s=text.normalize("NFC"),out="";for(const ch of s)out+=(ch in CHAR_MAP)?CHAR_MAP[ch]:ch;out=out.replace(/[\u064b-\u064d\u0652-\u065f\u0670]/g,"");out=out.replace(/\.{3,}/g,"…").replace(/-{2,}|\s-\s/g,"—");return out.replace(/\s+/g," ").trim();}
function splitSentences(text){const c=text.replace(/[\s\ufeff]+/g," ").trim();if(!c)return[];const raw=c.split(/(?<=[.!؟?…]["')\]»]?)\s+/).map(s=>s.trim()).filter(s=>/[\p{L}\p{N}]/u.test(s));const out=[];for(const s of raw){if(s.length<=95)out.push(s);else{const parts=s.split(/(?<=[،,؛;:—])\s+/).map(x=>x.trim()).filter(x=>/[\p{L}\p{N}]/u.test(x));out.push(...(parts.length>1?parts:[s]));}}return out;}
function ensureMark(t){t=t.trim();return !t?t:".!؟?…،,;؛:".includes(t.slice(-1))?t:t+".";}
function splitPunctChunks(text){const pieces=[];let start=0;for(let i=0;i<text.length;i++){const ch=text[i];if(!PUNCTUATION.has(ch))continue;const prev=i?text[i-1]:"",nxt=i+1<text.length?text[i+1]:"";if(ch==="'"&&/[A-Za-z0-9]/.test(prev)&&/[A-Za-z0-9]/.test(nxt))continue;if(".,:".includes(ch)&&/\d/.test(prev)&&/\d/.test(nxt))continue;const seg=text.slice(start,i).trim();if(seg)pieces.push([false,seg]);pieces.push([true,ch]);start=i+1;}const tail=text.slice(start).trim();if(tail)pieces.push([false,tail]);return pieces;}
function splitLangSpans(piece){const hasFa=/[\u0600-\u06FF]/.test(piece),hasEn=/[A-Za-z]/.test(piece);if(hasFa&&!hasEn)return[["fa",piece]];if(hasEn&&!hasFa)return[["en",piece]];if(!hasFa&&!hasEn)return[["fa",piece]];const spans=[];let cur=null,buf=[];for(const tok of piece.split(/\s+/)){const lang=/[\u0600-\u06FF]/.test(tok)?"fa":(/[A-Za-z]/.test(tok)?"en":(cur||"fa"));if(cur&&lang!==cur){spans.push([cur,buf.join(" ")]);buf=[];}cur=lang;buf.push(tok);}if(buf.length&&cur)spans.push([cur,buf.join(" ")]);return spans;}
function byt5Encode(text){const bytes=utf8Enc.encode(text),out=new BigInt64Array(bytes.length+1);for(let i=0;i<bytes.length;i++)out[i]=BigInt(bytes[i]+3);out[bytes.length]=1n;return out;}
function byt5Decode(ids){const bytes=[];for(const id of ids)if(id>=3&&id<=258)bytes.push(id-3);return utf8Dec.decode(new Uint8Array(bytes)).trim();}
async function runFaG2P(clause,maxLen=256){const ids=byt5Encode(clause),n=ids.length,attn=new BigInt64Array(n).fill(1n);const encOut=await g2pEncSess.run({input_ids:new ort.Tensor("int64",ids,[1,n]),attention_mask:new ort.Tensor("int64",attn,[1,n])});const hidden=encOut.encoder_hidden_states,attnTensor=new ort.Tensor("int64",attn,[1,n]),decIds=[0];for(let step=0;step<maxLen;step++){const d=new ort.Tensor("int64",BigInt64Array.from(decIds.map(BigInt)),[1,decIds.length]);const o=await g2pDecSess.run({decoder_input_ids:d,encoder_hidden_states:hidden,encoder_attention_mask:attnTensor});const logits=o.logits.data,v=o.logits.dims[2],off=(decIds.length-1)*v;let best=0,bv=-Infinity;for(let i=0;i<v;i++)if(logits[off+i]>bv){bv=logits[off+i];best=i;}if(best===1)break;decIds.push(best);}return byt5Decode(decIds.slice(1));}
function repr1ToWords(repr1){const words=[];for(const rawW of repr1.trim().split(/\s+/)){if(!rawW)continue;const m=rawW.match(/^(.*?)-(ye|e)$/);let stem=m&&m[1]?m[1].replace(/-/g,""):rawW.replace(/-/g,""),ez=m&&m[1]?m[2]:"";if(stem.length>=2&&stem[0]==="?"&&"aAeoiu".includes(stem[1]))stem=stem.slice(1);const phones=[];for(let i=0;i<stem.length;i++){if(i+1<stem.length&&stem[i]==="z"&&stem[i+1]==="h"){phones.push(["ʒ",0]);i++;continue;}const ipa=REPR1_TO_IPA[stem[i]];if(ipa)phones.push([ipa,0]);}for(let i=phones.length-1;i>=0;i--)if(VOWELS.has(phones[i][0])){phones[i][1]=1;break;}if(ez)for(const ch of ez){const ipa=REPR1_TO_IPA[ch];if(ipa)phones.push([ipa,VOWELS.has(ipa)?2:0]);}if(phones.length)words.push(phones);}return words;}
function enRuleFallback(word){const out=[];for(let i=0;i<word.length;){const r=word.slice(i);if(r.startsWith("tion")){out.push("ʃ","ə","n");i+=4}else if(r.startsWith("ch")){out.push("tʃ");i+=2}else if(r.startsWith("sh")){out.push("ʃ");i+=2}else if(r.startsWith("th")){out.push("θ");i+=2}else if(r.startsWith("ph")){out.push("f");i+=2}else if(r.startsWith("ng")){out.push("ŋ");i+=2}else if(r.startsWith("ee")||r.startsWith("ea")){out.push("iː");i+=2}else if(r.startsWith("oo")){out.push("uː");i+=2}else if(r.startsWith("ou")||r.startsWith("ow")){out.push("aʊ");i+=2}else if(r.startsWith("ai")||r.startsWith("ay")){out.push("eɪ");i+=2}else if(r.startsWith("ck")){out.push("k");i+=2}else{const m={a:"æ",b:"b",c:"k",d:"d",e:"ɛ",f:"f",g:"ɡ",h:"h",i:"ɪ",j:"dʒ",k:"k",l:"l",m:"m",n:"n",o:"ɑː",p:"p",q:"k",r:"ɹ",s:"s",t:"t",u:"ʌ",v:"v",w:"w",x:"k s",y:"j",z:"z"}[word[i]];if(m)out.push(...m.split(" "));i++;}}return out.join(" ");}
function englishToWords(span){const words=[];for(const m of span.matchAll(/[A-Za-z]+(?:'[A-Za-z]+)?/g)){const w=m[0],low=w.toLowerCase();let ipaStr=enLex.get(low);if(!ipaStr)ipaStr=enRuleFallback(low);const units=[];for(let u of ipaStr.split(/\s+/)){let lvl=0;if(u.startsWith("ˈ")){lvl=1;u=u.slice(1)}else if(u.startsWith("ˌ")){lvl=2;u=u.slice(1)}if(PHONE_SET.has(u))units.push([u,lvl]);}if(units.length)words.push(units);}return words;}
async function phonemizeSentence(sentence){const norm=normalizeText(ensureMark(sentence)),chunks=splitPunctChunks(norm),syms=[BOS],stress=[0];for(const [isPunct,val] of chunks){if(isPunct){if(syms[syms.length-1]!==val&&val in SYMBOL_TO_ID){syms.push(val);stress.push(0)}continue;}for(const [lang,span] of splitLangSpans(val)){const words=lang==="fa"?repr1ToWords(await runFaG2P(span)):englishToWords(span);for(const w of words){const prev=syms[syms.length-1];if(PHONE_SET.has(prev)||prev===UNK){syms.push(SP);stress.push(0)}for(const [ph,lvl] of w){syms.push(PHONE_SET.has(ph)?ph:UNK);stress.push(PHONE_SET.has(ph)?lvl:0)}}}}syms.push(EOS);stress.push(0);if(!syms.some(s=>PHONE_SET.has(s)))return null;return{syms,ids:syms.map(s=>SYMBOL_TO_ID[s]),stress};}
function limitPeak(w){let m=0;for(const x of w)m=Math.max(m,Math.abs(x));if(m<=PEAK||!m)return w;const sc=PEAK/m,o=new Float32Array(w.length);for(let i=0;i<w.length;i++)o[i]=w[i]*sc;return o;}
self.onmessage=async ev=>{const msg=ev.data;try{
  if(msg.type==="check_cache"){const c=await cached();postMessage({type:"cache_status",cached:c});if(c)await loadAll();return;}
  if(msg.type==="clear_cache"){await caches.delete(CACHE_NAME);g2pEncSess=g2pDecSess=ttsSess=enLex=null;postMessage({type:"cache_cleared"});return;}
  if(msg.type==="load"){await loadAll();return;}
  if(msg.type==="cancel"){cancelledId=msg.id;return;}
  if(msg.type!=="speak")return;
  const{id,text,voice="parisa",speed=1,pitchShift=0,pitchRange=1.05}=msg;await loadAll();const voiceId=BigInt(Math.max(0,VOICES.indexOf(voice))),sents=splitSentences(text);if(!sents.length){postMessage({type:"error",id,message:"متنی برای خواندن وجود ندارد."});return;}
  const tStart=performance.now(),waves=[],phones=[];let first=null;
  for(let i=0;i<sents.length;i++){if(cancelledId===id)return;status("در حال تولید صدا…",i/sents.length);const ph=await phonemizeSentence(sents[i]);if(!ph)continue;const out=await ttsSess.run({tokens:new ort.Tensor("int64",BigInt64Array.from(ph.ids.map(BigInt)),[1,ph.ids.length]),stress:new ort.Tensor("int64",BigInt64Array.from(ph.stress.map(BigInt)),[1,ph.stress.length]),voice:new ort.Tensor("int64",BigInt64Array.from([voiceId]),[1]),speed:new ort.Tensor("float32",Float32Array.from([speed]),[1]),pitch_shift:new ort.Tensor("float32",Float32Array.from([pitchShift]),[1]),pitch_range:new ort.Tensor("float32",Float32Array.from([pitchRange]),[1])});const wave=limitPeak(out.audio.data);waves.push(wave);phones.push(ph.syms.join(" "));if(first===null)first=performance.now()-tStart;const copy=new Float32Array(wave);postMessage({type:"chunk",id,index:i,total:sents.length,audio:copy,sampleRate:SAMPLE_RATE},{transfer:[copy.buffer]});}
  if(!waves.length){postMessage({type:"error",id,message:"متن قابل خواندن پیدا نشد."});return;}
  const gap=Math.round(SAMPLE_RATE*.1);let total=0;waves.forEach((w,i)=>total+=w.length+(i<waves.length-1?gap:0));const full=new Float32Array(total);let off=0;waves.forEach((w,i)=>{full.set(w,off);off+=w.length+(i<waves.length-1?gap:0)});postMessage({type:"done",id,audio:full,sampleRate:SAMPLE_RATE,stats:{audioSec:total/SAMPLE_RATE,totalSec:(performance.now()-tStart)/1000,ttfbSec:(first||performance.now()-tStart)/1000,voice},phones:phones.join("\n")},{transfer:[full.buffer]});
}catch(err){postMessage({type:"error",id,msg:String(err?.message||err)})}};