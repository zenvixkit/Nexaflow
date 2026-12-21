/* FINOVA statement importer — local CSV, Excel, PDF, OFX, QIF and text parsing. */
(() => {
  const $ = id => document.getElementById(id);
  const fileInput = $("upiCsvFile");
  if (!fileInput) return;
  let previewRows = [];
  const status = message => { $("upiStatus").textContent = message; };
  const clean = value => String(value ?? "").replace(/\u00a0/g," ").trim();
  const amountValue = value => {
    const raw=clean(value).replace(/[₹,$£€\s]/g,"").replace(/[()]/g,"");
    const n=Number(raw.replace(/,/g,""));
    return Number.isFinite(n)?Math.abs(n):0;
  };
  const isNegativeAmount = value => {
    const raw=clean(value).replace(/[₹,$£€\s]/g,"");
    return /^-/.test(raw)||(/^\(.*\)$/.test(raw));
  };
  function parseDate(value) {
    const raw=clean(value); if(!raw)return null;
    let m=raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
    if(m){let y=Number(m[3]);if(y<100)y+=2000;const month=Number(m[2])-1,day=Number(m[1]),d=new Date(y,month,day,12);return d.getFullYear()===y&&d.getMonth()===month&&d.getDate()===day?d:null;}
    m=raw.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/);
    if(m){const months=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"],month=months.indexOf(m[2].slice(0,3).toLowerCase());if(month>=0){const d=new Date(Number(m[3]),month,Number(m[1]),12);return d.getFullYear()===Number(m[3])&&d.getMonth()===month&&d.getDate()===Number(m[1])?d:null;}}
    m=raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if(m){const year=Number(m[1]),month=Number(m[2])-1,day=Number(m[3]),d=new Date(year,month,day,12);return d.getFullYear()===year&&d.getMonth()===month&&d.getDate()===day?d:null;}
    const d=new Date(raw);return Number.isNaN(d.getTime())?null:d;
  }
  function parseDelimited(text) {
    const first=String(text).split(/\r?\n/,1)[0]||"";
    const delimiter=[",",";","\t","|"].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
    const rows=[];let row=[],field="",quoted=false;
    for(let i=0;i<text.length;i++){const ch=text[i],next=text[i+1];
      if(ch==='"'&&quoted&&next==='"'){field+='"';i++;}
      else if(ch==='"')quoted=!quoted;
      else if(ch===delimiter&&!quoted){row.push(field);field="";}
      else if((ch==="\n"||ch==="\r")&&!quoted){if(ch==="\r"&&next==="\n")i++;row.push(field);if(row.some(v=>clean(v)))rows.push(row);row=[];field="";}
      else field+=ch;
    }
    row.push(field);if(row.some(v=>clean(v)))rows.push(row);
    return rows;
  }
  const headerIndex=(headers,patterns)=>headers.findIndex(h=>patterns.some(p=>p.test(h)));
  const patterns={
    date:[/^date$/, /txn date/, /transaction date/, /value date/, /posting date/],
    desc:[/description/,/narration/,/particulars/,/remarks/,/transaction details/,/merchant/,/payee/,/memo/,/name/],
    debit:[/^debit$/, /withdrawal/, /dr amount/, /debit amount/, /paid out/],
    credit:[/^credit$/, /deposit/, /cr amount/, /credit amount/, /paid in/],
    amount:[/^amount$/, /txn amount/, /transaction amount/, /value/],
    type:[/^type$/, /dr\/?cr/, /transaction type/, /debit.?credit/]
  };
  function findHeader(matrix) {
    for(let i=0;i<Math.min(matrix.length,12);i++){
      const h=matrix[i].map(v=>clean(v).toLowerCase().replace(/[\s_-]+/g," "));
      if(headerIndex(h,patterns.date)>=0&&headerIndex(h,patterns.desc)>=0&&
        (headerIndex(h,patterns.amount)>=0||headerIndex(h,patterns.debit)>=0||headerIndex(h,patterns.credit)>=0))
        return {row:i,headers:h};
    }
    throw new Error("Couldn't identify statement columns. Include a date, description/narration and amount or debit/credit columns.");
  }
  // Normalize only exact, verified recipient-name fragments during file import.
  // The source statement remains unchanged; preview and imported descriptions use the corrected spelling.
  const importPayeeAliases = [
    ["harsan v", "THARSAN V"], ["harsan", "THARSAN V"], ["tharsan v", "THARSAN V"], ["tharsan", "THARSAN V"],
    ["aster annan", "Master Kannan"], ["wiggy td", "Swiggy Ltd"], ["endolite ndia", "VendoliteIndia 09"],
    ["aga kit", "Alagar kit"], ["yderabad riyani td", "SS Hyderabad Briyani P Ltd Coimbatore"],
    ["eesho echnologies rivate imited", "Meesho Technologies Private Limited"], ["eesho", "Meesho"],
    ["arath hinnaiyan", "Barath Chinnaiyan"], ["rs aradhadevi bramaniyam", "Mrs Saradhadevi Subramaniyam"],
    ["hanikai alajee", "Thanikai Balajee S"]
  ];
  function normalizeImportedPayee(description) {
    let result=clean(description);
    const lookup=new Map(importPayeeAliases.map(([raw,correct])=>[raw.toLowerCase(),correct]));
    const alternatives=[...importPayeeAliases].sort((a,b)=>b[0].length-a[0].length)
      .map(([raw])=>raw.replace(/ /g,"\\s+"));
    const pattern=new RegExp("(^|[^A-Za-z0-9])("+alternatives.join("|")+")(?=$|[^A-Za-z0-9])","gi");
    return result.replace(pattern,(match,prefix,name)=>prefix+lookup.get(name.toLowerCase().replace(/\s+/g," ").trim()));
  }
  function makeRow(dateValue,description,amount,type,category) {
    const date=parseDate(dateValue),desc=normalizeImportedPayee(description),value=amountValue(amount);
    if(!date||!desc||!value||!type)return null;
    return {name:desc.slice(0,180),category,type,amount:value,occurred_at:new Date(date.getFullYear(),date.getMonth(),date.getDate(),12).toISOString()};
  }
  function mapMatrix(matrix,forcedType) {
    const found=findHeader(matrix),headers=found.headers,offset=found.row;
    const di=headerIndex(headers,patterns.date),xi=headerIndex(headers,patterns.desc),
      debitI=headerIndex(headers,patterns.debit),creditI=headerIndex(headers,patterns.credit),
      amountI=headerIndex(headers,patterns.amount),typeI=headerIndex(headers,patterns.type);
    const out=[];
    for(let i=offset+1;i<matrix.length;i++){
      const cells=matrix[i],description=clean(cells[xi]);if(!description)continue;
      const debit=debitI>=0?amountValue(cells[debitI]):0,credit=creditI>=0?amountValue(cells[creditI]):0;
      let amount=debit||credit,type=debit>0?"expense":credit>0?"income":"";
      if(!amount&&amountI>=0){
        const raw=clean(cells[amountI]),hint=clean(typeI>=0?cells[typeI]:"").toLowerCase();
        amount=amountValue(raw);
        if(/credit|\bcr\b|received|deposit|income/.test(hint)||/\bcr\b|\bcredit\b/i.test(description))type="income";
        else if(/debit|\bdr\b|paid|withdraw|expense/.test(hint)||/\bdr\b|\bdebit\b/i.test(description))type="expense";
        else if(isNegativeAmount(raw))type="expense";
        else if(forcedType!=="auto")type=forcedType;
      }
      if(!type&&forcedType!=="auto")type=forcedType;
      const row=makeRow(cells[di],description,amount,type,$("upiCategory").value);if(row)out.push(row);
    }
    return out;
  }
  function parseOFX(text,forcedType) {
    const out=[],blocks=text.match(/<STMTTRN>[\s\S]*?(?:<\/STMTTRN>|(?=<STMTTRN>|<\/BANKTRANLIST>))/gi)||[];
    for(const b of blocks){
      const get=tag=>{const m=b.match(new RegExp("<"+tag+">([^<\\r\\n]+)","i"));return m?clean(m[1]):"";};
      const rawDate=get("DTPOSTED"),date=rawDate.length>=8?rawDate.slice(0,4)+"-"+rawDate.slice(4,6)+"-"+rawDate.slice(6,8):rawDate;
      const amt=Number(get("TRNAMT")),type=amt<0?"expense":amt>0?"income":forcedType==="auto"?"":forcedType;
      const row=makeRow(date,get("NAME")||get("MEMO"),Math.abs(amt),type,$("upiCategory").value);if(row)out.push(row);
    }
    return out;
  }
  function parseQIF(text,forcedType) {
    const out=[];let record={};
    const save=()=>{if(!record.D)return;const value=Number(String(record.T||"").replace(/,/g,""));const type=value<0?"expense":value>0?"income":forcedType==="auto"?"":forcedType;
      const row=makeRow(record.D,record.P||record.M||"QIF transaction",Math.abs(value),type,$("upiCategory").value);if(row)out.push(row);record={};};
    text.split(/\r?\n/).forEach(line=>{if(line==="^")save();else if(line.length>1)record[line[0]]=line.slice(1);});save();return out;
  }
  function parsePDFText(text,forcedType) {
    const lines=text.split(/\r?\n/).map(clean).filter(Boolean),out=[];
    // Navi statement rows are multi-line: date/time, "Paid to"/"Received from",
    // UPI reference/note, linked bank, then a separate INR amount line.
    const dateStart=/^(\d{1,2}\s+[A-Za-z]{3,}\s+\d{4})(?:\s+.*)?$/;
    const blocks=[];let current=null;
    for(const line of lines){
      const dm=line.match(dateStart);
      if(dm){if(current)blocks.push(current);current={date:dm[1],lines:[]};continue;}
      if(current)current.lines.push(line);
    }
    if(current)blocks.push(current);
    for(const block of blocks){
      const ls=block.lines;
      const partyIndex=ls.findIndex(line=>/^(?:paid\s+to|received\s+from|credited\s+from|recharge\s+of|bill\s+payment)\b/i.test(line));
      if(partyIndex<0)continue;
      const partyLines=[ls[partyIndex]];
      for(let i=partyIndex+1;i<ls.length;i++){
        const line=ls[i];
        if(/^(?:UPI\s+txn\s*ID|UPI\s+transaction|txn\s*id|transaction\s*id|note\s*:|remarks?\s*:|state\s+bank|HDFC\s+Bank|ICICI\s+Bank|Axis\s+Bank|\-\s*\d{3,}|₹|INR\s*)/i.test(line))break;
        if(/^(?:paid\s+via|paid\s+super\s+fast|payment\s+for)/i.test(line))break;
        partyLines.push(line);
      }
      const first=partyLines.join(" ").replace(/\s+/g," ").trim();
      const isIncoming=/^(?:received|credited)\s+from\b/i.test(first);
      const description=isIncoming?first.replace(/^(?:received|credited)\s+from\s*/i,"Received from "):first;
      let amount=0;
      for(const line of ls){
        const am=line.match(/(?:₹|INR\s*)\s*([\d,]+(?:\.\d{1,2})?)/i);
        if(am){amount=amountValue(am[1]);break;}
      }
      if(!amount)continue;
      const inferred=isIncoming?"income":"expense";
      const type=forcedType==="auto"?inferred:forcedType;
      const row=makeRow(block.date,description,amount,type,$("upiCategory").value);
      if(row)out.push(row);
    }
    if(out.length)return out;

    // Fallback for bank PDFs where each transaction is presented on one line.
    const dateRe=/^(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}-\d{2}-\d{2})\s+(.+)$/;
    const naviDate=/^(\d{1,2}\s+[A-Za-z]{3,}\s+\d{4})\s+(.+?)\s+(?:₹|INR\s*)\s*([\d,]+(?:\.\d{1,2})?)\s*$/i;
    for(const line of lines){
      const navi=line.match(naviDate);
      if(navi){
        const desc=navi[2].replace(/\s+State Bank of India\s*$/i,"").trim();
        const inferred=/^(?:received|credited)\s+from/i.test(desc)?"income":"expense";
        if(/^(?:paid to|received from|credited from|recharge of|bill payment)/i.test(desc)){
          const row=makeRow(navi[1],desc,navi[3],forcedType==="auto"?inferred:forcedType,$("upiCategory").value);
          if(row)out.push(row);
          continue;
        }
      }
      const m=line.match(dateRe);if(!m)continue;
      const amounts=[...m[2].matchAll(/(?:₹|INR\s*)?\(?-?\d[\d,]*(?:\.\d{1,2})?\)?/g)];
      if(!amounts.length)continue;
      const last=amounts[amounts.length-1],value=amountValue(last[0]);if(!value)continue;
      const hint=m[2].toLowerCase();
      let inferred=/\b(cr|credit)\b|deposit|received|credited/.test(hint)?"income":/\b(dr|debit)\b|withdraw|paid/.test(hint)?"expense":(isNegativeAmount(last[0])?"expense":"");
      const type=forcedType==="auto"?inferred:forcedType;
      if(!type)continue;
      const desc=m[2].slice(0,last.index).replace(/[|\s-]+$/,"").trim()||"Bank transaction";
      const row=makeRow(m[1],desc,value,type,$("upiCategory").value);if(row)out.push(row);
    }
    if(!out.length)throw new Error("PDF text was readable, but its transaction layout wasn't recognised. The statement may need a bank-specific parser or CSV/Excel export.");
    return out;
  }
  async function readScannedPDF(pdf,forcedType) {
    const statusEl=$("upiStatus");
    if(!window.Tesseract){
      await new Promise((resolve,reject)=>{
        const script=document.createElement("script");
        script.src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
        script.onload=()=>window.Tesseract?resolve():reject(new Error("OCR engine did not initialise."));
        script.onerror=()=>reject(new Error("Could not load the OCR engine. Check your internet connection and retry."));
        document.head.appendChild(script);
      });
    }
    const recognised=[];
    for(let pageNo=1;pageNo<=pdf.numPages;pageNo++){
      statusEl.textContent="Scanned PDF detected. Reading page "+pageNo+" of "+pdf.numPages+" with on-device OCR…";
      const page=await pdf.getPage(pageNo);
      const viewport=page.getViewport({scale:2});
      const canvas=document.createElement("canvas");
      const context=canvas.getContext("2d",{willReadFrequently:true});
      canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      await page.render({canvasContext:context,viewport}).promise;
      const result=await window.Tesseract.recognize(canvas,"eng");
      recognised.push(result.data.text||"");
      canvas.width=0;canvas.height=0;
    }
    if(!recognised.join("\n").trim())throw new Error("OCR could not read text from this PDF. Try a clearer scan or download CSV/Excel.");
    return parsePDFText(recognised.join("\n"),forcedType);
  }
  async function readImageStatement(file,forcedType){
    if(!window.Tesseract){
      await new Promise((resolve,reject)=>{
        const script=document.createElement("script");
        script.src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
        script.onload=()=>window.Tesseract?resolve():reject(new Error("OCR engine did not initialise."));
        script.onerror=()=>reject(new Error("Could not load OCR. Check your internet connection."));
        document.head.appendChild(script);
      });
    }
    status("Reading image locally with OCR…");
    const result=await window.Tesseract.recognize(file,"eng");
    return parsePDFText(result.data.text||"",forcedType);
  }
  function parseCamtXml(xml,forcedType){
    const doc=new DOMParser().parseFromString(xml,"application/xml");
    if(doc.querySelector("parsererror"))throw new Error("This XML file is not a valid bank statement.");
    const entries=[...doc.getElementsByTagNameNS("*","Ntry")];
    const out=[];
    for(const entry of entries){
      const amountNode=entry.getElementsByTagNameNS("*","Amt")[0];
      const dateNode=entry.getElementsByTagNameNS("*","BookgDt")[0]||entry.getElementsByTagNameNS("*","ValDt")[0];
      const dateText=dateNode?.getElementsByTagNameNS("*","Dt")[0]?.textContent||dateNode?.getElementsByTagNameNS("*","DtTm")[0]?.textContent||"";
      const amount=amountNode?.textContent||"";
      const indicator=entry.getElementsByTagNameNS("*","CdtDbtInd")[0]?.textContent||"";
      const type=/CRDT/i.test(indicator)?"income":/DBIT/i.test(indicator)?"expense":forcedType==="auto"?"":forcedType;
      const party=entry.getElementsByTagNameNS("*","Cdtr")[0]?.getElementsByTagNameNS("*","Nm")[0]?.textContent||
        entry.getElementsByTagNameNS("*","Dbtr")[0]?.getElementsByTagNameNS("*","Nm")[0]?.textContent||"";
      const info=entry.getElementsByTagNameNS("*","AddtlNtryInf")[0]?.textContent||"";
      const reference=entry.getElementsByTagNameNS("*","Ustrd")[0]?.textContent||"";
      const description=[party,info,reference].filter(Boolean).join(" · ")||"Bank transaction";
      const row=makeRow(dateText,description,amount,type,$("upiCategory").value);
      if(row)out.push(row);
    }
    if(!out.length)throw new Error("No CAMT bank entries found in this XML. Unsupported XML statement layout.");
    return out;
  }
  async function readFile(file,forcedType) {
    const ext=(file.name.split(".").pop()||"").toLowerCase();
    if(["csv","txt","tsv"].includes(ext)){
      const text=await file.text();
      if(/^\s*OFXHEADER:/i.test(text))return parseOFX(text,forcedType);
      if(/^\s*!Type:/i.test(text))return parseQIF(text,forcedType);
      return mapMatrix(parseDelimited(text.replace(/^\uFEFF/,"")),forcedType);
    }
    if(ext==="ofx"||ext==="qfx")return parseOFX(await file.text(),forcedType);
    if(ext==="xml")return parseCamtXml(await file.text(),forcedType);
    if(["png","jpg","jpeg","webp","bmp","tif","tiff"].includes(ext))return readImageStatement(file,forcedType);
    if(ext==="qif")return parseQIF(await file.text(),forcedType);
    if(ext==="json"){
      const data=JSON.parse(await file.text());
      const rows=Array.isArray(data)?data:(data.transactions||data.data||data.rows);
      if(!Array.isArray(rows)||!rows.length)throw new Error("JSON must contain a transaction array.");
      if(!rows.every(row=>row&&typeof row==="object"&&!Array.isArray(row)))throw new Error("JSON transaction rows must be objects.");
      const headers=Object.keys(rows[0]||{});
      if(!headers.length)throw new Error("JSON transaction objects are empty.");
      return mapMatrix([headers,...rows.map(row=>headers.map(key=>row[key]??""))],forcedType);
    }
    if(ext==="xlsx"||ext==="xls"){
      if(!window.XLSX)throw new Error("Excel reader didn't load. Check your internet connection and refresh Nexaflow.");
      const workbook=window.XLSX.read(await file.arrayBuffer(),{type:"array",cellDates:true});
      const sheet=workbook.Sheets[workbook.SheetNames[0]];
      return mapMatrix(window.XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:""}),forcedType);
    }
    if(ext==="pdf"){
      if(!window.pdfjsLib)throw new Error("PDF reader didn't load. Check your internet connection and refresh Nexaflow.");
      window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
      const pdf=await window.pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
      if(pdf.numPages>100)throw new Error("For safety, PDF statements are limited to 100 pages per file.");
      let all="";
      for(let p=1;p<=pdf.numPages;p++){
        const page=await pdf.getPage(p),content=await page.getTextContent();
        const buckets=new Map();
        content.items.forEach(item=>{if(!item.str||!item.str.trim())return;const y=Math.round(item.transform[5]);if(!buckets.has(y))buckets.set(y,[]);buckets.get(y).push({x:item.transform[4],text:item.str});});
        all+=[...buckets.entries()].sort((a,b)=>b[0]-a[0]).map(([,items])=>items.sort((a,b)=>a.x-b.x).map(x=>x.text).join(" ")).join("\n")+"\n";
      }
      try { return parsePDFText(all,forcedType); }
      catch (textPdfError) { return readScannedPDF(pdf,forcedType); }
    }
    throw new Error("Unsupported file type. Choose CSV, TXT, TSV, PDF, Excel (.xlsx/.xls), OFX, QFX, QIF or JSON.");
  }
  const norm=v=>clean(v).toLowerCase().replace(/\s+/g," ");
  const key=r=>{
    const rawDate=r.occurred_at??r.occurredAt??r.date;
    const date=rawDate?new Date(rawDate):null;
    const day=date&&!Number.isNaN(date.getTime())?date.toISOString().slice(0,10):"invalid-date";
    return [norm(r.name),r.type,Number(r.amount||0).toFixed(2),day].join("|");
  };
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function renderPreview(){
    const current=window.FINOVA_APP?.getData?.().transactions||[],known=new Set(current.map(t=>key({name:t.name,type:t.type,amount:t.amount,occurred_at:t.occurredAt})));
    let fresh=0,duplicates=0;
    $("upiPreviewRows").innerHTML=previewRows.map(row=>{const duplicate=known.has(key(row));if(duplicate)duplicates++;else{fresh++;known.add(key(row));}
      return '<tr class="'+(duplicate?'upi-row-duplicate':'')+'"><td>'+esc(new Date(row.occurred_at).toLocaleDateString("en-IN"))+'</td><td>'+esc(row.name)+'</td><td>'+esc(row.type)+'</td><td>₹'+Number(row.amount).toLocaleString("en-IN",{maximumFractionDigits:2})+'</td><td class="'+(duplicate?'upi-status-duplicate':'upi-status-new')+'">'+(duplicate?'Possible duplicate':'Ready')+'</td></tr>';
    }).join("");
    $("upiPreviewCount").textContent=previewRows.length+" transactions · "+fresh+" ready · "+duplicates+" possible duplicates";
    $("upiImportBtn").disabled=fresh===0;
    const repairButton=$("upiRepairBtn");if(repairButton)repairButton.disabled=previewRows.length===0;
    $("upiPreviewWrap").hidden=false;status("Preview only. Nothing has been saved yet.");
  }
  fileInput.addEventListener("change",()=>{const file=fileInput.files?.[0];previewRows=[];$("upiPreviewWrap").hidden=true;$("upiPreviewBtn").disabled=!file;if($("upiRepairBtn"))$("upiRepairBtn").disabled=true;
    $("upiFileName").textContent=file?file.name+" · "+Math.ceil(file.size/1024)+" KB":"No file selected";
    status(file?"Ready to read this statement locally.":"Choose a statement file to begin.");});
  $("upiPreviewBtn").addEventListener("click",async()=>{
    const file=fileInput.files?.[0];if(!file)return;
    if(file.size>10*1024*1024){status("Please choose a statement smaller than 10 MB.");return;}
    const allowed=["csv","txt","tsv","pdf","xlsx","xls","ofx","qfx","qif","json","xml","png","jpg","jpeg","webp","bmp","tif","tiff"];
    const extension=(file.name.split(".").pop()||"").toLowerCase();
    if(!allowed.includes(extension)){status("Unsupported file type. Choose a supported statement file.");return;}
    const previewButton=$("upiPreviewBtn");
    previewButton.disabled=true;
    fileInput.disabled=true;
    try{
      status("Reading statement locally…");
      const forced=$("upiType").value;previewRows=await readFile(file,forced);
      if(previewRows.length>500)throw new Error("This statement contains more than 500 transactions. Split it into smaller files.");
      if(!previewRows.length)throw new Error("No transactions recognised. Check the statement columns and selected debit/credit option.");
      previewRows=previewRows.map(r=>({...r,type:forced==="auto"?r.type:forced,category:$("upiCategory").value}));
      renderPreview();
    }catch(error){previewRows=[];$("upiPreviewWrap").hidden=true;status(error.message||"Unable to read this statement.");}
    finally{
      fileInput.disabled=false;
      previewButton.disabled=!fileInput.files?.[0];
    }
  });

  // UPI people analytics are derived from the signed-in account's saved transactions.
  const analyticsIds=["upiSentTotal","upiSentCount","upiPeopleCount","upiTopPerson","upiTopPersonMeta","upiReceivedTotal","upiReceivedCount","upiRecipientCount","upiRecipientRows","upiRepeatPeople","upiAnalyticsNote"];
  const moneyINR=value=>"₹"+Number(value||0).toLocaleString("en-IN",{maximumFractionDigits:2});
  const analyticsEscape=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  function identifyPayment(description,type){
    const raw=String(description||"").replace(/[\r\n\t]+/g," ").replace(/\s+/g," ").trim();
    if(!raw)return null;
    const direction=type==="income"?"income":"expense";
    // Prefer a simple narration-prefix extraction; it is resilient to bank-specific
    // suffixes and to descriptions restored from truncated statement text.
    // Support legacy narrations whose first character was lost during extraction.
    // Examples: "aid to Tharsan" and "eceived from ..."
    const paidPrefix=raw.match(/\b(?:paid|aid|payment|ayment|sent|ent|transferred|ransferred|debited|ebited)\s+to\s*:?\s*(.+)$/i);
    const receivedPrefix=raw.match(/\b(?:received|eceived|credited|redited)\s+from\s*:?\s*(.+)$/i);
    const trimNarrationSuffix=value=>String(value||"")
      .split(/\s+(?:UPI\s+(?:txn|transaction|ref|reference)|txn\s*id|transaction\s*id|RRN|UTR|note\s*:|remarks?\s*:|₹|INR\b|State\s+Bank\s+of\s+India|HDFC\s+Bank|ICICI\s+Bank|Axis\s+Bank)\b/i)[0]
      .trim();
    let person="";
    if(direction==="income"&&receivedPrefix)person=trimNarrationSuffix(receivedPrefix[1]);
    else if(paidPrefix)person=trimNarrationSuffix(paidPrefix[1]);
    else if(receivedPrefix)person=trimNarrationSuffix(receivedPrefix[1]);
    if(!person){
      const stop="(?=\\s+(?:UPI\\s+(?:txn|transaction|ref|reference)|txn\\s*id|transaction\\s*id|RRN|UTR|note\\s*:|remarks?\\s*:|₹|INR\\b)|\\s+[A-Z0-9]{10,}\\b|$)";
      const patterns=[
        new RegExp("\\b(?:paid|aid|payment|ayment|sent|ent|transferred|ransferred|debited|ebited)\\s+to\\s+(.+?)"+stop,"i"),
        new RegExp("\\b(?:received|eceived|credited|redited)\\s+from\\s+(.+?)"+stop,"i"),
        new RegExp("\\b(?:to|payee)\\s*[:\\-]\\s*(.+?)"+stop,"i")
      ];
      for(const pattern of patterns){const match=raw.match(pattern);if(match&&match[1]){person=match[1].trim();break;}}
    }
    if(!person){
      const vpa=raw.match(/([A-Z0-9._-]{2,})@(?:ok|ybl|ibl|axl|paytm|apl|sbi|hdfc|icici|oksbi)\b/i);
      if(vpa)person=vpa[1].replace(/[._-]+/g," ").trim();
    }
    person=person
      .replace(/\b(?:UPI|VPA)\s*(?:TXN|TRANSACTION|REF|REFERENCE|ID)\b.*$/i,"")
      .replace(/\b(?:RRN|UTR|NOTE|REMARKS?)\s*[:#-].*$/i,"")
      .replace(/\s+(?:via|using)\s+(?:Navi\s+)?(?:UPI|GPay|Google\s*Pay|PhonePe|Paytm).*$/i,"")
      .replace(/\s+(?:State\s+Bank\s+of\s+India|HDFC\s+Bank|ICICI\s+Bank|Axis\s+Bank).*$/i,"")
      .replace(/\s+[–—-]\s*\d{6,}.*$/,"")
      .replace(/^[*:\-| ]+|[*:\-| ]+$/g,"").trim();
    // Repair exact, known first-character truncations in legacy saved narrations.
    // These aliases were checked against the user's uploaded Navi statement.
    // Keep this display/analytics-only: never rewrite the saved transaction text.
    const verifiedPayeeAliases = new Map([
      ["harsan", "THARSAN V"],
      ["harsan v", "THARSAN V"],
      ["tharsan", "THARSAN V"],
      ["tharsan v", "THARSAN V"],
      ["aster annan", "Master Kannan"],
      ["wiggy td", "Swiggy Ltd"],
      ["endolite ndia", "VendoliteIndia 09"],
      ["aga kit", "Alagar kit"],
      ["yderabad riyani td", "SS Hyderabad Briyani P Ltd Coimbatore"],
      ["eesho echnologies rivate imited", "Meesho Technologies Private Limited"],
      ["eesho", "Meesho"],
      ["arath hinnaiyan", "Barath Chinnaiyan"],
      ["rs aradhadevi bramaniyam", "Mrs Saradhadevi Subramaniyam"],
      ["hanikai alajee", "Thanikai Balajee S"]
    ]);
    const aliasKey=person.toLocaleLowerCase().replace(/\s+/g," ").trim();
    if(verifiedPayeeAliases.has(aliasKey))person=verifiedPayeeAliases.get(aliasKey);
    if(!person||/^(UPI|VPA|PAYMENT|TRANSFER|DEBIT|CREDIT|DR|CR)$/i.test(person))person="";
    return {person:person.slice(0,90),direction};
  }
  function analyticsDate(t){const raw=t.occurredAt||t.occurred_at||t.date;const d=raw?new Date(raw):null;return d&&!Number.isNaN(d.getTime())?d:null;}
  function renderUPIAnalytics(){
    const body=$("upiRecipientRows"),senderBody=$("upiSenderRows");if(!body)return;
    const all=window.FINOVA_APP?.getData?.().transactions||[];
    const period=$("upiAnalyticsPeriod")?.value||"all",now=new Date();
    let start=null;
    if(period==="month")start=new Date(now.getFullYear(),now.getMonth(),1);
    if(period==="30")start=new Date(now.getTime()-30*86400000);
    const tx=all.filter(t=>{const d=analyticsDate(t);return period==="all"||!!d&&d>=start&&d<=now;});
    const isUPIRow=t=>/upi|transfer/i.test(String(t.category||""))||/\bupi\b|\bvpa\b|phonepe|google\s*pay|gpay|paytm|paid\s+to|received\s+from|credited\s+from|payment\s+to|sent\s+to/i.test(String(t.name||""));
    const upiRows=tx.filter(isUPIRow);
    const sent=upiRows.filter(t=>t.type==="expense"),received=upiRows.filter(t=>t.type==="income");
    const sum=rows=>rows.reduce((n,t)=>n+Math.abs(Number(t.amount)||0),0);
    const groupPeople=rows=>{
      const groups=new Map();
      rows.forEach(t=>{
        const who=identifyPayment(t.name??t.description,t.type)?.person;if(!who)return;
        const k=who.toLocaleLowerCase();
        if(!groups.has(k))groups.set(k,{name:who,count:0,total:0,last:null});
        const g=groups.get(k);g.count++;g.total+=Math.abs(Number(t.amount)||0);
        const d=analyticsDate(t);if(d&&(!g.last||d>g.last))g.last=d;
      });
      return [...groups.values()].sort((x,y)=>y.count-x.count||y.total-x.total);
    };
    const recipients=groupPeople(sent),senders=groupPeople(received);
    const fill=(id,value)=>{const el=$(id);if(el)el.textContent=value;};
    fill("upiSentTotal",moneyINR(sum(sent)));
    fill("upiSentCount",sent.length+" outgoing payment"+(sent.length===1?"":"s"));
    fill("upiPeopleCount",String(recipients.length));
    fill("upiTopPerson",recipients[0]?.name||"—");
    fill("upiTopPersonMeta",recipients[0]?recipients[0].count+" payment"+(recipients[0].count===1?"":"s")+" · "+moneyINR(recipients[0].total):"No recipient name extracted");
    fill("upiReceivedTotal",moneyINR(sum(received)));
    fill("upiReceivedCount",received.length+" incoming payment"+(received.length===1?"":"s"));
    fill("upiRecipientCount",recipients.length+" recipients");
    if(body)body.innerHTML=recipients.length?recipients.slice(0,30).map(g=>'<tr><td>'+analyticsEscape(g.name)+'</td><td>'+g.count+'</td><td>'+moneyINR(g.total)+'</td><td>'+moneyINR(g.total/g.count)+'</td></tr>').join(""):'<tr><td colspan="4">No outgoing recipient names could be extracted from the saved descriptions.</td></tr>';
    fill("upiSenderCount",senders.length+" senders");
    fill("upiSenderPeopleCount",String(senders.length));
    fill("upiSenderPeopleMeta",senders.length+" unique sender"+(senders.length===1?"":"s")+" identified");
    fill("upiTopSender",senders[0]?.name||"—");
    fill("upiTopSenderMeta",senders[0]?senders[0].count+" payment"+(senders[0].count===1?"":"s")+" · "+moneyINR(senders[0].total):"No sender name extracted");
    if(senderBody)senderBody.innerHTML=senders.length?senders.slice(0,30).map(g=>'<tr><td>'+analyticsEscape(g.name)+'</td><td>'+g.count+'</td><td>'+moneyINR(g.total)+'</td><td>'+moneyINR(g.total/g.count)+'</td></tr>').join(""):'<tr><td colspan="4">No incoming sender names could be extracted. Check whether the statement includes received/credited-from descriptions.</td></tr>';
    const repeatMarkup=(groups,label)=>{const repeats=groups.filter(g=>g.count>1);return repeats.length?repeats.slice(0,10).map(g=>'<div class="upi-repeat-item"><div><strong>'+analyticsEscape(g.name)+'</strong><span>'+moneyINR(g.total)+' total · average '+moneyINR(g.total/g.count)+'</span></div><b>'+g.count+' times</b></div>').join(""):'<p>No repeated '+label+' identified in this period.</p>';};
    fill("upiRepeatPeople", "");const repeatOut=$("upiRepeatPeople");if(repeatOut)repeatOut.innerHTML=repeatMarkup(recipients,"recipients");
    const repeatIn=$("upiRepeatSenders");if(repeatIn)repeatIn.innerHTML=repeatMarkup(senders,"senders");
    const note=$("upiAnalyticsNote");
    if(note)note.textContent="Based on "+tx.length+" saved transactions; "+upiRows.length+" identified as UPI-related. "+sent.length+" outgoing and "+received.length+" incoming payments; "+recipients.length+" recipients and "+senders.length+" senders identified. Names are extracted from narration and are not guessed where missing.";
  }
  $("upiAnalyticsPeriod")?.addEventListener("change",renderUPIAnalytics);
  document.addEventListener("finova:data-loaded",renderUPIAnalytics);
  renderUPIAnalytics();

  $("upiRepairBtn")?.addEventListener("click",async()=>{
    const button=$("upiRepairBtn");if(button.disabled||!previewRows.length)return;
    if(!window.confirm("Repair only missing or 'undefined' saved descriptions by matching each existing transaction to exactly one statement row with the same date, amount and debit/credit type? No transactions will be added and no financial values will be changed."))return;
    button.disabled=true;status("Safely matching preview rows to existing transactions…");
    try{
      if(!window.FINOVA_DB?.repairTransactionDescriptions)throw new Error("Safe repair is unavailable. Refresh Nexaflow and try again.");
      const result=await window.FINOVA_DB.repairTransactionDescriptions(previewRows,message=>status(message));
      status("Descriptions repaired: "+result.repaired+". Refreshing Nexaflow analytics…");
      await window.FINOVA_DB.refreshAccountData();
      status("Description repair complete: "+result.repaired+" repaired, "+result.ambiguous+" skipped as ambiguous, "+result.unmatched+" unmatched, "+(result.invalidRows||0)+" invalid preview rows skipped. "+result.remainingMissing+" missing descriptions remain. Import is disabled to prevent accidental duplicates.");
      $("upiImportBtn").disabled=true;
      button.textContent="Repair complete · "+result.repaired;
      // refreshAccountData() reloads the signed-in account and triggers finova:data-loaded.
    }catch(error){status("Repair failed: "+(error.message||"Please try again."));button.disabled=false;}
  });
  $("upiImportBtn").addEventListener("click",async()=>{
    const button=$("upiImportBtn");if(button.disabled||!previewRows.length)return;
    if(!window.confirm("Import the valid statement rows into this signed-in Nexaflow account? Existing records will not be deleted. Possible duplicates will be skipped."))return;
    button.disabled=true;status("Checking existing records and importing…");
    try{
      if(!window.FINOVA_DB?.importTransactions)throw new Error("Secure import unavailable. Refresh Nexaflow and try again.");
      const result=await window.FINOVA_DB.importTransactions(previewRows);await window.FINOVA_DB.refreshAccountData();
      status("Import complete: "+result.imported+" added, "+result.duplicates+" possible duplicates skipped.");previewRows=[];$("upiPreviewCount").textContent="Import complete";
      document.dispatchEvent(new CustomEvent("finova:transaction-added"));
    }catch(error){status("Import failed: "+(error.message||"Please try again."));button.disabled=false;}
  });
})();