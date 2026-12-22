/* FINOVA authentication + Supabase data layer. Browser keys must be publishable/anon only. */
(() => {
  const config=window.FINOVA_CONFIG||{}, client=window.finovaSupabase;
  const gate=document.getElementById("authGate"), app=document.querySelector(".app-shell");
  const form=document.getElementById("authForm"), modeLabel=document.getElementById("authModeLabel");
  const submit=document.getElementById("authSubmit"), toggle=document.getElementById("authToggle"), forgot=document.getElementById("forgotPassword");
  const status=document.getElementById("authStatus"), password2=document.getElementById("authPasswordConfirm"), confirmField=document.getElementById("confirmField");
  let mode="signin";
  let recoveryMode=false;
  let registrationInProgress=false;
  const say=(message,error=false)=>{status.textContent=message;status.dataset.error=error?"true":"false";};
  const notify=(message,error=false)=>{
    const toast=document.getElementById("toast");
    if(!toast)return;
    toast.textContent=message;
    toast.dataset.error=error?"true":"false";
    toast.classList.add("show");
    clearTimeout(notify.timer);
    notify.timer=setTimeout(()=>toast.classList.remove("show"),4500);
  };
  const otpField=document.getElementById("authOtpField"),otpInput=document.getElementById("authOtp"),resendOtp=document.getElementById("resendAuthOtp");
  const verified=user=>Boolean(user?.email_confirmed_at||user?.confirmed_at);
  const setMode=next=>{mode=next;recoveryMode=false;modeLabel.textContent=mode==="signin"?"Welcome back":mode==="signup"?"Create your Nexaflow account":mode==="verify"?"Verify your email":"Reset your password";submit.textContent=mode==="signin"?"Sign in":mode==="signup"?"Create account":mode==="verify"?"Verify email":"Update password";toggle.hidden=mode==="reset"||mode==="verify";forgot.hidden=mode!=="signin";confirmField.hidden=mode!=="signup"&&mode!=="reset";otpField.hidden=mode!=="verify";resendOtp.hidden=mode!=="verify";document.getElementById("authPassword").closest(".auth-field").hidden=mode==="verify";document.getElementById("authPassword").required=mode!=="verify";password2.required=mode==="signup"||mode==="reset";otpInput.required=mode==="verify";document.getElementById("authPassword").autocomplete=mode==="reset"?"new-password":"current-password";say("");};
  toggle.addEventListener("click",()=>setMode(mode==="signin"?"signup":"signin"));
  forgot.addEventListener("click",async()=>{
    const email=document.getElementById("authEmail").value.trim();
    if(!email){say("Enter your account email address first.",true);document.getElementById("authEmail").focus();return;}
    forgot.disabled=true;
    try{
      const redirectTo=window.location.origin+window.location.pathname;
      const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo});
      if(error)throw error;
      say("Password reset link sent. Check your email inbox and spam folder.");
      notify("Password reset email sent.");
    }catch(error){say(error.message||"Could not send the reset email.",true);}
    finally{forgot.disabled=false;}
  });
  resendOtp.addEventListener("click",async()=>{
    const email=document.getElementById("authEmail").value.trim();
    if(!email){say("Enter your email address first.",true);return;}
    resendOtp.disabled=true;
    try{
      const {error}=await client.auth.resend({type:"signup",email});
      if(error)throw error;
      say("A new verification code has been sent. Check your inbox and spam folder.");
      notify("Verification code resent.");
    }catch(error){say(error.message||"Could not resend the verification code.",true);}
    finally{resendOtp.disabled=false;}
  });
  if(!client){
    say("Connect Supabase first: check config.js and the project URL / publishable key.",true);
  }

  const profileDialog=document.getElementById("profileDialog");
  const profileForm=document.getElementById("profileForm");
  const profileStatus=document.getElementById("profileStatus");
  const mobileInput=document.getElementById("profileMobile");
  const mobileError=document.getElementById("profileMobileError");
  const countrySelect=document.getElementById("profileCountry");
  let phoneWidget=null;
  const profileMessage=(message,isError=false)=>{profileStatus.textContent=message;profileStatus.dataset.error=isError?"true":"false";};
  const fillCountries=()=>{
    if(!countrySelect||countrySelect.options.length>1||!window.intlTelInput)return;
    window.intlTelInput.getCountryData().slice().sort((a,b)=>a.name.localeCompare(b.name)).forEach(country=>{
      const option=document.createElement("option");option.value=country.name;option.textContent=country.name;option.dataset.iso2=country.iso2;countrySelect.append(option);
    });
  };
  if(mobileInput&&window.intlTelInput){
    phoneWidget=window.intlTelInput(mobileInput,{
      initialCountry:"in",separateDialCode:true,nationalMode:true,formatAsYouType:true,
      countrySearch:true,showFlags:true,allowDropdown:true,
      loadUtils:()=>import("https://cdn.jsdelivr.net/npm/intl-tel-input@25.3.1/build/js/utils.js")
    });
    mobileInput.addEventListener("input",()=>{if(mobileError)mobileError.textContent="";});
    mobileInput.addEventListener("countrychange",()=>{if(mobileError)mobileError.textContent="";});
  }
  fillCountries();
  const photoKey=()=> "finova-profile-photo:"+String(window.FINOVA_USER_ID||"signed-out");
  let pendingProfilePhoto=undefined;
  const setAvatar=(element,label,photo)=>{
    if(!element)return;
    const initials=String(label||"F").trim().charAt(0).toUpperCase()||"F";
    element.replaceChildren();
    if(photo){const image=document.createElement("img");image.src=photo;image.alt="";image.className="profile-avatar-image";element.append(image);}
    else element.textContent=initials;
  };
  const storedProfilePhoto=()=>{try{return localStorage.getItem(photoKey())||"";}catch(e){return "";}};
  const setProfileEditing=editing=>{
    const controls=[...profileForm.querySelectorAll("input,select")].filter(el=>!["profileEmail"].includes(el.id));
    controls.forEach(el=>{if(el.id==="profilePhotoInput")el.disabled=!editing;else if(el.tagName==="SELECT"||el.type==="file")el.disabled=!editing;else el.readOnly=!editing;});
    const save=document.getElementById("profileSave"),edit=document.getElementById("profileEdit"),removePhoto=document.getElementById("profilePhotoRemove");
    if(removePhoto)removePhoto.disabled=!editing;
    if(save)save.hidden=!editing;
    if(edit)edit.hidden=editing;
  };
  const refreshProfileHeader=(metadata,email)=>{
    const fullName=String(metadata.display_name||metadata.full_name||metadata.name||email?.split("@")[0]||"Nexaflow member").trim();
    const top=document.querySelector(".top-profile");
    if(top){const avatar=top.querySelector(".avatar"),name=top.querySelector("strong"),detail=top.querySelector(".profile-label>span");setAvatar(avatar,email||fullName,storedProfilePhoto());if(name)name.textContent=fullName;if(detail)detail.textContent=email||"Personal finance workspace";}
    const side=document.querySelector(".side-user strong");if(side)side.textContent=email||fullName;
    const sideAvatar=document.querySelector(".side-user .avatar");setAvatar(sideAvatar,email||fullName,"");
  };
  const photoPreview=document.getElementById("profilePhotoPreview");
  const photoInput=document.getElementById("profilePhotoInput");
  const showPhotoPreview=photo=>{if(!photoPreview)return;photoPreview.replaceChildren();const email=String(profileForm.elements.email?.value||"").trim();if(photo){const image=document.createElement("img");image.src=photo;image.alt="Profile picture preview";image.className="profile-avatar-image";photoPreview.append(image);}else{photoPreview.textContent=email.charAt(0).toUpperCase()||"F";}photoPreview.classList.toggle("has-photo",!!photo);};
  const editProfileButton=document.getElementById("profileEdit");
  editProfileButton?.addEventListener("click",()=>setProfileEditing(true));
  photoInput?.addEventListener("change",()=>{
    const file=photoInput.files?.[0];if(!file)return;
    if(!file.type.startsWith("image/")){notify("Choose an image file.",true);photoInput.value="";return;}
    const reader=new FileReader();
    reader.onload=()=>{
      const image=new Image();
      image.onload=()=>{
        const canvas=document.createElement("canvas"),scale=Math.min(1,256/Math.max(image.width,image.height));
        canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
        canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
        pendingProfilePhoto=canvas.toDataURL("image/webp",0.76);showPhotoPreview(pendingProfilePhoto);
      };
      image.onerror=()=>notify("Could not read that picture. Try another image.",true);
      image.src=reader.result;
    };
    reader.onerror=()=>notify("Could not read that picture. Try again.",true);
    reader.readAsDataURL(file);
  });
  document.getElementById("profilePhotoRemove")?.addEventListener("click",()=>{pendingProfilePhoto="";showPhotoPreview("");if(photoInput)photoInput.value="";});
  document.getElementById("profileOpen")?.addEventListener("click",async()=>{
    try{
      const {data:{user},error}=await client.auth.getUser();if(error)throw error;if(!user)throw new Error("Please sign in again.");
      const m=user.user_metadata||{},address=m.address_details||{};
      const profileComplete=!!(m.full_name&&m.display_name&&m.mobile&&m.address_details?.line1);profileForm.dataset.profileCreated=profileComplete?"true":"";
      profileForm.elements.fullName.value=m.full_name||m.name||"";
      profileForm.elements.displayName.value=m.display_name||m.full_name||m.name||"";
      profileForm.elements.age.value=m.age??"";
      profileForm.elements.email.value=user.email||"";
      if(phoneWidget){phoneWidget.setNumber(m.mobile||"");}
      else mobileInput.value=m.mobile||"";
      profileForm.elements.addressLine1.value=address.line1||m.address||"";
      profileForm.elements.addressLine2.value=address.line2||"";
      profileForm.elements.city.value=address.city||"";
      profileForm.elements.district.value=address.district||"";
      profileForm.elements.state.value=address.state||"";
      profileForm.elements.postalCode.value=address.postal_code||"";
      if(address.country)profileForm.elements.country.value=address.country;
      else profileForm.elements.country.value="";
      pendingProfilePhoto=undefined;showPhotoPreview(storedProfilePhoto());setProfileEditing(!profileComplete);document.getElementById("profileDialogTitle").textContent=profileComplete?"Your profile":"Complete your profile";profileMessage("");if(mobileError)mobileError.textContent="";
      if(typeof profileDialog.showModal==="function")profileDialog.showModal();else profileDialog.setAttribute("open","");
    }catch(error){notify(error.message||"Could not load your profile.",true);}
  });
  const closeProfile=()=>{if(profileDialog.open)profileDialog.close();else profileDialog.removeAttribute("open");pendingProfilePhoto=undefined;};
  document.getElementById("profileClose")?.addEventListener("click",closeProfile);
  document.getElementById("profileCancel")?.addEventListener("click",closeProfile);
  profileDialog?.addEventListener("click",event=>{if(event.target===profileDialog)closeProfile();});
  profileForm?.addEventListener("submit",async event=>{
    event.preventDefault();
    const save=document.getElementById("profileSave");if(save.hidden)return;save.disabled=true;
    try{
      const fullName=profileForm.elements.fullName.value.trim();
      const displayName=profileForm.elements.displayName.value.trim();
      const ageValue=profileForm.elements.age.value.trim();
      const addressLine1=profileForm.elements.addressLine1.value.trim();
      const addressLine2=profileForm.elements.addressLine2.value.trim();
      const city=profileForm.elements.city.value.trim();
      const district=profileForm.elements.district.value.trim();
      const state=profileForm.elements.state.value.trim();
      const postalCode=profileForm.elements.postalCode.value.trim();
      const country=profileForm.elements.country.value;
      if(!fullName||!displayName)throw new Error("Please enter your full name and preferred name.");
      if(ageValue&&(Number(ageValue)<13||Number(ageValue)>120))throw new Error("Please enter a valid age.");
      if(!mobileInput.value.trim())throw new Error("Please enter your mobile number.");
      if(!phoneWidget)throw new Error("The international phone selector could not load. Refresh the page and try again.");
      await phoneWidget.promise;
      if(!phoneWidget.isValidNumber()){
        const selected=phoneWidget.getSelectedCountry()?.name||"selected country";
        if(mobileError)mobileError.textContent="Enter a valid phone number for "+selected+". Include the correct country code.";
        mobileInput.focus();
        throw new Error("Please enter a valid international mobile number.");
      }
      if(!addressLine1||!city||!state||!postalCode||!country)throw new Error("Please complete address line 1, city, state / province, PIN / postal code and country.");
      const mobile=phoneWidget.getNumber();
      const addressDetails={line1:addressLine1,line2:addressLine2||null,city,district:district||null,state,postal_code:postalCode,country};
      const address=[addressLine1,addressLine2,city,district,state,postalCode,country].filter(Boolean).join(", ");
      const {data,error}=await client.auth.updateUser({data:{full_name:fullName,display_name:displayName,age:ageValue?Number(ageValue):null,mobile,address,address_details:addressDetails}});
      if(error)throw error;
      const wasCreated=!profileForm.dataset.profileCreated;
      if(pendingProfilePhoto!==undefined){try{if(pendingProfilePhoto)localStorage.setItem(photoKey(),pendingProfilePhoto);else localStorage.removeItem(photoKey());}catch(e){notify("Profile saved, but this browser could not store the picture.",true);}}
      refreshProfileHeader(data.user?.user_metadata||{display_name:displayName},data.user?.email||profileForm.elements.email.value);
      profileMessage("Your profile has been saved successfully.");
      document.dispatchEvent(new CustomEvent("finova:profile-saved",{detail:{created:wasCreated}}));
      notify(wasCreated?"Profile created successfully!":"Profile updated successfully.");
      profileForm.dataset.profileCreated="true";pendingProfilePhoto=undefined;setProfileEditing(false);
      document.getElementById("profileDialogTitle").textContent="Your profile";
      closeProfile();
    }catch(error){profileMessage(error.message||"Could not save your profile.",true);if(!mobileError?.textContent&&/mobile|phone/i.test(error.message||"")){if(mobileError)mobileError.textContent=error.message||"Check your phone number.";}}
    finally{save.disabled=false;}
  });
  document.getElementById("profilePasswordReset")?.addEventListener("click",async()=>{
    try{
      const {data:{user},error:userError}=await client.auth.getUser();if(userError)throw userError;if(!user?.email)throw new Error("Your sign-in email is unavailable.");
      const redirectTo=window.location.origin+window.location.pathname;
      const {error}=await client.auth.resetPasswordForEmail(user.email,{redirectTo});if(error)throw error;
      profileMessage("A secure password reset link has been sent to "+user.email+". Please check your inbox.");
      notify("Password reset email sent.");
    }catch(error){profileMessage(error.message||"Could not send the password reset link.",true);}
  });

  const showGate=()=>{gate.hidden=false;app.hidden=true;const aiLauncher=document.getElementById("chatLauncher"),aiPanel=document.getElementById("chatPanel");if(aiPanel){aiPanel.classList.remove("open");aiPanel.setAttribute("aria-hidden","true");}if(aiLauncher){aiLauncher.hidden=true;aiLauncher.setAttribute("aria-expanded","false");}};
  let workspaceLoadUserId=null;
  let workspaceLoadPromise=null;
  const showApp=async user=>{
    // Supabase emits SIGNED_IN while the sign-in form also continues after signInWithPassword.
    // Share one dashboard load so the same account is not queried twice.
    if(workspaceLoadUserId===user.id&&!app.hidden)return Promise.resolve();
    if(workspaceLoadPromise&&workspaceLoadUserId===user.id)return workspaceLoadPromise;
    workspaceLoadUserId=user.id;
    workspaceLoadPromise=(async()=>{
    try{
      window.FINOVA_USER_ID=user.id;
      await loadUserData(user.id);
      document.dispatchEvent(new CustomEvent("finova:account-ready"));
      gate.hidden=true;app.hidden=false;const aiLauncher=document.getElementById("chatLauncher"),aiPanel=document.getElementById("chatPanel");if(aiLauncher)aiLauncher.hidden=false;if(aiPanel)aiPanel.hidden=false;
      const email=String(user.email||"");
      const metadata=user.user_metadata||{};
      const fullName=String(metadata.display_name||metadata.full_name||metadata.name||[metadata.first_name,metadata.last_name].filter(Boolean).join(" ")||"").trim();
      const emailName=(email.split("@")[0]||"Nexaflow member").replace(/[._-]+/g," ").replace(/\b\w/g,char=>char.toUpperCase()).trim();
      const displayName=fullName||emailName||"Nexaflow member";
      const initials=(fullName||email.split("@")[0]||"F").split(/[\s._-]+/).filter(Boolean).slice(0,2).map(part=>part[0].toUpperCase()).join("")||"F";
      const label=document.querySelector(".side-user strong");if(label)label.textContent=email||displayName;
      refreshProfileHeader(metadata,email);
    }catch(error){
      console.error("FINOVA could not open the account workspace:",error);
      showGate();
      say("Your account is signed in, but Nexaflow could not load its database records. "+(error.message||"Please check the database setup and try again."),true);
      workspaceLoadUserId=null;
    }
    })();
    try{return await workspaceLoadPromise;}
    finally{workspaceLoadPromise=null;}
  };
  async function loadUserData(userId){
    if(!window.FINOVA_APP)throw new Error("The Nexaflow dashboard did not finish loading. Refresh the page.");
    // Transactions power the Financial Overview. Optional panels must never prevent
    // the account dashboard from opening when an optional table/policy is unavailable.
    const [tx,budgets,goals,categories]=await Promise.all([
      client.from("transactions").select("*").eq("user_id",userId).order("occurred_at",{ascending:false}).limit(1000),
      client.from("budgets").select("*").eq("user_id",userId).order("category"),
      client.from("savings_goals").select("*").eq("user_id",userId).order("created_at",{ascending:false}).limit(1),
      client.from("categories").select("id,name,type,is_default").eq("user_id",userId).order("type").order("name")
    ]);
    if(tx.error)throw new Error("Could not load transactions: "+tx.error.message);
    const optionalFailures=[];
    if(budgets.error){optionalFailures.push("budgets");console.warn("NexaFlow: budgets unavailable; showing transactions without budget data.",budgets.error);}
    if(goals.error){optionalFailures.push("savings goals");console.warn("NexaFlow: savings goals unavailable; showing the overview without goal data.",goals.error);}
    if(categories.error){optionalFailures.push("categories");console.warn("NexaFlow: categories unavailable; showing transaction categories from saved records.",categories.error);}
    const rows=tx.data||[];
    const transactions=rows.map(t=>({id:t.id,name:t.description,category:t.category,type:t.type,amount:Number(t.amount),date:new Date(t.occurred_at).toLocaleDateString("en-IN"),occurredAt:t.occurred_at,icon:t.type==="income"?"↙":"•"}));
    const localMonthKey=value=>{const date=new Date(value);return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0");};
    const monthKey=localMonthKey(new Date());
    const thisMonth=transactions.filter(t=>localMonthKey(t.occurredAt)===monthKey);
    const allIncome=transactions.filter(t=>t.type==="income").reduce((sum,t)=>sum+t.amount,0);
    const allExpense=transactions.filter(t=>t.type==="expense").reduce((sum,t)=>sum+t.amount,0);
    const income=thisMonth.filter(t=>t.type==="income").reduce((sum,t)=>sum+t.amount,0);
    const expense=thisMonth.filter(t=>t.type==="expense").reduce((sum,t)=>sum+t.amount,0);
    const goal=(goals.data||[])[0];
    const next={
      balance:allIncome-allExpense,income,expense,transactions,
      budgets:(budgets.error?[]:(budgets.data||[])).map(b=>({
        name:b.category,
        spent:thisMonth.filter(t=>t.type==="expense"&&t.category===b.category).reduce((sum,t)=>sum+t.amount,0),
        limit:Number(b.monthly_limit)
      })),
      goal:goal&&!goals.error?{name:goal.name,saved:Number(goal.saved_amount),target:Number(goal.target_amount)}:{name:"Your first goal",saved:0,target:0},
      categories:categories.error?[]:(categories.data||[])
    };
    window.FINOVA_APP.setData(next);
    say(optionalFailures.length?"Dashboard loaded. Some optional sections are unavailable: "+optionalFailures.join(", ")+".":"");
  }
  form.addEventListener("submit",async event=>{
    event.preventDefault();if(!client){say("Supabase is not initialized. Verify config.js.",true);return;}
    const email=document.getElementById("authEmail").value.trim();
    const password=document.getElementById("authPassword").value;
    submit.disabled=true;
    try{
      if(mode==="reset"){
        if(password!==password2.value)throw new Error("Passwords do not match.");
        const {error}=await client.auth.updateUser({password});if(error)throw error;
        recoveryMode=false;setMode("signin");form.reset();say("Password updated successfully. Please sign in with your new password.");notify("Password updated successfully.");
      }else if(mode==="signup"){
        if(password!==password2.value)throw new Error("Passwords do not match.");
        registrationInProgress=true;
        const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin+window.location.pathname}});
        if(error)throw error;
        // Keep the dashboard locked until the email OTP is verified.
        if(data.session)await client.auth.signOut();
        registrationInProgress=false;
        setMode("verify");
        document.getElementById("authEmail").readOnly=true;
        otpInput.value="";
        say("We sent a verification code to "+email+". Enter the code from your inbox to activate your account.");
        notify("Email verification code sent.");
      }else if(mode==="verify"){
        const code=otpInput.value.trim().replace(/\s/g,"");
        if(!/^\d{6,8}$/.test(code))throw new Error("Enter the 6–8 digit code from your email.");
        const {data,error}=await client.auth.verifyOtp({email,token:code,type:"signup"});
        if(error)throw error;
        if(!verified(data.user))throw new Error("Email verification was not confirmed. Request a new code and try again.");
        await showApp(data.user);
        document.getElementById("authEmail").readOnly=false;
        setMode("signin");
        form.reset();
        say("Email verified successfully. Sign in to open your NexaFlow dashboard.");
        notify("Email verified successfully.");
      }else{
        const {data,error}=await client.auth.signInWithPassword({email,password});if(error)throw error;
        if(!verified(data.user)){
          await client.auth.signOut();
          throw new Error("Please verify your email with the code we sent before signing in.");
        }
        await showApp(data.user);
      }
    }catch(error){
      registrationInProgress=false;
      const message=error.message||"Authentication failed.";
      say(message,true);
      notify(message,true);
    }
    finally{document.getElementById("authPassword").value="";password2.value="";submit.disabled=false;}
  });
  document.getElementById("signOutButton")?.addEventListener("click",async()=>{
    const {error}=await client.auth.signOut();if(error){say(error.message,true);return;}window.FINOVA_USER_ID=null;workspaceLoadUserId=null;workspaceLoadPromise=null;showGate();setMode("signin");
  });
  window.FINOVA_DB={
    async listCategories(){
      const {data:{user},error:userError}=await client.auth.getUser();
      if(userError)throw userError;if(!user)throw new Error("Please sign in first.");
      const {data,error}=await client.from("categories").select("id,name,type,is_default").eq("user_id",user.id).order("type").order("name");
      if(error)throw error;return data||[];
    },
    async addCategory(category){
      const {data:{user},error:userError}=await client.auth.getUser();
      if(userError)throw userError;if(!user)throw new Error("Please sign in first.");
      const name=String(category.name||"").trim(),type=category.type;
      if(!name||name.length>40||!["income","expense"].includes(type))throw new Error("Enter a category name up to 40 characters and choose a valid type.");
      const {data,error}=await client.from("categories").insert({user_id:user.id,name,type,is_default:false}).select("id,name,type,is_default").single();
      if(error)throw error;return data;
    },
    async renameCategory(id,newName){
      const {data:{user},error:userError}=await client.auth.getUser();
      if(userError)throw userError;if(!user)throw new Error("Please sign in first.");
      const name=String(newName||"").trim();if(!name||name.length>40)throw new Error("Category names must contain 1–40 characters.");
      const {data:current,error:readError}=await client.from("categories").select("id,name,type,is_default").eq("id",id).eq("user_id",user.id).single();
      if(readError)throw readError;if(!current)throw new Error("Category not found.");
      if(current.is_default)throw new Error("Default categories cannot be renamed.");
      const {data:duplicate,error:dupError}=await client.from("categories").select("id").eq("user_id",user.id).eq("type",current.type).ilike("name",name).neq("id",id).maybeSingle();
      if(dupError)throw dupError;if(duplicate)throw new Error("A category with this name already exists.");
      const {error:txError}=await client.from("transactions").update({category:name}).eq("user_id",user.id).eq("category",current.name).eq("type",current.type);
      if(txError)throw txError;
      const {error:budgetError}=await client.from("budgets").update({category:name}).eq("user_id",user.id).eq("category",current.name);
      if(budgetError)throw budgetError;
      const {data,error}=await client.from("categories").update({name}).eq("id",id).eq("user_id",user.id).select("id,name,type,is_default").single();
      if(error)throw error;return data;
    },
    async deleteCategory(id){
      const {data:{user},error:userError}=await client.auth.getUser();
      if(userError)throw userError;if(!user)throw new Error("Please sign in first.");
      const {data:current,error:readError}=await client.from("categories").select("id,name,type,is_default").eq("id",id).eq("user_id",user.id).single();
      if(readError)throw readError;if(!current)throw new Error("Category not found.");
      if(current.is_default)throw new Error("Default categories cannot be deleted.");
      const [tx,budget]=await Promise.all([
        client.from("transactions").select("id",{count:"exact",head:true}).eq("user_id",user.id).eq("category",current.name).eq("type",current.type),
        client.from("budgets").select("category",{count:"exact",head:true}).eq("user_id",user.id).eq("category",current.name)
      ]);
      if(tx.error)throw tx.error;if(budget.error)throw budget.error;
      if((tx.count||0)>0||(budget.count||0)>0)throw new Error("This category is used by transactions or budgets. Rename or reassign those records before deleting it.");
      const {error}=await client.from("categories").delete().eq("id",id).eq("user_id",user.id);
      if(error)throw error;return true;
    },
    async saveBudget(budget){
      const {data:{user},error:userError}=await client.auth.getUser();
      if(userError)throw userError;
      if(!user)throw new Error("Please sign in first.");
      const {data:row,error}=await client.from("budgets").upsert(
        {user_id:user.id,category:budget.category,monthly_limit:Number(budget.limit)},
        {onConflict:"user_id,category"}
      ).select("category,monthly_limit").single();
      if(error)throw error;
      const transactions=window.FINOVA_APP?.getData().transactions||[];
      const now=new Date();
      const monthKey=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");
      const spent=transactions.filter(t=>{const date=new Date(t.occurredAt);return t.type==="expense"&&t.category===row.category&&date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")===monthKey;}).reduce((sum,t)=>sum+Number(t.amount||0),0);
      return {name:row.category,limit:Number(row.monthly_limit),spent};
    },
    async insertTransaction(t){
      const {data,error:userError}=await client.auth.getUser();
      if(userError)throw userError;
      if(!data.user)throw new Error("Please sign in first.");
      const description=String(t?.name??"").trim().slice(0,100),category=String(t?.category??"Other").trim().slice(0,40),amount=Number(t?.amount);
      if(!description||/[\u0000-\u001f]/.test(description))throw new Error("Enter a valid transaction description.");
      if(!category||/[\u0000-\u001f]/.test(category))throw new Error("Choose a valid category.");
      if(!["income","expense"].includes(t?.type)||!Number.isFinite(amount)||amount<=0||amount>99999999999999)throw new Error("Enter a valid transaction type and positive amount.");
      const {data:row,error}=await client.from("transactions").insert({
        user_id:data.user.id,description,category,type:t.type,
        amount,occurred_at:new Date().toISOString()
      }).select("id,description,category,type,amount,occurred_at").single();
      if(error)throw error;
      return row;
    },
    async importTransactions(rows){
      const {data:{user},error:userError}=await client.auth.getUser();
      if(userError)throw userError;if(!user)throw new Error("Please sign in first.");
      if(!Array.isArray(rows)||!rows.length)throw new Error("There are no valid rows to import.");
      if(rows.length>500)throw new Error("Import is limited to 500 transactions at a time.");
      for(const row of rows){const description=String(row?.name??"").trim(),category=String(row?.category??"Other").trim();if(!row||!description||description.length>100||/[\u0000-\u001f]/.test(description)||!category||category.length>40||/[\u0000-\u001f]/.test(category)||!["income","expense"].includes(row.type)||!Number.isFinite(Number(row.amount))||Number(row.amount)<=0||Number(row.amount)>99999999999999||!Number.isFinite(new Date(row.occurred_at).getTime()))throw new Error("The statement contains an invalid transaction row. Nothing was imported.");}
      const {data:existing,error:readError}=await client.from("transactions").select("description,category,type,amount,occurred_at").eq("user_id",user.id).order("occurred_at",{ascending:false}).limit(5000);
      if(readError)throw readError;
      const key=row=>[String(row.description||"").trim().toLowerCase(),row.type,Number(row.amount).toFixed(2),new Date(row.occurred_at).toISOString().slice(0,10)].join("|");
      const seen=new Set((existing||[]).map(row=>key(row)));
      const fresh=[];
      let duplicates=0;
      for(const row of rows){
        const record={user_id:user.id,description:String(row.name).trim().slice(0,180),category:String(row.category||"UPI transfers").slice(0,40),type:row.type,amount:Number(row.amount),occurred_at:new Date(row.occurred_at).toISOString()};
        const signature=key(record);
        if(seen.has(signature)){duplicates++;continue;}
        seen.add(signature);fresh.push(record);
      }
      if(!fresh.length)return {imported:0,duplicates};
      const {data,error}=await client.from("transactions").insert(fresh).select("id");
      if(error)throw error;
      return {imported:(data||[]).length,duplicates};
    },
    async repairTransactionDescriptions(rows,onProgress){
      const report=message=>{if(typeof onProgress==="function")onProgress(message);};
      report("Checking your signed-in account…");
      const {data:{user},error:userError}=await client.auth.getUser();
      if(userError)throw userError;
      if(!user)throw new Error("Please sign in first.");
      if(!Array.isArray(rows)||!rows.length||rows.length>500)throw new Error("Preview the statement again before repairing saved descriptions.");
      let invalidRows=0;
      const preview=rows.flatMap(row=>{
        const dateValue=row?.occurred_at??row?.occurredAt??row?.date;
        let date=dateValue instanceof Date?dateValue:new Date(dateValue);
        if(!Number.isFinite(date.getTime())&&typeof dateValue==="string"){
          const m=dateValue.trim().match(/^(\\d{1,2})[\\/. -](\\d{1,2})[\\/. -](\\d{4})$/);
          if(m)date=new Date(Number(m[3]),Number(m[2])-1,Number(m[1]),12);
        }
        const name=String(row?.name??row?.description??"").replace(/[\\u0000-\\u001f\\u007f]/g," ").replace(/\\s+/g," ").trim().slice(0,180);
        const amount=Number(row?.amount),type=String(row?.type??"").toLowerCase();
        if(!name||!["income","expense"].includes(type)||!Number.isFinite(amount)||amount<=0||!Number.isFinite(date.getTime())){invalidRows++;return [];}
        return [{name,type,amount,day:date.toISOString().slice(0,10)}];
      });
      if(!preview.length)throw new Error("No valid preview rows were available for repair. No saved descriptions were changed.");
      report("Reading your saved transactions…");
      const {data:existing,error:readError}=await client.from("transactions").select("id,description,type,amount,occurred_at").eq("user_id",user.id).order("occurred_at",{ascending:false}).limit(5000);
      if(readError)throw readError;
      const key=row=>[row.type,Number(row.amount).toFixed(2),row.day||new Date(row.occurred_at).toISOString().slice(0,10)].join("|");
      report("Matching statement rows safely…");
      const previewGroups=new Map(),missingGroups=new Map();
      for(const row of preview){const k=key(row);if(!previewGroups.has(k))previewGroups.set(k,[]);previewGroups.get(k).push(row);}
      const missing=(existing||[]).filter(row=>{const description=String(row.description??"").trim();return !description||/^(?:undefined|null)$/i.test(description)||/^(?:aid\s+to|ayment\s+to|ent\s+to|ransferred\s+to|eceived\s+from|redited\s+from)\b/i.test(description);});
      for(const row of missing){const k=key(row);if(!missingGroups.has(k))missingGroups.set(k,[]);missingGroups.get(k).push(row);}
      let repaired=0,ambiguous=0,unmatched=0;
      let processed=0;
      for(const [k,targets] of missingGroups){
        const candidates=previewGroups.get(k)||[];
        if(targets.length!==1||candidates.length!==1){if(candidates.length||targets.length>1)ambiguous+=targets.length;else unmatched+=targets.length;continue;}
        const target=targets[0],description=candidates[0].name;
        report("Repairing matched descriptions ("+(processed+1)+" of "+missingGroups.size+")…");
        let updateQuery=client.from("transactions").update({description}).eq("id",target.id).eq("user_id",user.id);
        if(target.description===null)updateQuery=updateQuery.is("description",null);
        else updateQuery=updateQuery.eq("description",target.description);
        const {data:updated,error}=await updateQuery.select("id").maybeSingle();
        if(error)throw error;
        if(updated)repaired++;else unmatched++;
        processed++;
      }
      return {repaired,ambiguous,unmatched,invalidRows,remainingMissing:Math.max(0,missing.length-repaired)};
    },
    async updateTransaction(id,t){
      const {data,error:userError}=await client.auth.getUser();
      if(userError)throw userError;
      if(!data.user)throw new Error("Please sign in first.");
      const {data:row,error}=await client.from("transactions").update({
        description:t.name,category:t.category,type:t.type,amount:Number(t.amount)
      }).eq("id",id).eq("user_id",data.user.id)
        .select("id,description,category,type,amount,occurred_at").single();
      if(error)throw error;
      if(!row)throw new Error("Transaction not found or you do not have permission to edit it.");
      return row;
    },
    async deleteTransaction(id){
      const {data,error:userError}=await client.auth.getUser();
      if(userError)throw userError;
      if(!data.user)throw new Error("Please sign in first.");
      const {data:deleted,error}=await client.from("transactions").delete()
        .eq("id",id).eq("user_id",data.user.id).select("id").single();
      if(error)throw error;
      if(!deleted)throw new Error("Transaction not found or you do not have permission to delete it.");
      return deleted;
    },
    async refreshAccountData(){
      const {data,error}=await client.auth.getUser();
      if(error)throw error;
      if(!data.user)throw new Error("Please sign in again.");
      await loadUserData(data.user.id);
    }
  };
  (async()=>{
    if(!client){showGate();return;}
    // Subscribe before reading the session so a fast PASSWORD_RECOVERY event is not missed.
    client.auth.onAuthStateChange((event,session)=>{
      if(registrationInProgress)return;
      if(event==="PASSWORD_RECOVERY"){recoveryMode=true;setMode("reset");showGate();say("Choose a new password for your Nexaflow account.");return;}
      if(session?.user){if(event!=="SIGNED_OUT"){if(verified(session.user))showApp(session.user);else{client.auth.signOut();showGate();}}}
      else showGate();
    });
    const {data:{session}}=await client.auth.getSession();
    const recoveryLink=new URLSearchParams(window.location.hash.replace(/^#/,"")).get("type")==="recovery";
    if((recoveryMode||recoveryLink)&&session?.user){recoveryMode=true;setMode("reset");showGate();say("Choose a new password for your Nexaflow account.");}
    else if(session?.user&&verified(session.user))await showApp(session.user);else{if(session?.user)await client.auth.signOut();showGate();}
  })();
  setMode("signin");
})();