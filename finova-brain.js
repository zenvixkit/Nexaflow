/* Nexaflow BRAIN v8 — free, local, explainable finance assistant.
   No paid API, no external AI service, and no fabricated live bank data. */
(() => {
  "use strict";
  const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
  const money = value => "₹" + (Number(value)||0).toLocaleString("en-IN",{maximumFractionDigits:2});
  const clean = value => String(value||"").toLowerCase().replace(/[^a-z0-9₹.,?\s-]/g," ").replace(/\s+/g," ").trim();
  const isThanglishQuestion = value => /\b(vanakkam|evlo|evalavu|evvalavu|ethana|enna|epdi|eppadi|enga|indha|intha|pona|poana|kadandha|munna|maasam|masam|selavu|selavugal|varumanam|varumaanam|sambalam|sampalam|panam|poguthu|pogudhu|adhigama|athigama|ennoda|enoda|enakku|ennaku|enaku|unga|panniruken|kadaiisya|kadaisiya|vantha|vandha|sollu|solunga|panninen|irukku|iruku)\b/i.test(clean(value));
  const normalizeThanglish = value => {
    let q=clean(value);
    const replacements=[
      [/\bvanakkam\b/g,"hello"],
      [/\b(?:indha|intha)\b/g,"this"],[/\b(?:pona|poana|kadandha|munna)\b/g,"last"],
      [/\b(?:maasam|masam)\b/g,"month"],[/\b(?:kadaisiya|kadaisiyaga|kadaiisya|kadaisi|kadasiya|last ah)\b/g,"latest"],
      [/\b(?:vantha|vandha|vanthathu|vandhadhu)\b/g,"received"],[/\b(?:sollu|solu|sollunga|solunga|kaatu|kaaminga)\b/g,"show"],
      [/\bselavugal\b/g,"expenses"],[/\bselavu\b/g,"expense"],
      [/\b(?:varumanam|varumaanam|sambalam|sampalam)\b/g,"income"],
      [/\b(?:evlo|evalavu|evvalavu|ethana)\b/g,"how much"],
      [/\b(?:enna|yennanga)\b/g,"what"],[/\b(?:epdi|eppadi)\b/g,"how"],
      [/\b(?:ennoda|enoda|en|enakku|ennaku|enaku)\b/g,"my"],[/\bunga\b/g,"your"],[/\benga\b/g,"where"],
      [/\bpanam\b/g,"money"],[/\b(?:poguthu|pogudhu|porathu)\b/g,"going"],
      [/\b(?:adhigama|athigama)\b/g,"most"],[/\b(?:panniruken|panninen|paniruken)\b/g,"recorded"],
      [/\b(?:irukku|iruku)\b/g,"is"],[/\bserthu\b/g,"and"]
    ];
    for(const [pattern,replacement] of replacements)q=q.replace(pattern,replacement);
    return q.replace(/\s+/g," ").trim();
  };
  const sum = list => list.reduce((total,item)=>total+(Number(item.amount)||0),0);
  const transactionType = item => String(item?.type||item?.transaction_type||"").trim().toLowerCase();
  const isExpense = item => ["expense","debit"].includes(transactionType(item));
  const isIncome = item => ["income","credit"].includes(transactionType(item));
  let lastIntent = "help";
  let lastCategory = "";
  const dateOf = item => {
    const raw=item.occurredAt||item.date;
    if(!raw)return null;
    // Parse date-only values in local time; UTC parsing can shift calendar dates.
    const iso=String(raw).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(iso)return new Date(Number(iso[1]),Number(iso[2])-1,Number(iso[3]));
    const match=String(raw).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if(match)return new Date(Number(match[3]),Number(match[2])-1,Number(match[1]));
    const date=new Date(raw);
    return Number.isNaN(date.getTime())?null:date;
  };
  const monthItems = (list,offset=0) => {
    const now=new Date(),target=new Date(now.getFullYear(),now.getMonth()+offset,1);
    return list.filter(item=>{const d=dateOf(item);return d&&d.getMonth()===target.getMonth()&&d.getFullYear()===target.getFullYear();});
  };
  const monthLabel = offset => {const d=new Date();d.setDate(1);d.setMonth(d.getMonth()+offset);return d.toLocaleDateString("en-IN",{month:"long",year:"numeric"});};
  const monthSum = (list,offset=0) => sum(monthItems(list,offset));
  function getIntent(question){
    const q=normalizeThanglish(question);
    if(/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(q))return "greeting";
    if(/(help|what can you do|capabilit|how to use)/.test(q))return "help";
    if(/(nexaflow|this app|the app|website|dashboard|feature|qr code|scan and pay|scan pay|upi|bank account|bank verification|add transaction|save transaction|edit transaction|delete transaction|analytics|category chart|weekly analysis|monthly analysis|dark mode|light mode|theme|sign in|sign up|password reset|login|log in|profile|export|import|not working|doesn't work|cannot|can't|error|failed|stuck)|where do i|how do i|how to)/.test(q))return "app_help";
    if(/(financial health|health score|money health)/.test(q))return "health";
    if(/(compare|comparison|versus|vs\.?|difference).*(month|spend|expense)|this month.*last month|last month.*this month/.test(q))return "month_compare";
    if(/(last month|previous month|prior month)/.test(q))return "previous_month";
    if(/\b(?:last|latest|most recent)\s+(?:recorded\s+)?(?:expense|spend|spending|purchase|transaction)\b|\b(?:most recent|latest)\s+(?:recorded\s+)?expense\b|\blast\b.*\b(expense|expenses|spend|purchase|transaction)\b/.test(q))return "latest_expense";
    if(/\b(?:last|latest|most recent)\b.*\b(income|salary|earning|earnings)\b|\b(?:received|came)\b.*\b(income|salary|earning|earnings)\b/.test(q))return "latest_income";
    if(/(forecast|predict|month end|expected spend|estimate.*expense)/.test(q))return "forecast";
    if(/\b(loan|loans|emi|apr|interest rate|floating rate|fixed rate|bank account|fixed deposit|recurring deposit|overdraft|debt|banks? in india|banking in india)\b|financial management|money management|manage.*(money|debt|finance)|pay off.*(loan|debt)/.test(q))return "banking_guide";
    if(/(budget.*(used|utili|breakdown|status)|how much.*budget|remaining.*budget|budget remaining)/.test(q))return "budget_analysis";
    if(/(over budget|overspend|exceed.*budget|budget.*exceed)/.test(q))return "overspending";
    if(/(biggest|largest|highest|most).*(spend|expense|category)|where.*money.*(go|going)|spend.*most/.test(q))return "top_category";
    if(/(category|categories).*(spend|expense|breakdown)|breakdown.*(category|spend)/.test(q))return "category_breakdown";
    if(/(recent|latest|show|list|my).*(transaction|transactions)/.test(q))return "transactions";
    if(/(income|earned|salary).*(and|&)\s*(spend|spent|expense|expenses)|(?:spend|spent|expense|expenses).*(and|&)\s*(income|earned|salary)|(?:earn|income).*(and|&)\s*(spend|spent)|(?:spend|spent).*(and|&)\s*(earn|income)|income.*expense|expense.*income/.test(q))return "cashflow";
    if(/(how much|total|my).*(expense|expenses|spend|spent|spending)|(expense|expenses|spend|spending).*how much/.test(q))return "expenses";
    if(/(income|earned|salary).*(month|this month|total|how much)|how much.*income/.test(q))return "income";
    if(/(balance|financial summary|money summary|account summary|my finances)/.test(q))return "summary";
    if(/(savings goal|goal progress|how much.*goal|remaining.*goal)/.test(q))return "goal";
    if(/(save|saving|savings|reduce spending|cut expense)/.test(q))return "savings";
    if(/(budget|allocate|monthly plan|plan my money|spending plan)/.test(q))return "budget";
    if(/(credit score|cibil|improve.*score)/.test(q))return "credit_score";
    if(/(debit card|credit card|difference between)/.test(q))return "card_difference";
    if(/(interest|compound|inflation|emergency fund|50.?30.?20|needs and wants)/.test(q))return "learn";
    // Only inherit context for clear follow-up wording. Unrelated questions must
    // not accidentally receive an answer for the previous finance topic.
    if(/^(why|why is that|why is it high|explain that|tell me more|how can i reduce it|what about it|what about that|and last month|then what|how so|can you explain)$/.test(q))return lastIntent;
    return "unknown";
  }
  function reply(question, financeData, conversation=[]){
    const priorMessages=Array.isArray(conversation)?conversation:[];
    // Rebuild context per request so categories cannot leak across accounts/sessions.
    lastCategory="";
    const priorUser=[...priorMessages].reverse().find(item=>item&&item.who==="user"&&item.text);
    if(priorUser){
      const previousIntent=getIntent(priorUser.text);
      if(previousIntent!=="help"&&previousIntent!=="greeting")lastIntent=previousIntent;
      const previousText=clean(priorUser.text);
      const remembered=(Array.isArray(financeData?.transactions)?financeData.transactions:[]).map(t=>String(t.category||"Other")).find(name=>previousText.includes(clean(name)));
      if(remembered)lastCategory=remembered;
    }
    // Rebuild category context from the persisted transcript after a page/chat reload.
    const availableCategories=[...new Set((Array.isArray(financeData?.transactions)?financeData.transactions:[]).map(t=>String(t.category||"Other")))];
    for(let i=priorMessages.length-1;i>=0;i--){
      const item=priorMessages[i];
      if(!item||item.who!=="bot"||!item.text)continue;
      // A category-analysis reply is the authoritative context, even when the
      // immediately preceding user message was a short follow-up like "Why is it high?"
      if(clean(item.text).includes("spending analysis")){
        const category=availableCategories.find(name=>clean(item.text).includes(clean(name)));
        if(category){lastCategory=category;break;}
      }
    }
    const d=financeData||{},tx=Array.isArray(d.transactions)?d.transactions:[],budgets=Array.isArray(d.budgets)?d.budgets:[];
    const expenses=tx.filter(isExpense),incomes=tx.filter(isIncome);
    const thisExpenses=monthItems(expenses),thisIncomes=monthItems(incomes);
    const totalExpense=sum(expenses),totalIncome=sum(incomes),monthExpense=sum(thisExpenses),monthIncome=sum(thisIncomes);
    const balance=totalIncome-totalExpense;
    const categoryMap={};
    expenses.forEach(t=>{const name=String(t.category||"Other"),key=name.toLowerCase();categoryMap[key]??={name,amount:0,count:0};categoryMap[key].amount+=Number(t.amount)||0;categoryMap[key].count++;});
    const categories=Object.values(categoryMap).sort((a,b)=>b.amount-a.amount);
    const over=budgets.filter(b=>Number(b.spent)>Number(b.limit));
    const q=normalizeThanglish(question);
    let intent=getIntent(question);
    if(/(last month|previous month|prior month)/.test(q)&&intent!=="month_compare")intent="previous_month";
    const matchedCategory=categories.find(c=>q.includes(clean(c.name))||q.includes(clean(c.name.replace(/&/g,"and"))));
    if(matchedCategory&&/(why|high|much|spend|spent|expense|reduce|category)/.test(q))intent="category_analysis";
    if(/(how can i reduce it|how do i reduce it|reduce that|cut it down|why is it high|why so much)/.test(q)&&lastCategory)intent="category_analysis";
    const amountMatch=q.match(/(?:₹|rs\.?\s*)([0-9,]+)|\b([0-9,]+)\s*(?:rupees|rs)\b/);
    const requested=amountMatch?Number((amountMatch[1]||amountMatch[2]).replace(/,/g,"")):0;
    let title="",body="";
    switch(intent){
      case "app_help":{
        title="NexaFlow app guide";
        if(/qr|scan|upi/.test(q))body="To scan: open Payments, choose <b>Scan &amp; pay</b>, press <b>Start camera</b>, and allow camera access. Hold a UPI payment QR in view. The scanner reads UPI payment links; it does not itself transfer money or confirm that a payment succeeded. Check the recipient and amount in your UPI app before approving. Camera access needs the HTTPS website and browser permission. Never enter your UPI PIN in NexaFlow.";
        else if(/bank|account aggregator|verification/.test(q))body="Use <b>Add bank account</b> in Payments and follow the on-screen bank and account verification steps. Entering details in NexaFlow is not the same as connecting to a live bank. Account Aggregator access requires an approved provider connection and your consent. I cannot confirm a live bank connection unless the app explicitly reports that service as active.";
        else if(/transaction|income|expense|save transaction/.test(q))body="Open the transaction form, choose <b>Income</b> or <b>Expense</b>, enter the amount, description, category and date, then press <b>Save transaction</b>. Check that you are signed in and that the save confirmation appears. If saving fails, share the exact error text; I should not assume the record was saved.";
        else if(/analytics|chart|weekly|monthly|category/.test(q))body="Open <b>Analytics</b> from the app navigation. The monthly category view groups recorded expenses by category for the current month. The weekly view compares recorded income and expenses across the latest seven days. Charts depend on transactions successfully loaded into your account.";
        else if(/budget/.test(q))body="Open <b>Budgets</b> to create or review category spending limits. Budget insights compare recorded spending with the limits you have saved. They cannot include bills or purchases that have not been entered.";
        else if(/saving|goal/.test(q))body="Open <b>Savings goals</b> to create a target and update the saved amount. NexaFlow can show progress and the remaining amount using the values recorded in your account.";
        else if(/theme|dark mode|light mode|appearance/.test(q))body="Use the theme or appearance control in NexaFlow to switch between the available display themes. Your choice changes the app's appearance; it does not change financial records.";
        else if(/sign in|sign up|login|log in|password|account access|profile/.test(q))body="NexaFlow uses account sign-in to load each user's own workspace. Use the sign-in or sign-up screen to access your account. If you forget your password, use the password-reset option and follow the email link. If sign-in succeeds but the dashboard does not load, share the exact error message so the database-loading issue can be diagnosed.";
        else if(/payment|pay|razorpay|receive/.test(q))body="NexaFlow can prepare UPI payment intents for you to review and authorise in a supported UPI app. Merchant collection and payment confirmation require the configured payment provider and verified server-side status. A screen redirect or button click alone is not proof that money was received.";
        else if(/not working|doesn't work|cannot|can't|error|failed|stuck/.test(q))body="I can help troubleshoot this. Tell me which NexaFlow screen or button you used, what you expected to happen, and the exact error message. Avoid sharing passwords, OTPs, UPI PINs, CVVs or full card details.";
        else body="I can guide you through transactions, payments and QR scanning, bank-account connection status, analytics, budgets, savings goals, themes, sign-in and profile settings. Tell me the feature name or button you are trying to use, and I’ll give you the steps and explain any service limitations.";
        break;
      }
      case "greeting":
        title="👋 Hi, welcome to Nexaflow!";
        body="I can help you understand your recorded income, spending, budgets and savings goals, or explain everyday money topics like loans and interest. What would you like to figure out today? 😊";
        break;
      case "summary":
        title="💼 Your Nexaflow money snapshot";body="All recorded income: <b>"+money(totalIncome)+"</b><br>All recorded expenses: <b>"+money(totalExpense)+"</b><br>Recorded cash-flow difference: <b>"+money(balance)+"</b><br>This month's income: <b>"+money(monthIncome)+"</b><br>This month's expenses: <b>"+money(monthExpense)+"</b>. These totals include only transactions currently loaded in Nexaflow.";break;
      case "latest_expense":{
        const latest=expenses.slice().sort((a,b)=>(dateOf(b)?.getTime()||0)-(dateOf(a)?.getTime()||0))[0];
        title="🧾 Your latest recorded expense";
        if(latest){
          const latestDate=dateOf(latest);
          const dateLabel=latestDate?latestDate.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):(latest.date||"Date unavailable");
          body="<b>"+escapeHtml(latest.name||"Expense")+"</b> · "+money(latest.amount)+"<br>Category: <b>"+escapeHtml(latest.category||"Other")+"</b><br>Date: "+escapeHtml(dateLabel)+".";
        }else body="No expense transactions are currently loaded in Nexaflow.";
        break;
      }
      case "banking_guide":{
        title="🏦 Banking and borrowing in India";
        const hasLoan=/loan|emi|borrow|lender|credit/.test(q);
        const hasRate=/interest|apr|fixed rate|floating rate/.test(q);
        const hasDeposit=/deposit|fixed deposit|recurring deposit|fd|savings account/.test(q);
        const hasDebt=/debt|manage|repay|pay off/.test(q);
        if(/banks? in india|banking in india/.test(q)&&!hasLoan&&!hasRate&&!hasDeposit&&!hasDebt){
          body="India has public-sector, private-sector, small-finance, payments, regional-rural and cooperative banks. Their services and eligibility differ, and bank lists can change. Use the <a href='https://www.rbi.org.in/commonman/english/Scripts/BanksInIndia.aspx' target='_blank' rel='noopener noreferrer'>RBI directory of banks in India ↗</a> for the current list. I can help compare account or loan terms, but I don't have live rates or offers.";
        }else if(hasDeposit&&!hasLoan){
          body="For a savings account, fixed deposit (FD) or recurring deposit (RD), compare the current rate, tenure, access to your money, minimum balance and early-withdrawal rules. Rates and terms vary by bank and product, so check the bank's current official rate card and deposit terms. <a href='https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12825' target='_blank' rel='noopener noreferrer'>RBI deposit interest-rate directions ↗</a>";
        }else if(hasDebt&&!hasLoan){
          body="A calm way to organise debt: list each balance, interest rate, minimum payment and due date; keep every minimum payment current; then direct any extra amount toward the highest-rate balance while keeping a workable cash buffer. Check fees before consolidating or prepaying, and contact the lender early if a payment may be missed. I can help make a plan if you share the balances and rates—only if you're comfortable.";
        }else if(hasRate){
          body="For a loan, compare the <b>APR</b> and total repayment, not just the advertised interest rate. The RBI Key Facts Statement (KFS) explains key loan terms and APR, including applicable charges. A fixed rate is intended to stay fixed under the agreement; a floating rate can reset with its benchmark and affect the EMI or loan tenure. Check reset terms, fees and the repayment schedule in your KFS. <a href='https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12663&Mode=' target='_blank' rel='noopener noreferrer'>RBI KFS guidance ↗</a> · <a href='https://www.rbi.org.in/commonman/Upload/English/FAQs/PDFs/FAQRFIR10012025.pdf' target='_blank' rel='noopener noreferrer'>RBI floating-rate loan FAQ ↗</a>";
        }else if(hasLoan){
          body="Common borrowing needs include home, education, vehicle, personal and business loans. Before choosing one, compare eligibility, APR, total repayment, EMI, tenure, processing and late fees, prepayment rules, and whether the rate is fixed or floating. Ask the lender for the Key Facts Statement (KFS) and repayment schedule. I don't have live offers or your bank's loan terms, so I won't guess a rate. <a href='https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12663&Mode=' target='_blank' rel='noopener noreferrer'>RBI KFS guidance ↗</a>";
        }else{
          body="A helpful first step is to organise monthly essentials, debt payments, savings and flexible spending. If you're comparing a loan, deposit or account, tell me which type and I can walk through the terms to check. I don't have live bank rates or offers.";
        }
        body+="<br><br>Want help comparing two offers? Share the figures from their official terms and I'll explain the trade-offs. 🙂";
        break;
      }
      case "expenses":
        title="📊 Your recorded expenses";body="All loaded expense transactions total <b>"+money(totalExpense)+"</b> across "+expenses.length+" transaction(s). This month: <b>"+money(monthExpense)+"</b> across "+thisExpenses.length+" transaction(s).";break;
      case "previous_month":{
        const previous=monthItems(expenses,-1);
        if(lastCategory){
          const categoryPrevious=previous.filter(t=>(t.category||"Other").toLowerCase()===lastCategory.toLowerCase());
          title=escapeHtml(lastCategory)+" expenses last month ("+monthLabel(-1)+")";
          body="You recorded <b>"+money(sum(categoryPrevious))+"</b> in "+escapeHtml(lastCategory)+" expenses across "+categoryPrevious.length+" transaction(s). "+(categoryPrevious.length?"This is based only on transactions recorded in Nexaflow.":"No "+escapeHtml(lastCategory)+" expense transactions were recorded in that month.");
        }else{
          const previousTotal=sum(previous);
          title="Your expenses last month ("+monthLabel(-1)+")";
          body="You recorded <b>"+money(previousTotal)+"</b> in expenses across "+previous.length+" transaction(s). "+(previous.length?"Your largest category was <b>"+escapeHtml(Object.entries(previous.reduce((a,t)=>{const k=t.category||"Other";a[k]=(a[k]||0)+(Number(t.amount)||0);return a;},{})).sort((a,b)=>b[1]-a[1])[0][0])+"</b>.":"No expense transactions were recorded in that month.");
        }
        break;
      }
      case "month_compare":{
        const prev=monthSum(expenses,-1),diff=monthExpense-prev,percent=prev?Math.abs(diff)/prev*100:null;
        title="This month vs last month";
        body="<b>"+monthLabel(0)+":</b> "+money(monthExpense)+" ("+thisExpenses.length+" transactions)<br><b>"+monthLabel(-1)+":</b> "+money(prev)+" ("+monthItems(expenses,-1).length+" transactions)<br>"+(diff>0?"Spending is up by ":diff<0?"Spending is down by ":"Spending is unchanged at ")+(diff===0?money(monthExpense):money(Math.abs(diff)))+(percent===null?"":" ("+percent.toFixed(1)+"%)")+". "+(prev===0?"There is no previous-month expense baseline for a percentage comparison.":"This is based only on transactions recorded in Nexaflow.");
        break;
      }
      case "category_analysis":{
        const category=matchedCategory||categories.find(c=>c.name.toLowerCase()===lastCategory.toLowerCase());
        if(!category){title="Category analysis";body="Tell me the category name, such as Food & dining or Transport, and I'll analyse its recorded transactions.";break;}
        lastCategory=category.name;
        const current=monthItems(expenses).filter(t=>(t.category||"Other").toLowerCase()===category.name.toLowerCase());
        const previous=monthItems(expenses,-1).filter(t=>(t.category||"Other").toLowerCase()===category.name.toLowerCase());
        const total=sum(expenses.filter(t=>(t.category||"Other").toLowerCase()===category.name.toLowerCase()));
        const currentTotal=sum(current),previousTotal=sum(previous),share=monthExpense?currentTotal/monthExpense*100:0;
        title=escapeHtml(category.name)+" spending analysis";
        body="All-time recorded: <b>"+money(total)+"</b><br>This month: <b>"+money(currentTotal)+"</b> across "+current.length+" transaction(s)<br>Last month: <b>"+money(previousTotal)+"</b> across "+previous.length+" transaction(s)<br>"+(monthExpense?"This category accounts for "+share.toFixed(1)+"% of this month's expenses. ":"No expenses are recorded this month. ")+"To reduce it, review the individual transactions, separate essential purchases from optional ones, then set a realistic weekly cap. I won't assume a purchase was unnecessary.";
        break;
      }
      case "cashflow":
        title="Your income and spending this month";
        body="This month you recorded <b>"+money(monthIncome)+"</b> in income across "+thisIncomes.length+" transaction(s), and <b>"+money(monthExpense)+"</b> in expenses across "+thisExpenses.length+" transaction(s). Your recorded net cash flow is <b>"+money(monthIncome-monthExpense)+"</b>. These totals include only transactions recorded in Nexaflow.";
        break;
      case "latest_income":{
        const latest=incomes.slice().sort((a,b)=>(dateOf(b)?.getTime()||0)-(dateOf(a)?.getTime()||0))[0];
        title="Your latest recorded income";
        if(latest){const d=dateOf(latest);const dateLabel=d?d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):(latest.date||"Date unavailable");body="<b>"+escapeHtml(latest.name||"Income")+"</b> · "+money(latest.amount)+"<br>Category: <b>"+escapeHtml(latest.category||"Other")+"</b><br>Date received: "+escapeHtml(dateLabel)+".";}
        else body="No income transactions are currently loaded in Nexaflow.";
        break;
      }
      case "income":
        title="Your recorded income";body="All loaded income transactions total <b>"+money(totalIncome)+"</b>. This month you recorded <b>"+money(monthIncome)+"</b> from "+thisIncomes.length+" transaction(s).";break;
      case "top_category":
        if(categories.length)lastCategory=categories[0].name;
        title="Where most of your money goes";body=categories.length?"Your largest recorded expense category is <b>"+escapeHtml(categories[0].name)+"</b>: <b>"+money(categories[0].amount)+"</b> across "+categories[0].count+" transaction(s).":"There are no expense transactions loaded yet, so I can't identify a top category.";break;
      case "category_breakdown":
        title="Expense breakdown by category";body=categories.length?categories.map(c=>"<b>"+escapeHtml(c.name)+"</b>: "+money(c.amount)+" ("+c.count+" transaction(s))").join("<br>"):"No expense records are loaded yet.";break;
      case "transactions":
        title="Your latest transactions";body=tx.length?tx.slice().sort((a,b)=>(dateOf(b)?.getTime()||0)-(dateOf(a)?.getTime()||0)).slice(0,7).map(t=>escapeHtml(t.date||"Date unavailable")+" · "+escapeHtml(t.name||"Transaction")+" · "+escapeHtml(t.category||"Other")+": <b>"+money(t.amount)+"</b> ("+escapeHtml(t.type||"unknown")+")").join("<br>"):"No transactions are loaded yet.";break;
      case "budget_analysis":
        title="Your budget utilisation";body=budgets.length?budgets.map(b=>{const limit=Number(b.limit)||0,spent=Number(b.spent)||0,pct=limit?Math.round(spent/limit*100):0;return "<b>"+escapeHtml(b.name)+"</b>: "+money(spent)+" of "+money(limit)+" used ("+pct+"%)"+(limit&&spent>limit?" — exceeded by "+money(spent-limit):" · "+money(Math.max(0,limit-spent))+" remaining");}).join("<br>"):"No budgets are set up yet. Open Budgets to create a monthly category limit.";break;
      case "overspending":
        title="Your budget check";body=over.length?"These categories are above their listed limits: <b>"+over.map(b=>escapeHtml(b.name)).join(", ")+"</b>. Review upcoming bills and essential spending before making changes.":"None of your currently listed category budgets are above their limits. This does not account for unrecorded bills or future expenses.";break;
      case "forecast":{
        title="Simple month-end expense estimate";
        const now=new Date(),days=now.getDate(),monthDays=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
        if(days>0&&monthExpense>0)body="You have recorded <b>"+money(monthExpense)+"</b> in expenses over "+days+" elapsed day(s). A straight-line estimate for the full month is <b>"+money(monthExpense/days*monthDays)+"</b>. This is a simple run-rate calculation, not a machine-learning prediction; irregular bills can change it.";
        else body="There are no current-month expenses available to estimate yet. Record expenses during the month and ask me again.";
        break;
      }
      case "goal":{
        const goal=d.goal||{},target=Number(goal.target)||0,saved=Number(goal.saved)||0,gap=Math.max(0,target-saved),pct=target?Math.min(100,Math.round(saved/target*100)):0;
        title="Your savings-goal progress";body=target?"Goal: <b>"+escapeHtml(goal.name||"Savings goal")+"</b><br>Saved: <b>"+money(saved)+"</b> of "+money(target)+" ("+pct+"%)<br>Remaining: <b>"+money(gap)+"</b>.":"No savings goal is currently loaded. Open Savings goals to set one and track progress.";break;
      }
      case "savings":{
        const goal=d.goal||{},gap=Math.max(0,(Number(goal.target)||0)-(Number(goal.saved)||0));
        title="A practical way to save";body=requested>0?"To set aside <b>"+money(requested)+"</b>, one example is "+money(requested/10)+" each month for 10 months. Check that essentials and bills are covered first.":"Start with a small automatic transfer after income arrives, review recurring costs and set a weekly limit for flexible spending. "+(gap>0?"Your current savings goal has "+money(gap)+" remaining.":"You can add a savings goal in Nexaflow to track a target.");break;
      }
      case "budget":{
        title="A simple budget starting point";body="Based on all loaded transactions, income is <b>"+money(totalIncome)+"</b> and expenses are <b>"+money(totalExpense)+"</b>. A useful starting order is essentials, a realistic savings amount, then flexible spending. Open AI Money Lab for a calculator using your own monthly figures.";break;
      }
      case "health":{
        const rate=totalIncome>0?Math.max(0,(totalIncome-totalExpense)/totalIncome):0;
        const budgetScore=budgets.length?Math.max(0,1-over.length/budgets.length):.5;
        const score=Math.round(Math.min(100,Math.max(0,Math.min(rate,.3)/.3*50+budgetScore*50)));
        title="Your prototype financial health indicator";body="Indicator: <b>"+score+"/100</b>. It combines recorded cash-flow savings rate and whether listed budgets are exceeded. "+(totalIncome>0?"Recorded savings rate: "+(rate*100).toFixed(1)+"%. ":"Add income records to calculate a savings rate. ")+"This is an educational app metric, not a credit score or professional financial assessment.";break;
      }
      case "credit_score":
        title="Understanding your credit score";body="In India, a CIBIL score generally ranges from 300 to 900. Paying bills on time, keeping credit utilisation sensible and checking your credit report for errors can support a healthy credit history. Nexaflow does not access your credit report.";break;
      case "card_difference":
        title="Debit card vs credit card";body="<b>Debit card:</b> purchases usually draw from your available bank balance. <b>Credit card:</b> the issuer provides a credit limit that you repay later; interest and fees may apply if you don't pay as required.";break;
      case "learn":{
        title="Money concept, simply explained";
        if(q.includes("compound"))body="Compound interest means earning interest on both your original amount and previously earned interest. The result depends on rate, compounding frequency, time and fees.";
        else if(q.includes("inflation"))body="Inflation is a general rise in prices over time. It reduces the amount of goods and services the same money can buy.";
        else if(q.includes("emergency"))body="An emergency fund is accessible money kept for unexpected essential costs. A common planning target is several months of essential expenses, built gradually according to your situation.";
        else if(q.includes("50")||q.includes("30"))body="The 50/30/20 rule is a budgeting guideline: about 50% for needs, 30% for wants and 20% for savings or debt repayment. Treat it as a flexible starting point, not a strict rule.";
        else body="Separate needs from wants, keep a realistic emergency buffer and review interest and fees before taking credit.";
        break;
      }
      case "help":
        title="✨ What can I help you with?";
        body="Try asking:<br>📊 <b>How much did I spend this month?</b><br>🧾 <b>What was my latest expense?</b><br>🎯 <b>How is my savings goal progressing?</b><br>🏦 <b>What should I compare before taking a loan?</b><br>💡 <b>What is the difference between fixed and floating interest?</b><br>💰 <b>How can I organise my debt?</b><br><br>I'll use your Nexaflow records for account questions and explain general money topics in plain language. I don't have live bank rates, offers or access to your bank account. Which topic should we start with? 😊";
        break;
      default:
        title="I'm sorry, I can't find that information";
        body="I'd be happy to help, but I can't see information about that in the Nexaflow features or account data currently available to me. I don't want to guess or give you an inaccurate answer.<br><br>I'm best at helping with your recorded income, expenses, spending categories, budgets and savings goals, as well as basic money concepts. Could you please rephrase your question or ask me about one of those topics?";
    }
    if(intent!=="help")lastIntent=intent;
    if(matchedCategory)lastCategory=matchedCategory.name;
    return "<strong>"+title+"</strong><p>"+body+"</p><span class='sample-tag'>Nexaflow AI · App and finance support</span>";
  }
  window.Nexaflow_BRAIN={reply,getIntent,version:"10.0.0"};
  // Keep the legacy name used by the chat controller so local answers work when cloud AI is unavailable.
  window.FINOVA_BRAIN=window.Nexaflow_BRAIN;
})();