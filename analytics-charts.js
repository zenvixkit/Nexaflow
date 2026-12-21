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
  function renderCategoryChart(transactions){
    const root=document.getElementById("monthlyCategoryChart");if(!root)return;
    const now=new Date(),month=now.getMonth(),year=now.getFullYear();
    const totals=new Map();
    transactions.forEach(item=>{
      const date=localDate(item.occurredAt||item.date);
      if(item.type!=="expense"||!date||date.getMonth()!==month||date.getFullYear()!==year)return;
      const name=String(item.category||"Uncategorised");
      totals.set(name,(totals.get(name)||0)+Number(item.amount||0));
    });
    const rows=[...totals.entries()].sort((a,b)=>b[1]-a[1]);
    const total=rows.reduce((sum,row)=>sum+row[1],0);
    root.replaceChildren();
    if(!rows.length){const empty=document.createElement("p");empty.className="analytics-empty";empty.textContent="No expense records this month yet. Add an expense to see your category breakdown.";root.append(empty);return;}
    rows.forEach(([name,amount],index)=>{
      const row=document.createElement("div");row.className="category-chart-row";
      const meta=document.createElement("div");meta.className="category-chart-meta";
      const label=document.createElement("span");label.className="category-chart-name";label.textContent=name;
      const value=document.createElement("strong");value.className="category-chart-value";value.textContent=money(amount);
      meta.append(label,value);
      const track=document.createElement("div");track.className="category-chart-track";
      const fill=document.createElement("div");fill.className="category-chart-fill";
      fill.style.setProperty("--bar-width",Math.max(2,amount/total*100)+"%");
      fill.style.setProperty("--bar-color",palette[index%palette.length]);
      track.append(fill);
      const share=document.createElement("span");share.className="category-chart-share";share.textContent=(amount/total*100).toFixed(1)+"% of monthly expenses";
      row.append(meta,track,share);root.append(row);
    });
    const summary=document.createElement("div");summary.className="analytics-total";
    const caption=document.createElement("span");caption.textContent="Total expenses this month";
    const amount=document.createElement("strong");amount.textContent=money(total);
    summary.append(caption,amount);root.append(summary);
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
  function render(){
    const data=getData();
    const transactions=Array.isArray(data.transactions)?data.transactions:[];
    renderCategoryChart(transactions);renderWeeklyChart(transactions);
  }
  document.addEventListener("finova:data-loaded",render);
  ["finova:transaction-added","finova:transaction-updated","finova:transaction-deleted"].forEach(name=>document.addEventListener(name,render));
  render();
})();
