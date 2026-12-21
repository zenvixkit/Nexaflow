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
  function renderMonthlyChart(transactions){
    const root=document.getElementById("monthlyCategoryChart");if(!root)return;
    const now=new Date();
    const months=Array.from({length:6},(_,i)=>{const date=new Date(now.getFullYear(),now.getMonth()-5+i,1);return {date,income:0,expense:0};});
    const map=new Map(months.map(m=>[m.date.getFullYear()+"-"+m.date.getMonth(),m]));
    transactions.forEach(item=>{
      const date=localDate(item.occurredAt||item.date);if(!date)return;
      const m=map.get(date.getFullYear()+"-"+date.getMonth());if(!m)return;
      const amount=Number(item.amount)||0;
      if(item.type==="income"||item.type==="credit")m.income+=amount;
      else if(item.type==="expense"||item.type==="debit")m.expense+=amount;
    });
    const max=Math.max(1,...months.flatMap(m=>[m.income,m.expense]));
    root.replaceChildren();
    const chart=document.createElement("div");chart.className="monthly-chart";
    months.forEach(m=>{
      const col=document.createElement("div");col.className="monthly-month";
      const bars=document.createElement("div");bars.className="monthly-bars";
      [["income",m.income],["expense",m.expense]].forEach(([type,value])=>{
        const bar=document.createElement("div");bar.className="monthly-bar "+type;
        bar.style.setProperty("--bar-height",Math.max(2,value/max*100)+"%");
        bar.title=(type==="income"?"Income: ":"Expenses: ")+money(value);bar.setAttribute("aria-label",bar.title);bars.append(bar);
      });
      const label=document.createElement("span");label.className="monthly-month-label";label.textContent=m.date.toLocaleDateString("en-IN",{month:"short"});
      col.append(bars,label);chart.append(col);
    });
    root.append(chart);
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
      if(item.type==="income")day.income+=Number(item.amount||0);
      else if(item.type==="expense")day.expense+=Number(item.amount||0);
    });
    const max=Math.max(1,...days.flatMap(day=>[day.income,day.expense]));
    root.replaceChildren();
    days.forEach(day=>{
      const column=document.createElement("div");column.className="weekly-day";
      const bars=document.createElement("div");bars.className="weekly-bars";
      [["income",day.income],["expense",day.expense]].forEach(([type,value])=>{
        const bar=document.createElement("div");bar.className="weekly-bar "+type;
        bar.style.setProperty("--bar-height",Math.max(2,value/max*100)+"%");
        bar.title=(type==="income"?"Income: ":"Expenses: ")+money(value);
        bar.setAttribute("aria-label",bar.title);bars.append(bar);
      });
      const label=document.createElement("span");label.className="weekly-day-label";label.textContent=day.date.toLocaleDateString("en-IN",{weekday:"short"});
      column.append(bars,label);root.append(column);
    });
  }
  let previewEnabled=false;
  function makePreviewTransactions(){
    const now=new Date(),items=[];
    for(let offset=5;offset>=0;offset--){
      const month=new Date(now.getFullYear(),now.getMonth()-offset,1);
      const incomeDate=new Date(month.getFullYear(),month.getMonth(),5,12);
      const expenseDate=new Date(month.getFullYear(),month.getMonth(),16,12);
      items.push({id:"preview-income-"+offset,type:"income",amount:42000+offset*1750,occurredAt:incomeDate.toISOString()});
      items.push({id:"preview-expense-"+offset,type:"expense",amount:18500+offset*920,occurredAt:expenseDate.toISOString()});
    }
    for(let daysAgo=6;daysAgo>=0;daysAgo--){
      const date=new Date(now);date.setHours(12,0,0,0);date.setDate(date.getDate()-daysAgo);
      if(daysAgo%2===0)items.push({id:"preview-week-income-"+daysAgo,type:"income",amount:1200+daysAgo*180,occurredAt:date.toISOString()});
      items.push({id:"preview-week-expense-"+daysAgo,type:"expense",amount:350+daysAgo*95,occurredAt:date.toISOString()});
    }
    return items;
  }
  function render(){
    const data=getData();
    const accountTransactions=Array.isArray(data.transactions)?data.transactions:[];
    const transactions=previewEnabled?accountTransactions.concat(makePreviewTransactions()):accountTransactions;
    renderMonthlyChart(transactions);renderWeeklyChart(transactions);
    const mode=document.getElementById("analyticsDataMode"),button=document.getElementById("analyticsPreviewToggle"),note=document.getElementById("analyticsPreviewNote");
    if(mode)mode.textContent=previewEnabled?"TEST ACTIVITY + ACCOUNT DATA":"LIVE ACCOUNT DATA";
    if(button)button.textContent=previewEnabled?"Show live account data":"Preview test activity";
    if(note)note.hidden=!previewEnabled;
  }
  document.getElementById("analyticsPreviewToggle")?.addEventListener("click",()=>{previewEnabled=!previewEnabled;render();});
  document.addEventListener("finova:data-loaded",render);
  ["finova:transaction-added","finova:transaction-updated","finova:transaction-deleted"].forEach(name=>document.addEventListener(name,render));
  render();
})();
