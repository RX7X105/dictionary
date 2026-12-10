const KEY="offlineInputDictionary_v2";
let items=[];
const $=id=>document.getElementById(id);
function load(){try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");items=Array.isArray(v)?v.filter(x=>typeof x==="string"):[]}catch{items=[]}}
function save(){localStorage.setItem(KEY,JSON.stringify(items))}
function norm(s){return String(s).toLocaleLowerCase()}
function showView(which){
 const search=which==="search";
 $("searchView").classList.toggle("hidden",!search);
 $("manageView").classList.toggle("hidden",search);
 $("searchTab").classList.toggle("active",search);
 $("manageTab").classList.toggle("active",!search);
 if(!search)renderMaster();
}
function renderResults(){
 const q=norm($("query").value.trim());
 const found=q?items.filter(s=>norm(s).includes(q)):items;
 $("count").textContent=q?`${found.length}件 / ${items.length}件`:`登録済み ${items.length}件（文字を入力すると検索します）`;
 const root=$("results");root.replaceChildren();
 if(!q){root.innerHTML='<div class="empty">検索する文字を入力してください。</div>';return}
 if(!found.length){root.innerHTML='<div class="empty">該当する候補はありません。</div>';return}
 found.forEach(s=>{
  const row=document.createElement("div");row.className="result";
  const span=document.createElement("div");span.className="result-text";span.textContent=s;
  const btn=document.createElement("button");btn.textContent="コピー";
  btn.addEventListener("click",()=>copyText(s,btn));
  row.append(span,btn);root.append(row);
 });
}
async function copyText(value,btn){
 try{
  if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(value)}
  else{fallbackCopy(value)}
  const old=btn.textContent;btn.textContent="コピー済み";setTimeout(()=>btn.textContent=old,1200);
 }catch{fallbackCopy(value)}
}
function fallbackCopy(value){
 const t=document.createElement("textarea");t.value=value;t.style.position="fixed";t.style.opacity="0";document.body.append(t);t.select();
 try{document.execCommand("copy");$("notice").textContent="コピーしました。"}catch{$("notice").textContent="コピーできませんでした。文字列を選択してコピーしてください。"}
 t.remove();
}
function addText(s){
 s=String(s||"").trim();if(!s)return false;
 if(items.includes(s))return false;
 items.push(s);save();return true;
}
function renderMaster(){
 $("masterCount").textContent=`（${items.length}件）`;
 $("selectAll").checked=false;
 const root=$("masterList");root.replaceChildren();
 if(!items.length){root.innerHTML='<div class="empty">まだ登録されていません。</div>';return}
 items.forEach((s,i)=>{
  const row=document.createElement("div");row.className="entry";
  const check=document.createElement("input");check.type="checkbox";check.className="itemCheck";check.dataset.index=String(i);check.setAttribute("aria-label",s+"を選択");
  const span=document.createElement("span");span.textContent=s;
  const edit=document.createElement("button");edit.className="secondary";edit.textContent="編集";
  edit.addEventListener("click",()=>{
   const v=prompt("登録文字列を編集",s);if(v===null)return;
   const n=v.trim();if(!n)return alert("空欄は登録できません。");
   if(items.some((x,j)=>j!==i&&x===n))return alert("同じ文字列が既に登録されています。");
   items[i]=n;save();renderMaster();renderResults();
  });
  const del=document.createElement("button");del.className="danger";del.textContent="削除";
  del.addEventListener("click",()=>{if(confirm("この文字列を削除しますか？")){items.splice(i,1);save();renderMaster();renderResults()}});
  row.append(check,span,edit,del);root.append(row);
 });
}
function download(name,content,type){
 const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
}
function parseCSV(text){
 const rows=[];let row=[],cell="",quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++}else if(c==='"')quoted=false;else cell+=c}
  else if(c==='"')quoted=true;
  else if(c===","){row.push(cell);cell=""}
  else if(c==="\n"){row.push(cell);rows.push(row);row=[];cell=""}
  else if(c!=="\r")cell+=c;
 }
 if(cell.length||row.length){row.push(cell);rows.push(row)}
 return rows;
}
async function decodeCSVFile(file){
 const bytes=new Uint8Array(await file.arrayBuffer());
 // BOM付きのUTF-8 / UTF-16を判定
 if(bytes.length>=3&&bytes[0]===0xEF&&bytes[1]===0xBB&&bytes[2]===0xBF)
  return new TextDecoder("utf-8").decode(bytes);
 if(bytes.length>=2&&bytes[0]===0xFF&&bytes[1]===0xFE)
  return new TextDecoder("utf-16le").decode(bytes);
 if(bytes.length>=2&&bytes[0]===0xFE&&bytes[1]===0xFF)
  return new TextDecoder("utf-16be").decode(bytes);
 // BOMなしはUTF-8を厳密に確認。違えばShift_JISとして読む
 try{return new TextDecoder("utf-8",{fatal:true}).decode(bytes)}
 catch{return new TextDecoder("shift_jis").decode(bytes)}
}
$("searchTab").onclick=()=>showView("search");
$("manageTab").onclick=()=>showView("manage");
$("query").addEventListener("input",renderResults);
$("addBtn").onclick=()=>{
 const v=$("newText").value.trim();if(!v)return alert("登録文字列を入力してください。");
 if(!addText(v))return alert("同じ文字列が既に登録されています。");
 $("newText").value="";renderMaster();renderResults();$("notice").textContent="登録しました。";
};
$("csvExport").onclick=()=>{
 const q=s=>'"'+s.replace(/"/g,'""')+'"';
 const csv="\uFEFF登録文字列\r\n"+items.map(q).join("\r\n");
 download("入力辞書マスター.csv",csv,"text/csv;charset=utf-8");
};
$("csvFile").onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 const rows=parseCSV(await decodeCSVFile(f));let start=0;
 if(rows.length&&/登録文字列|コピー内容|検索語/i.test(rows[0][0]||""))start=1;
 let added=0;
 for(let i=start;i<rows.length;i++){const v=(rows[i][0]||"").trim();if(v&&addText(v))added++}
 renderMaster();renderResults();$("notice").textContent=`CSVを取り込みました（新規 ${added} 件）。`;e.target.value="";
};
$("jsonExport").onclick=()=>download("入力辞書マスター.json",JSON.stringify(items,null,2),"application/json");
$("jsonFile").onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{const v=JSON.parse(await f.text());const arr=Array.isArray(v)?v:(v.items||[]);let added=0;arr.forEach(x=>{if(typeof x==="string"&&addText(x))added++});renderMaster();renderResults();$("notice").textContent=`JSONを取り込みました（新規 ${added} 件）。`}
 catch{alert("JSONファイルを読み込めませんでした。")}e.target.value="";
};
$("selectAll").onchange=e=>{document.querySelectorAll(".itemCheck").forEach(c=>c.checked=e.target.checked)};
$("deleteSelected").onclick=()=>{
 const selected=[...document.querySelectorAll(".itemCheck:checked")].map(c=>Number(c.dataset.index));
 if(!selected.length)return alert("削除する項目を選択してください。");
 if(!confirm(`選択した ${selected.length} 件を削除しますか？`))return;
 const remove=new Set(selected);items=items.filter((_,i)=>!remove.has(i));save();renderMaster();renderResults();$("notice").textContent=`${selected.length}件を削除しました。`;
};
$("deleteAll").onclick=()=>{
 if(!items.length)return alert("登録データはありません。");
 if(!confirm(`登録されている ${items.length} 件をすべて削除します。よろしいですか？`))return;
 if(!confirm("この操作は元に戻せません。本当に全件削除しますか？"))return;
 items=[];save();renderMaster();renderResults();$("notice").textContent="すべて削除しました。";
};
load();renderResults();
if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
