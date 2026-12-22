/* NexaFlow account analytics — derived only from the signed-in account's loaded transactions. */
(() => {
  "use strict";
  const money = value => "₹" + Number(value || 0).toLocaleString("en-IN",{maximumFractionDigits:0});
  const palette = ["#c9a45e","#43a77b","#7d8fe8","#d18b58","#a47bd1","#4b9eb5","#c66f83","#8b9b68"];
  const dateKey = date => [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
  const localDate = value => {
    if(!value)return null;
    const raw=String(value);
    const match=raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const date=match?new Date(Number(match[1]),Number(match[2])-1,Number(match[3])):new Date(value);
    return Number.isNaN(date.getTime())?null:date;
  };
  const getData = () => window.FINOVA_APP?.getData?.() || {};
  function createTrendSvg(labels,income,expenses,description){
    const ns="http://www.w3.org/2000/svg",width=640,height=250,left=58,right=18,top=18,bottom=42,plotWidth=width-left-right,plotHeight=height-top-bottom;
    const max=Math.max(1,...income,...expenses)*1.16;
    const x=index=>left+(labels.length===1?plotWidth/2:index*plotWidth/(labels.length-1));
    const y=value=>top+plotHeight-(value/max)*plotHeight;
    const svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox",`0 0 ${width} ${height}`);svg.setAttribute("role","img");svg.setAttribute("aria-label",description);svg.classList.add("analytics-line-svg");
    const add=(tag,attrs,parent=svg)=>{const el=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([key,value])=>el.setAttribute(key,String(value)));parent.append(el);return el;};
    for(let tick=0;tick<=4;tick++){
      const value=max*tick/4,yy=y(value);
      add("line",{x1:left,y1:yy,x2:width-right,y2:yy,class:"analytics-gridline"});
      const label=add("text",{x:left-9,y:yy+4,"text-anchor":"end",class:"analytics-axis-label"});
      label.textContent=value>=1000?"₹"+(value/1000).toFixed(0)+"k":"₹"+Math.round(value);
    }
    labels.forEach((label,index)=>{
      const text=add("text",{x:x(index),y:height-12,"text-anchor":"middle",class:"analytics-axis-label"});
      text.textContent=label;
    });
    [[income,"income","Income"],[expenses,"expense","Expenses"]].forEach(([values,type,name])=>{
      const points=values.map((value,index)=>x(index)+","+y(value)).join(" ");
      add("polyline",{points,fill:"none",class:"analytics-trend-line "+type});
      values.forEach((value,index)=>{
        const circle=add("circle",{cx:x(index),cy:y(value),r:4.5,class:"analytics-trend-point "+type,tabindex:"0"});
        const title=document.createElementNS(ns,"title");title.textContent=name+": "+money(value);circle.append(title);
      });
    });
    return svg;
  }
  function createMonthlyBarSvg(labels,income,expenses){
    const ns="http://www.w3.org/2000/svg",width=720,height=292,left=66,right=18,top=22,bottom=48;
    const plotWidth=width-left-right,plotHeight=height-top-bottom,maxValue=Math.max(1000,...income,...expenses);
    const scale=Math.pow(10,Math.floor(Math.log10(maxValue))),step=scale/2;
    const ceiling=Math.ceil(maxValue*1.12/step)*step;
    const y=value=>top+plotHeight-(value/ceiling)*plotHeight;
    const svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox",`0 0 ${width} ${height}`);svg.setAttribute("role","img");svg.setAttribute("aria-label","Grouped monthly bar chart comparing income and expenses for the last six months");svg.classList.add("analytics-monthly-svg");
    const add=(tag,attrs,parent=svg)=>{const el=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([key,value])=>el.setAttribute(key,String(value)));parent.append(el);return el;};
    const defs=add("defs",{});
    [["incomeGradient","#55b88a","#328b66"],["expenseGradient","#e2ad72","#c27b48"]].forEach(([id,from,to])=>{const gradient=add("linearGradient",{id,x1:"0",y1:"0",x2:"0",y2:"1"},defs);add("stop",{offset:"0%","stop-color":from},gradient);add("stop",{offset:"100%","stop-color":to},gradient);});
    for(let tick=0;tick<=4;tick++){
      const value=ceiling*tick/4,yy=y(value);
      add("line",{x1:left,y1:yy,x2:width-right,y2:yy,class:"analytics-gridline"});
      const label=add("text",{x:left-11,y:yy+4,"text-anchor":"end",class:"analytics-axis-label"});
      label.textContent=value>=1000?"₹"+(value/1000).toFixed(value%1000?1:0)+"k":"₹"+Math.round(value);
    }
    const groupWidth=plotWidth/labels.length,barWidth=Math.min(25,groupWidth*.25),gap=7;
    labels.forEach((label,index)=>{
      const center=left+groupWidth*(index+.5);
      [[income[index],"incomeGradient","Income"],[expenses[index],"expenseGradient","Expenses"]].forEach(([value,fill,name],series)=>{
        const barHeight=Math.max(0,(value/ceiling)*plotHeight),x=center+(series===0?-barWidth-gap/2:gap/2);
        const rect=add("rect",{x,y:y(value),width:barWidth,height:Math.max(0,top+plotHeight-y(value)),rx:5,fill:"url(#"+fill+")",class:"analytics-monthly-bar"});
        const title=document.createElementNS(ns,"title");title.textContent=label+" · "+name+": "+money(value);rect.append(title);
      });
      const monthLabel=add("text",{x:center,y:height-16,"text-anchor":"middle",class:"analytics-axis-label"});
      monthLabel.textContent=label;
    });
    return svg;
  }
  const latestCharts={};
  function openFullChart(key){
    const chart=latestCharts[key],dialog=document.getElementById("analyticsChartDialog"),detail=document.getElementById("analyticsChartDetail");
    if(!chart||!dialog||!detail)return;
    detail.replaceChildren();
    const source=document.getElementById(key==="monthly"?"monthlyCategoryChart":"weeklyAnalysisChart")?.querySelector("svg");
    if(source){
      const expanded=source.cloneNode(true);
      expanded.setAttribute("role","img");
      expanded.style.width="100%";expanded.style.height="auto";expanded.style.maxHeight="none";
      detail.append(expanded);
    }
    const table=document.createElement("table");table.className="analytics-detail-table";
    const head=document.createElement("thead"),headRow=document.createElement("tr");
    ["Period","Income","Expenses","Net"].forEach(label=>{const th=document.createElement("th");th.textContent=label;headRow.append(th);});
    head.append(headRow);table.append(head);
    const body=document.createElement("tbody");
    chart.labels.forEach((label,index)=>{
      const row=document.createElement("tr");
      [label,money(chart.income[index]),money(chart.expenses[index]),money(chart.income[index]-chart.expenses[index])].forEach(value=>{const cell=document.createElement("td");cell.textContent=value;row.append(cell);});
      body.append(row);
    });
    table.append(body);detail.append(table);
    document.getElementById("analyticsChartDialogTitle").textContent=chart.title;
    if(dialog.showModal)dialog.showModal();else dialog.setAttribute("open","");
  }
  let monthlyRange=6;
  function renderMonthlyChart(transactions){
    const root=document.getElementById("monthlyCategoryChart");if(!root)return;
    const now=new Date();
    const months=Array.from({length:monthlyRange},(_,i)=>{const date=new Date(now.getFullYear(),now.getMonth()-(monthlyRange-1)+i,1);return {date,income:0,expense:0};});
    const map=new Map(months.map(m=>[m.date.getFullYear()+"-"+m.date.getMonth(),m]));
    transactions.forEach(item=>{
      const date=localDate(item.occurredAt||item.date);if(!date)return;
      const m=map.get(date.getFullYear()+"-"+date.getMonth());if(!m)return;
      const amount=Number(item.amount)||0;
      if(item.type==="income"||item.type==="credit")m.income+=amount;
      else if(item.type==="expense"||item.type==="debit")m.expense+=amount;
    });
    root.replaceChildren();
    const labels=months.map(m=>m.date.toLocaleDateString("en-IN",{month:"short"})),income=months.map(m=>m.income),expenses=months.map(m=>m.expense);
    latestCharts.monthly={title:(monthlyRange===12?"Twelve-month":"Six-month")+" income vs expenses",labels,income,expenses};
    root.append(createMonthlyBarSvg(labels,income,expenses));
    const totals=document.createElement("div");totals.className="monthly-totals";
    [["Income",months.reduce((s,m)=>s+m.income,0),"income"],["Expenses",months.reduce((s,m)=>s+m.expense,0),"expense"]].forEach(([label,value,type])=>{
      const item=document.createElement("div");item.className="monthly-total "+type;
      const name=document.createElement("span");name.textContent=label;
      const amount=document.createElement("strong");amount.textContent=money(value);item.append(name,amount);totals.append(item);
    });
    root.append(totals);
  }
  function renderWeeklyChart(transactions){
    const root=document.getElementById("weeklyAnalysisChart");if(!root)return;
    const today=new Date();today.setHours(0,0,0,0);
    const days=Array.from({length:7},(_,index)=>{const date=new Date(today);date.setDate(today.getDate()-6+index);return {date,key:dateKey(date),income:0,expense:0};});
    const byDay=new Map(days.map(day=>[day.key,day]));
    transactions.forEach(item=>{
      const date=localDate(item.occurredAt||item.date);if(!date)return;
      const day=byDay.get(dateKey(date));if(!day)return;
      if(item.type==="income"||item.type==="credit")day.income+=Number(item.amount||0);
      else if(item.type==="expense"||item.type==="debit")day.expense+=Number(item.amount||0);
    });
    root.replaceChildren();
    const labels=days.map(day=>day.date.toLocaleDateString("en-IN",{weekday:"short"})),income=days.map(day=>day.income),expenses=days.map(day=>day.expense);
    latestCharts.weekly={title:"Daily income and expenses · last seven days",labels,income,expenses};
    root.append(createTrendSvg(labels,income,expenses,"Daily income and expenses"));
  }
  function renderSpendingInsights(transactions){
    const now=new Date(),year=now.getFullYear(),month=now.getMonth();
    const monthItems=transactions.filter(item=>{
      const date=localDate(item.occurredAt||item.date);
      return date&&date.getFullYear()===year&&date.getMonth()===month;
    });
    const expenses=monthItems.filter(item=>item.type==="expense"||item.type==="debit");
    const income=monthItems.filter(item=>item.type==="income"||item.type==="credit");
    const groups=new Map();
    expenses.forEach(item=>{
      const name=String(item.category||"Uncategorised").trim()||"Uncategorised";
      groups.set(name,(groups.get(name)||0)+Math.max(0,Number(item.amount)||0));
    });
    const ranked=Array.from(groups,([name,total])=>({name,total})).sort((x,y)=>y.total-x.total);
    const total=ranked.reduce((sum,item)=>sum+item.total,0);
    const daysElapsed=Math.max(1,now.getDate());
    const top=ranked[0];
    const setText=(id,value)=>{const node=document.getElementById(id);if(node)node.textContent=value;};
    setText("overviewTopCategory",top?top.name:"—");
    setText("overviewTopCategoryAmount",top?money(top.total)+" · "+(total?Math.round(top.total/total*100):0)+"% of spending":"No expense records this month");
    setText("overviewDailyAverage",money(total/daysElapsed));
    setText("overviewTransactionCount",String(monthItems.length));
    setText("overviewTransactionMix",income.length+" income · "+expenses.length+" expense");
    setText("overviewCategoryTotal",money(total)+" spent");
    const list=document.getElementById("overviewCategoryList"),empty=document.getElementById("overviewCategoryEmpty");
    if(!list)return;
    list.replaceChildren();
    if(!ranked.length){if(empty)empty.hidden=false;return;}
    if(empty)empty.hidden=true;
    const max=ranked[0].total||1;
    ranked.forEach(item=>{
      const row=document.createElement("div");row.className="financial-category-row";
      const topLine=document.createElement("div");topLine.className="financial-category-row-top";
      const name=document.createElement("span");name.textContent=item.name;
      const amount=document.createElement("strong");amount.textContent=money(item.total);
      topLine.append(name,amount);
      const track=document.createElement("div");track.className="financial-category-track";
      const fill=document.createElement("span");fill.className="financial-category-fill";fill.style.width=Math.max(2,item.total/max*100)+"%";track.append(fill);
      const share=document.createElement("small");share.textContent=(total?Math.round(item.total/total*100):0)+"% of monthly expenses";
      row.append(topLine,track,share);list.append(row);
    });
  }

  function renderGoalAndRecurring(transactions){
    const data=getData(),goal=data.goal||data.savingsGoal||null;
    const saved=Number(goal?.saved??goal?.currentAmount),target=Number(goal?.target??goal?.targetAmount);
    const hasGoal=goal&&Number.isFinite(saved)&&Number.isFinite(target)&&target>0;
    const progress=hasGoal?Math.max(0,Math.min(100,saved/target*100)):0;
    const goalText=document.getElementById("overviewSavingsProgress"),goalDetail=document.getElementById("overviewSavingsDetail"),bar=document.getElementById("overviewSavingsBar");
    if(goalText)goalText.textContent=hasGoal?progress.toFixed(1)+"%":"No goal set";
    if(goalDetail)goalDetail.textContent=hasGoal?money(saved)+" saved of "+money(target)+" · "+money(Math.max(0,target-saved))+" to go":"Create a savings goal to track progress.";
    if(bar)bar.style.width=progress+"%";
    const groups=new Map();
    transactions.filter(t=>(t.type==="expense"||t.type==="debit")&&Number(t.amount)>0).forEach(t=>{
      const key=String(t.name||t.description||t.merchant||t.category||"Expense").trim().toLowerCase();
      if(!key)return;
      const date=localDate(t.occurredAt||t.date);if(!date)return;
      const entry=groups.get(key)||{name:String(t.name||t.description||t.merchant||t.category||"Expense").trim(),dates:[],amounts:[]};
      entry.dates.push(date);entry.amounts.push(Number(t.amount));groups.set(key,entry);
    });
    const recurring=[];
    groups.forEach(item=>{
      if(item.dates.length<3)return;
      const sorted=item.dates.slice().sort((x,y)=>x-y),gaps=[];
      for(let i=1;i<sorted.length;i++)gaps.push((sorted[i]-sorted[i-1])/86400000);
      const nearMonthly=gaps.filter(g=>g>=25&&g<=35).length;
      const nearWeekly=gaps.filter(g=>g>=6&&g<=8).length;
      const pattern=nearMonthly>=1?"Monthly":nearWeekly>=1?"Weekly":null;
      if(!pattern)return;
      const average=item.amounts.reduce((sum,n)=>sum+n,0)/item.amounts.length;
      recurring.push({name:item.name,pattern,average,observations:item.dates.length,monthly:pattern==="Weekly"?average*4.33:average});
    });
    recurring.sort((x,y)=>y.monthly-x.monthly);
    const total=recurring.reduce((sum,item)=>sum+item.monthly,0);
    const count=document.getElementById("overviewRecurringCount"),amount=document.getElementById("overviewRecurringTotal"),detail=document.getElementById("overviewRecurringDetail"),list=document.getElementById("overviewRecurringList"),empty=document.getElementById("overviewRecurringEmpty");
    if(count)count.textContent=String(recurring.length);
    if(amount)amount.textContent=money(total);
    if(detail)detail.textContent=recurring.length?"Possible patterns · "+recurring.reduce((n,x)=>n+x.observations,0)+" matching records":"No repeated pattern detected yet";
    if(list){list.replaceChildren();recurring.forEach(item=>{
      const row=document.createElement("div");row.className="financial-category-row";
      const top=document.createElement("div");top.className="financial-category-row-top";
      const name=document.createElement("span");name.textContent=item.name+" · "+item.pattern;
      const value=document.createElement("strong");value.textContent=money(item.monthly)+"/mo est.";
      top.append(name,value);
      const note=document.createElement("small");note.textContent=item.observations+" recorded payments · estimated from transaction history";
      row.append(top,note);list.append(row);
    });}
    if(empty)empty.hidden=recurring.length>0;
  }
  async function exportCsv(){
    const tx=getData().transactions||[],rows=[["Date","Description","Category","Type","Amount"]];
    tx.forEach(t=>rows.push([t.occurredAt||t.date||"",t.name||t.description||"",t.category||"",t.type||"",Number(t.amount)||0]));
    const csv="\\uFEFF"+rows.map(row=>row.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(",")).join("\\r\\n");
    const file=new File([csv],"nexaflow-financial-transactions.csv",{type:"text/csv;charset=utf-8"});
    // Android WebView may not implement anchor downloads. Prefer the native share sheet.
    if(navigator.canShare?.({files:[file]})&&navigator.share){
      try{await navigator.share({title:"NexaFlow transactions",files:[file]});return;}
      catch(error){if(error?.name==="AbortError")return;console.warn("Native CSV sharing unavailable; trying browser download.",error);}
    }
    const url=URL.createObjectURL(file),link=document.createElement("a");
    link.href=url;link.download=file.name;link.rel="noopener";document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function printReport(){
    const data=getData(),tx=Array.isArray(data.transactions)?data.transactions:[];
    const now=new Date(),month=tx.filter(t=>{const d=localDate(t.occurredAt||t.date);return d&&d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();});
    const sum=(type)=>month.filter(t=>t.type===type||t.type===(type==="income"?"credit":"debit")).reduce((n,t)=>n+(Number(t.amount)||0),0);
    const safe=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    const report=document.createElement("section");report.id="nexaflow-print-report";report.innerHTML="<h1>NexaFlow · Financial report</h1><p>Generated "+safe(now.toLocaleString("en-IN"))+" · Based on saved transaction records</p><h2>"+safe(now.toLocaleDateString("en-IN",{month:"long",year:"numeric"}))+"</h2><p>Income: <b>"+money(sum("income"))+"</b> &nbsp; Expenses: <b>"+money(sum("expense"))+"</b> &nbsp; Net: <b>"+money(sum("income")-sum("expense"))+"</b></p><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th>Amount</th></tr></thead><tbody>"+month.map(t=>"<tr><td>"+safe(t.occurredAt||t.date||"")+"</td><td>"+safe(t.name||t.description||"")+"</td><td>"+safe(t.category||"")+"</td><td>"+safe(t.type||"")+"</td><td>"+money(t.amount)+"</td></tr>").join("")+"</tbody></table><p>This report contains recorded activity only. It is not a bank statement.</p>";
    const style=document.createElement("style");style.id="nexaflow-print-style";style.textContent="@media print{body>*:not(#nexaflow-print-report){display:none!important}#nexaflow-print-report{display:block!important;font:14px Arial,sans-serif;color:#202938;padding:20px}#nexaflow-print-report h1{color:#9a773c}#nexaflow-print-report table{width:100%;border-collapse:collapse;margin-top:20px}#nexaflow-print-report td,#nexaflow-print-report th{padding:8px;border-bottom:1px solid #ddd;text-align:left}}@media screen{#nexaflow-print-report{display:none}}";
    document.head.append(style);document.body.append(report);
    const cleanup=()=>{report.remove();style.remove();window.removeEventListener("afterprint",cleanup);};
    window.addEventListener("afterprint",cleanup,{once:true});
    window.print();
    setTimeout(cleanup,120000);
  }
  let previewEnabled=false;
  function makePreviewTransactions(){
    const now=new Date(),items=[],random=(min,max)=>Math.floor(Math.random()*(max-min+1))+min;
    for(let offset=5;offset>=0;offset--){
      const month=new Date(now.getFullYear(),now.getMonth()-offset,1),daysInMonth=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
      for(let entry=0;entry<14;entry++){
        const date=new Date(month.getFullYear(),month.getMonth(),random(1,daysInMonth),random(8,21),random(0,59));
        const type=entry%2===0?"income":"expense";
        items.push({id:"preview-month-"+offset+"-"+entry,type,amount:type==="income"?random(1800,12500):random(250,6200),occurredAt:date.toISOString()});
      }
    }
    for(let daysAgo=6;daysAgo>=0;daysAgo--){
      const date=new Date(now);date.setHours(0,0,0,0);date.setDate(date.getDate()-daysAgo);
      for(let entry=0;entry<8;entry++){
        const occurredAt=new Date(date);occurredAt.setHours(random(7,22),random(0,59),0,0);
        const type=entry%2===0?"income":"expense";
        items.push({id:"preview-week-"+daysAgo+"-"+entry,type,amount:type==="income"?random(350,4800):random(90,2100),occurredAt:occurredAt.toISOString()});
      }
    }
    return items;
  }
  function render(){
    const data=getData();
    const accountTransactions=Array.isArray(data.transactions)?data.transactions:[];
    const transactions=previewEnabled?accountTransactions.concat(makePreviewTransactions()):accountTransactions;
    renderMonthlyChart(transactions);renderWeeklyChart(transactions);renderSpendingInsights(accountTransactions);renderGoalAndRecurring(accountTransactions);
    const mode=document.getElementById("analyticsDataMode"),button=document.getElementById("analyticsPreviewToggle"),note=document.getElementById("analyticsPreviewNote");
    if(mode)mode.textContent=previewEnabled?"TEST ACTIVITY + ACCOUNT DATA":"LIVE ACCOUNT DATA";
    if(button)button.textContent=previewEnabled?"Show live account data":"Preview test activity";
    if(note)note.hidden=!previewEnabled;
  }
  [["monthlyCategoryChart","monthly"],["weeklyAnalysisChart","weekly"]].forEach(([id,key])=>{
    const root=document.getElementById(id);if(!root)return;
    root.addEventListener("click",()=>openFullChart(key));
    root.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();openFullChart(key);}});
  });
  document.getElementById("closeAnalyticsChart")?.addEventListener("click",()=>document.getElementById("analyticsChartDialog")?.close());
  document.getElementById("analyticsChartDialog")?.addEventListener("click",event=>{if(event.target===event.currentTarget)event.currentTarget.close();});
  document.getElementById("analyticsPreviewToggle")?.addEventListener("click",()=>{previewEnabled=!previewEnabled;render();});
  document.getElementById("analyticsRange")?.addEventListener("change",event=>{monthlyRange=event.target.value==="12"?12:6;render();});
  document.getElementById("exportFinancialCsv")?.addEventListener("click",exportCsv);
  document.getElementById("printFinancialReport")?.addEventListener("click",printReport);
  document.addEventListener("finova:data-loaded",render);
  ["finova:transaction-added","finova:transaction-updated","finova:transaction-deleted"].forEach(name=>document.addEventListener(name,render));
  render();
})();
