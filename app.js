let transactions = [];
let customers = [];
let users = [];

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}

function txRow(tx, withMenu=false) {
  const sign=tx.type==="income"?"+":"-";
  return `<tr><td><div class="tx-person"><span class="tx-avatar ${tx.type}">${tx.type==="income"?"↙":"↗"}</span><strong>${tx.name}</strong></div></td><td>${tx.category}</td><td>${tx.date}</td><td><span class="status">${tx.status}</span></td><td class="amount ${tx.type}">${sign} ${tx.amount.toLocaleString("ar-EG")} ج.م</td>${withMenu?'<td><button class="dots">•••</button></td>':""}</tr>`;
}
function renderTransactions(term="") {
  const filtered=transactions.filter(tx=>`${tx.name} ${tx.category}`.includes(term.trim()));
  document.getElementById("recentTransactions").innerHTML=transactions.slice(0,4).map(tx=>txRow(tx)).join("");
  document.getElementById("allTransactions").innerHTML=(filtered.length?filtered:[]).map(tx=>txRow(tx,true)).join("");
}
function renderCustomers() {
  document.getElementById("customerRows").innerHTML=customers.map(c=>{
    const value=typeof c.value==="number"?`${c.value.toLocaleString("ar-EG")} ج.م`:c.value;
    return `<tr><td><div class="tx-person"><span class="tx-avatar">${c.initial}</span><strong>${c.name}</strong></div></td><td>${c.type}</td><td>${value}</td><td>${c.date}</td><td><span class="status">${c.status}</span></td></tr>`;
  }).join("");
}
function renderUsers() {
  document.getElementById("userRows").innerHTML=users.map(u=>{
    const active=u.status==="نشط";
    return `<tr><td><div class="tx-person"><span class="tx-avatar">${escapeHtml(u.initial||[...u.name][0])}</span><strong>${escapeHtml(u.name)}</strong></div></td><td>${escapeHtml(u.email)}</td><td>${escapeHtml(u.role)}</td><td><span class="status ${active?"":"status-suspended"}">${escapeHtml(u.status)}</span></td><td><button class="staff-status-btn" data-staff-id="${Number(u.id)}" data-next-status="${active?"موقوف":"نشط"}">${active?"إيقاف الوصول":"تفعيل الحساب"}</button></td></tr>`;
  }).join("");
  document.getElementById("staffCount").textContent=String(users.length);
  document.getElementById("activeStaffCount").textContent=String(users.filter(u=>u.status==="نشط").length);
  document.getElementById("suspendedStaffCount").textContent=String(users.filter(u=>u.status!=="نشط").length);
}
function openView(id) {
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  document.querySelectorAll("[data-view]").forEach(n=>n.classList.toggle("active",n.dataset.view===id));
  document.getElementById("sidebar").classList.remove("open");
  window.scrollTo({top:0,behavior:"smooth"});
}
document.querySelectorAll("[data-view]").forEach(n=>n.addEventListener("click",()=>openView(n.dataset.view)));
document.querySelectorAll("[data-view-link]").forEach(n=>n.addEventListener("click",()=>openView(n.dataset.viewLink)));

const drawer=document.getElementById("drawer"),overlay=document.getElementById("overlay"),form=document.getElementById("entryForm"),fields=document.getElementById("formFields");
function openDrawer(type) {
  const configs={
    create:{eyebrow:"بيان مالي جديد",title:"إضافة حركة",fields:`<label>نوع الحركة<select id="txType"><option value="income">إيداع / دخل</option><option value="expense">مصروف</option><option value="investment">استثمار</option></select></label><label>البيان<input id="txName" required placeholder="مثال: دفعة عميل"></label><label>المبلغ بالجنيه المصري<input id="txAmount" required type="number" min="1" placeholder="0"></label><label>التصنيف<select id="txCategory"><option>مبيعات</option><option>تشغيل</option><option>استثمار</option><option>نثريات</option></select></label>`},
    customer:{eyebrow:"بيانات العميل",title:"عميل جديد",fields:'<label>اسم العميل<input id="customerName" required placeholder="اسم العميل أو الشركة"></label><label>نوع العميل<select id="customerType"><option>فرد</option><option>شركة</option></select></label><label>قيمة المحفظة التقديرية<input id="customerValue" type="number" min="0" placeholder="0"></label>'},
    staff:{eyebrow:"إدارة فريق حساب العميل",title:"إضافة موظف",fields:'<label>اسم الموظف<input id="userName" required placeholder="الاسم الكامل"></label><label>البريد الإلكتروني<input id="userEmail" required type="email" placeholder="name@raseed.com"></label><label>الصلاحية<select id="userRole"><option value="محاسب">محاسب — الحركات والعملاء والتقارير</option><option value="مدير محفظة">مدير محفظة — المحفظة والعملاء والتقارير</option><option value="قراءة فقط">قراءة فقط — عرض بيانات الحساب</option><option value="مدير الحساب">مدير الحساب — إدارة كاملة</option></select></label>'},
    asset:{eyebrow:"محفظة المستثمرين",title:"إضافة أصل",fields:'<label>اسم الأصل<input id="assetName" required placeholder="مثال: سندات حكومية"></label><label>قيمة الأصل<input id="assetValue" required type="number" min="1" placeholder="0"></label><label>نوع الأصل<select><option>أسهم</option><option>سندات</option><option>صناديق استثمارية</option><option>نقد</option></select></label>'},
    report:{eyebrow:"مخرجات مالية",title:"إنشاء تقرير",fields:'<label>نوع التقرير<select><option>تقرير التدفقات النقدية</option><option>تقرير المصروفات الشهرية</option><option>تقرير أداء المحفظة</option><option>ملخص الضرائب السنوي</option></select></label><label>الفترة<select><option>الشهر الحالي</option><option>آخر 3 أشهر</option><option>آخر 6 أشهر</option><option>السنة الحالية</option></select></label>'}
  };
  const c=configs[type]||configs.create;
  document.getElementById("drawerEyebrow").textContent=c.eyebrow;
  document.getElementById("drawerTitle").textContent=c.title;
  fields.innerHTML=c.fields;
  drawer.dataset.type=type;
  drawer.classList.add("open");overlay.classList.add("show");
}
function closeDrawer(){drawer.classList.remove("open");overlay.classList.remove("show")}
document.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>openDrawer(b.dataset.action)));
document.getElementById("closeDrawer").addEventListener("click",closeDrawer);overlay.addEventListener("click",closeDrawer);
document.getElementById("menuBtn").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));

form.addEventListener("submit",async event=>{
  event.preventDefault();
  const type=drawer.dataset.type;
  let successMessage="تمت الإضافة بنجاح";
  try {
    let endpoint="",payload={};
    if(type==="create"){
      endpoint="/api/transactions";
      payload={name:document.getElementById("txName").value,category:document.getElementById("txCategory").value,date:new Date().toLocaleDateString("ar-EG"),status:"مكتمل",amount:Number(document.getElementById("txAmount").value),type:document.getElementById("txType").value};
    }else if(type==="customer"){
      endpoint="/api/customers";
      payload={name:document.getElementById("customerName").value,type:document.getElementById("customerType").value,value:Number(document.getElementById("customerValue").value||0),date:"اليوم",status:"نشط"};
    }else if(type==="staff"){
      endpoint="/api/staff";
      payload={name:document.getElementById("userName").value,email:document.getElementById("userEmail").value,role:document.getElementById("userRole").value};
      successMessage="تم إنشاء حساب الموظف";
    }else if(type==="asset"){
      endpoint="/api/assets";
      payload={name:document.getElementById("assetName").value,value:Number(document.getElementById("assetValue").value),category:"أصول",change:0};
    }else if(type==="report"){
      const selects=document.querySelectorAll("#formFields select");
      endpoint="/api/reports";
      payload={name:selects[0]?.value||"تقرير مالي",period:selects[1]?.value||"الشهر الحالي"};
      successMessage="تم إنشاء التقرير بنجاح";
    }
    const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const data=await response.json();
    if(!response.ok) throw new Error(data.error||"تعذر حفظ البيانات");
    if(type==="create"){transactions.unshift(data);renderTransactions()}
    if(type==="customer"){customers.unshift(data);renderCustomers()}
    if(type==="staff"){
      users.unshift(data.employee);
      renderUsers();
      const credential=document.getElementById("staffCredential");
      credential.replaceChildren();
      const message=document.createElement("span");
      message.textContent=`تم إنشاء الحساب لـ ${data.employee.name}. كلمة المرور المؤقتة: `;
      const password=document.createElement("strong");
      password.textContent=data.temporary_password;
      const copy=document.createElement("button");
      copy.type="button";copy.className="staff-copy-btn";copy.dataset.copyPassword=data.temporary_password;copy.textContent="نسخ كلمة المرور";
      credential.append(message,password,copy);credential.classList.remove("hidden");
    }
    if(type==="asset"||type==="report") successMessage=type==="asset"?"تمت إضافة الأصل بنجاح":"تم إنشاء التقرير بنجاح";
    closeDrawer();showToast(successMessage);form.reset();
  } catch(error) {
    showToast(error.message||"تعذر حفظ البيانات");
  }
});

document.getElementById("userRows").addEventListener("click",async event=>{
  const button=event.target.closest("[data-staff-id]");
  if(!button) return;
  button.disabled=true;
  try {
    const response=await fetch(`/api/staff/${button.dataset.staffId}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:button.dataset.nextStatus})});
    const data=await response.json();
    if(!response.ok) throw new Error(data.error||"تعذر تحديث حالة الموظف");
    const employee=users.find(user=>user.id===Number(button.dataset.staffId));
    if(employee) employee.status=data.status;
    renderUsers();showToast(data.status==="نشط"?"تم تفعيل الحساب":"تم إيقاف وصول الموظف");
  } catch(error) {
    button.disabled=false;showToast(error.message||"تعذر تحديث حالة الموظف");
  }
});

document.getElementById("staffCredential").addEventListener("click",async event=>{
  const button=event.target.closest("[data-copy-password]");
  if(!button) return;
  try { await navigator.clipboard.writeText(button.dataset.copyPassword);showToast("تم نسخ كلمة المرور المؤقتة"); }
  catch { showToast("تعذر النسخ. انسخ كلمة المرور الظاهرة يدويًا قبل إغلاق هذه الرسالة"); }
});

document.getElementById("transactionSearch").addEventListener("input",e=>renderTransactions(e.target.value));
document.getElementById("globalSearch").addEventListener("keydown",e=>{
  if(e.key==="Enter"&&e.target.value.trim()){openView("transactions");document.getElementById("transactionSearch").value=e.target.value;renderTransactions(e.target.value)}
});
document.getElementById("notificationBtn").addEventListener("click",()=>showToast("لا توجد إشعارات جديدة"));
document.querySelectorAll(".download-btn").forEach(b=>b.addEventListener("click",()=>showToast(`جارٍ تحميل ${b.dataset.report}`)));
function showToast(message){
  const toast=document.getElementById("toast");document.getElementById("toastText").textContent=message;toast.classList.add("show");
  clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove("show"),2600);
}
async function loadDatabase() {
  try {
    const permissions=currentAccount?.permissions||{};
    const requests=[];
    if(permissions.transactions) requests.push(fetch("/api/transactions").then(async r=>{if(!r.ok)throw new Error((await r.json()).error);return ["transactions",await r.json()]}));
    if(permissions.customers) requests.push(fetch("/api/customers").then(async r=>{if(!r.ok)throw new Error((await r.json()).error);return ["customers",await r.json()]}));
    if(permissions.admin) requests.push(fetch("/api/staff").then(async r=>{if(!r.ok)throw new Error((await r.json()).error);return ["staff",await r.json()]}));
    const results=await Promise.all(requests);
    for(const [kind,data] of results){
      if(kind==="transactions") transactions=data;
      if(kind==="customers") customers=data;
      if(kind==="staff") users=data;
    }
  } catch (error) {
    showToast(error.message||"تعذر الاتصال بقاعدة البيانات");
  }
  renderTransactions();
  renderCustomers();
  renderUsers();
}

let currentAccount = null;

async function loadSession() {
  try {
    const response = await fetch("/api/auth/me");
    if (!response.ok) throw new Error("unauthenticated");
    const data = await response.json();
    currentAccount = data.account;
    document.body.classList.add("authenticated");
    applyAccountToPortal();
    await loadDatabase();
  } catch {
    document.body.classList.remove("authenticated");
  }
}

function applyAccountToPortal() {
  if (!currentAccount) return;
  document.getElementById("accountName").value = currentAccount.name || "";
  document.getElementById("accountEmail").value = currentAccount.email || "";
  document.getElementById("accountPhone").value = currentAccount.phone || "";
  document.getElementById("accountCompany").value = currentAccount.company || "";
  const initial = [...currentAccount.name][0] || "م";
  document.getElementById("accountAvatar").textContent = initial;
  document.querySelector(".profile .avatar").textContent = initial;
  document.querySelector(".profile-copy strong").textContent = currentAccount.name;
  document.querySelector(".profile-copy small").textContent = currentAccount.role;
  document.querySelector("#overview .page-heading h1").textContent = `صباح الخير، ${currentAccount.name} 👋`;
  const adminNav=document.querySelector('[data-view="admin"]');
  adminNav.hidden=!currentAccount.permissions?.admin;
  document.querySelector('#admin [data-action="staff"]').hidden=Boolean(currentAccount.owner_account_id);
  for(const [view,area] of [["transactions","transactions"],["customers","customers"],["portfolio","portfolio"],["reports","reports"]]){
    document.querySelector(`[data-view="${view}"]`).hidden=!currentAccount.permissions?.[area];
  }
  document.querySelector('[data-action="create"]').hidden=!currentAccount.permissions?.transactions;
  document.querySelector('#transactions [data-action="create"]').hidden=!currentAccount.permissions?.transactions;
  document.querySelector('#customers [data-action="customer"]').hidden=!currentAccount.permissions?.customers;
  document.querySelector('#portfolio [data-action="asset"]').hidden=!currentAccount.permissions?.portfolio;
  document.querySelector('#reports [data-action="report"]').hidden=!currentAccount.permissions?.reports;
}

document.querySelectorAll("[data-auth-tab]").forEach(tab => tab.addEventListener("click", () => {
  document.querySelectorAll("[data-auth-tab]").forEach(item => item.classList.toggle("active", item === tab));
  document.querySelectorAll(".auth-form").forEach(form => form.classList.remove("active"));
  document.getElementById(tab.dataset.authTab === "login" ? "loginForm" : "registerForm").classList.add("active");
}));

document.querySelectorAll("[data-toggle-password]").forEach(button => button.addEventListener("click", () => {
  const input = document.getElementById(button.dataset.togglePassword);
  input.type = input.type === "password" ? "text" : "password";
  button.textContent = input.type === "password" ? "عرض" : "إخفاء";
}));

document.getElementById("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const error = document.getElementById("loginError");
  error.textContent = "";
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: {"Content-Type":"application/json"},
    body: JSON.stringify({email:document.getElementById("loginEmail").value,password:document.getElementById("loginPassword").value})
  });
  const data = await response.json();
  if (!response.ok) { error.textContent = data.error || "تعذر تسجيل الدخول"; return; }
  currentAccount = data.account;
  document.body.classList.add("authenticated");
  applyAccountToPortal();
  await loadDatabase();
});

document.getElementById("registerForm").addEventListener("submit", async event => {
  event.preventDefault();
  const error = document.getElementById("registerError");
  error.textContent = "";
  const response = await fetch("/api/auth/register", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({
      name:document.getElementById("registerName").value,
      email:document.getElementById("registerEmail").value,
      company:document.getElementById("registerCompany").value,
      password:document.getElementById("registerPassword").value
    })
  });
  const data = await response.json();
  if (!response.ok) { error.textContent=data.error || "تعذر إنشاء الحساب"; return; }
  currentAccount=data.account;
  document.body.classList.add("authenticated");
  applyAccountToPortal();
  await loadDatabase();
});

document.getElementById("accountForm").addEventListener("submit", async event => {
  event.preventDefault();
  const response = await fetch("/api/account", {
    method:"PUT",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({
      name:document.getElementById("accountName").value,
      phone:document.getElementById("accountPhone").value,
      company:document.getElementById("accountCompany").value
    })
  });
  const data=await response.json();
  if (!response.ok) { showToast(data.error||"تعذر حفظ التغييرات"); return; }
  currentAccount=data.account;
  applyAccountToPortal();
  showToast("تم حفظ معلومات الحساب");
});

document.getElementById("passwordForm").addEventListener("submit", async event => {
  event.preventDefault();
  const password=document.getElementById("accountPassword").value;
  const confirm=document.getElementById("accountPasswordConfirm").value;
  if (password!==confirm) { showToast("كلمتا المرور غير متطابقتين"); return; }
  const response=await fetch("/api/account",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
  const data=await response.json();
  if (!response.ok) { showToast(data.error||"تعذر تغيير كلمة المرور"); return; }
  event.target.reset();
  showToast("تم تحديث كلمة المرور");
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
  await fetch("/api/auth/logout",{method:"POST"});
  document.body.classList.remove("authenticated");
  currentAccount=null;
});

loadSession();
