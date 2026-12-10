/* ===================================================================
   JALMITRA SAAS - STAFF APP MULTI-TENANT, BRANDING & PASSBOOK ENGINE
   File 1 of 2: staff-saas.js (v3.7.0 - Log-Driven Attendance Bonus & Clean Passbook)
   =================================================================== */

const API_URL = "https://script.google.com/macros/s/AKfycbxTzRuoHBEUEM9GJSLFwxMwZzaroIYRANnIgJP7OCHWX_lkeP1cHv9SfK9sMF9vNz3X/exec";
const SAAS_MASTER_API_URL = "https://script.google.com/macros/s/AKfycbwkkxVOz-Ajw_SSKCXdLnoUkmwNu3Dj09iFme-0AgL_6yebEfzgd-TtwTUsVIPVfrBzVg/exec";

let currentStaffPlantId = localStorage.getItem('bp_staff_plant_id') || "BP000001";
let currentStaffSheetId = localStorage.getItem('bp_staff_sheet_id') || "";

let staffPlantProfile = {
  plant_id: "BP000001", plant_name: "भारत पेयजल", owner_name: "Plant Owner",
  mobile: "7860393198", email: "hi@bharatpeyjal.in.net", helpline: "7860393198",
  city_address: "हरदोई, उत्तर प्रदेश (पिन: 241001)", logo_url: "", sheet_id: "",
  status: "Active", is_blocked: false, is_expired: false
};

function formatHeaderPlantName(rawName, maxChars = 18) {
  const clean = String(rawName || "भारत पेयजल").trim().replace(/\s+/g, " ");
  return clean.length <= maxChars ? clean : clean.slice(0, maxChars - 1).trim() + "…";
}

function formatStaffCategoryDisplay(rawCategory) {
  return String(rawCategory || '')
    .replace(/\s*\[\+Regular\]/gi, ' (+)')
    .replace(/\s*\[\+Alt Bonus\]/gi, ' (+)')
    .replace(/\s*\[-Advance\]/gi, ' (-)')
    .replace(/\s*\[-Missed\]/gi, ' (-)')
    .replace(/\s*\[-Penalty\]/gi, ' (-)')
    .replace(/\s*\[Half Day\]/gi, '')
    .trim();
}

function isAttendanceBonusCategory(rawCat) {
  const low = String(rawCat || '').toLowerCase();
  return low.includes('attendance') || low.includes('हाज़िरी') || low.includes('हाजिरी') || low.includes('उपस्थिति');
}

function classifyStaffLogCategory(rawCat) {
  const raw = String(rawCat || '').trim();
  const cleanName = formatStaffCategoryDisplay(raw).replace(/\s*\([+\-]\)\s*$/, '').trim();
  if (isAttendanceBonusCategory(raw)) {
    return { isCustom: false, isAttendanceBonus: true, customType: 'plus', displayName: cleanName };
  }
  if (/\[\+alt bonus\]/i.test(raw)) return { isCustom: true, isAttendanceBonus: false, customType: 'plus', displayName: cleanName };
  if (/\[-penalty\]/i.test(raw)) return { isCustom: true, isAttendanceBonus: false, customType: 'minus', displayName: cleanName };
  return { isCustom: false, isAttendanceBonus: false, customType: '', displayName: cleanName };
}

function getStaffLogStyle(category, amount) {
  const catL = String(category || '').toLowerCase();
  if (catL.includes('छुट्टी') || catL.includes('leave') || catL.includes('missed') || catL.includes('damage') || catL.includes('penalty') || catL.includes('lost') || catL.includes('नुकसान') || catL.includes('हर्जाना')) {
    return { badgeClass: 'bg-rose-100 text-rose-700', amtColor: 'text-rose-600', amtText: `-₹${Number(amount || 0).toLocaleString('en-IN')}` };
  }
  if (catL.includes('advance') || catL.includes('एडवांस')) {
    return { badgeClass: 'bg-amber-100 text-amber-800', amtColor: 'text-amber-700', amtText: `-₹${Number(amount || 0).toLocaleString('en-IN')}` };
  }
  if (catL.includes('half') || catL.includes('हाफ')) {
    return { badgeClass: 'bg-purple-100 text-purple-700', amtColor: 'text-purple-700', amtText: Number(amount) > 0 ? `-₹${Number(amount).toLocaleString('en-IN')}` : 'Auto (आधा दिन)' };
  }
  if (isAttendanceBonusCategory(catL) || catL.includes('टारगेट') || catL.includes('target') || catL.includes('regular') || catL.includes('alternate') || catL.includes('alt') || catL.includes('रेगुलर') || catL.includes('अल्टरनेटिव')) {
    return { badgeClass: 'bg-emerald-100 text-emerald-700', amtColor: 'text-emerald-600', amtText: `+₹${Number(amount || 0).toLocaleString('en-IN')}` };
  }
  return { badgeClass: 'bg-slate-100 text-slate-700', amtColor: 'text-slate-800', amtText: `₹${Number(amount || 0).toLocaleString('en-IN')}` };
}

// ================= 1. INITIALIZE MULTI-TENANT UI & URL PARAMS =================
function initStaffSaaSEngine() {
  const poweredBrandEl = document.querySelector('.powered-brand');
  if (poweredBrandEl) poweredBrandEl.textContent = "JalMitra SaaS";

  const headerLogoImg = document.querySelector('#appHeader img');
  if (headerLogoImg && !document.getElementById('headerPlantName')) {
    const logoContainer = headerLogoImg.parentElement;
    if (logoContainer) {
      logoContainer.classList.add('gap-2', 'min-w-0');
      headerLogoImg.className = 'h-8 w-8 rounded-lg object-contain shrink-0';
      const textWrap = document.createElement('div');
      textWrap.className = 'leading-tight min-w-0';
      textWrap.innerHTML = `
        <span id="headerPlantName" class="block font-extrabold text-brand-blue text-[13.5px] sm:text-base tracking-tight truncate max-w-[145px] sm:max-w-[220px]">भारत पेयजल</span>
        <span id="headerPlantSub" class="block text-[9.5px] font-semibold text-slate-500 truncate max-w-[145px] sm:max-w-[220px]">जल मित्र ऐप</span>
      `;
      logoContainer.appendChild(textWrap);
    }
  }

  const urlParams = new URLSearchParams(window.location.search);
  const urlPlantId = (urlParams.get('plantId') || urlParams.get('plant') || '').trim().toUpperCase();
  const urlStaffId = (urlParams.get('id') || urlParams.get('staffId') || '').trim();

  if (urlPlantId) {
    currentStaffPlantId = urlPlantId;
    localStorage.setItem('bp_staff_plant_id', currentStaffPlantId);
  }

  const plantInput = document.getElementById('inputPlantId');
  if (plantInput) {
    plantInput.value = currentStaffPlantId;
    plantInput.addEventListener('change', () => {
      const val = plantInput.value.trim().toUpperCase();
      if (val && val.length >= 4) verifyAndLoadStaffPlant(val, true);
    });
  }

  const idInput = document.getElementById('inputId');
  if (urlStaffId && idInput) idInput.value = urlStaffId;

  const cached = localStorage.getItem('bp_staff_plant_profile');
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (parsed && parsed.plant_id === currentStaffPlantId) {
        staffPlantProfile = { ...staffPlantProfile, ...parsed };
      }
    } catch (e) {}
  }

  applyStaffPlantBranding();
  if (urlPlantId) verifyAndLoadStaffPlant(urlPlantId, true);
}

// ================= 2. FETCH & VERIFY PLANT FROM SAAS MASTER =================
async function verifyAndLoadStaffPlant(plantIdInput, silent = false) {
  const cleanPlantId = String(plantIdInput || currentStaffPlantId || "BP000001").trim().toUpperCase();
  try {
    const url = `${SAAS_MASTER_API_URL}?action=client_auth_check&plantId=${encodeURIComponent(cleanPlantId)}&verifyPin=false&_t=${Date.now()}`;
    const res = await fetch(url).then(r => r.json());

    if (!res.success || !res.plant) {
      return { success: false, message: res.message || `यह Plant ID (${cleanPlantId}) रजिस्टर्ड नहीं है!` };
    }

    const p = res.plant;
    currentStaffPlantId = p.plant_id || cleanPlantId;
    currentStaffSheetId = p.sheet_id || "";
    staffPlantProfile = { ...staffPlantProfile, ...p };

    localStorage.setItem('bp_staff_plant_id', currentStaffPlantId);
    localStorage.setItem('bp_staff_sheet_id', currentStaffSheetId);
    localStorage.setItem('bp_staff_plant_profile', JSON.stringify(staffPlantProfile));

    applyStaffPlantBranding();

    if (p.is_blocked) return { success: false, message: `⛔ आपके प्लांट (${p.plant_name}) का खाता होल्ड पर है। कृपया अपने प्लांट मालिक से संपर्क करें।` };
    if (p.is_expired) return { success: false, message: `⚠️ आपके आर.ओ. प्लांट (${p.plant_name}) का सब्सक्रिप्शन समाप्त हो गया है।` };

    return { success: true, plant: staffPlantProfile };
  } catch (err) {
    return { success: true, plant: staffPlantProfile };
  }
}

// ================= 3. DYNAMIC PLANT BRANDING =================
function applyStaffPlantBranding() {
  const pId = (staffPlantProfile.plant_id || currentStaffPlantId || "BP000001").toUpperCase();
  const pName = staffPlantProfile.plant_name || "भारत पेयजल";
  const pOwner = staffPlantProfile.owner_name || "";
  const pCity = staffPlantProfile.city_address || "हरदोई, उत्तर प्रदेश (पिन: 241001)";
  const pHelp = staffPlantProfile.helpline || staffPlantProfile.mobile || "7860393198";
  const pEmail = staffPlantProfile.email || "";
  const customLogo = (staffPlantProfile.logo_url || "").trim();
  const isDefaultPlant = (pId === "BP000001");

  const hasCustomLogo = Boolean(customLogo && (/^https?:\/\//i.test(customLogo) || /^data:image\//i.test(customLogo)));
  const activeLogoSrc = hasCustomLogo ? customLogo : (isDefaultPlant ? "logo.png" : "app-icon.png");
  const fallbackLogoSrc = isDefaultPlant ? "logo.png" : "app-icon.png";

  document.title = `जल मित्र - ${pName}`;
  const poweredBrandEl = document.querySelector('.powered-brand');
  if (poweredBrandEl) poweredBrandEl.textContent = "JalMitra SaaS";

  const headerLogoImg = document.querySelector('#appHeader img');
  if (headerLogoImg) {
    headerLogoImg.src = activeLogoSrc;
    headerLogoImg.alt = pName;
    headerLogoImg.onerror = function () { this.src = fallbackLogoSrc; };
  }

  const headerNameEl = document.getElementById('headerPlantName');
  const headerSubEl = document.getElementById('headerPlantSub');
  if (headerNameEl) { headerNameEl.textContent = formatHeaderPlantName(pName, 18); headerNameEl.title = pName; }
  if (headerSubEl) { headerSubEl.textContent = pOwner && pOwner !== "Plant Owner" ? formatHeaderPlantName(`जल मित्र • ${pOwner}`, 22) : "जल मित्र ऐप"; }

  const cleanPhone = String(pHelp).replace(/[^\d+]/g, '');
  const telHref = cleanPhone ? `tel:${cleanPhone.startsWith('+') ? cleanPhone : '+91' + cleanPhone.slice(-10)}` : 'tel:+917860393198';

  const headerCallBtn = document.getElementById('headerCallBtn');
  if (headerCallBtn) headerCallBtn.href = telHref;

  const sidePlantNameEl = document.getElementById('sidePlantName');
  const sidePlantOwnerEl = document.getElementById('sidePlantOwner');
  const sidePlantCityEl = document.getElementById('sidePlantCity');
  const sideHelplineLink = document.getElementById('sideHelplineLink');
  const sideHelplineText = document.getElementById('sideHelplineText');

  if (sidePlantNameEl) sidePlantNameEl.textContent = `${pName} (${pId})`;
  if (sidePlantOwnerEl) {
    if (pOwner && pOwner !== "Plant Owner") { sidePlantOwnerEl.textContent = `संचालक: ${pOwner}`; sidePlantOwnerEl.classList.remove('hidden'); }
    else sidePlantOwnerEl.classList.add('hidden');
  }
  if (sidePlantCityEl) sidePlantCityEl.textContent = `📍 ${pCity}`;
  if (sideHelplineLink) sideHelplineLink.href = telHref;
  if (sideHelplineText) sideHelplineText.textContent = `हेल्पलाइन (${pHelp})`;

  const sideInstaLink = document.getElementById('sideInstaLink');
  if (sideInstaLink) sideInstaLink.classList.toggle('hidden', !isDefaultPlant);

  const sideFooterP = document.getElementById('sideFooterBrand');
  if (sideFooterP) sideFooterP.textContent = `🇮🇳 ${pName} • जल मित्र ऐप`;

  const idCardCapture = document.getElementById('digitalIdCardCapture');
  if (idCardCapture) {
    const idLogoImg = idCardCapture.querySelector('.bg-gradient-to-br img');
    if (idLogoImg) { idLogoImg.src = activeLogoSrc; idLogoImg.onerror = function () { this.src = fallbackLogoSrc; }; }
    const idHeaderTitle = idCardCapture.querySelector('.bg-gradient-to-br .font-extrabold');
    if (idHeaderTitle) idHeaderTitle.textContent = pName;
    const idSealText = idCardCapture.querySelector('.text-slate-700.font-bold');
    if (idSealText) idSealText.textContent = `${pName} सत्यापित`;
    const idSignTitle = idCardCapture.querySelector('.italic.font-extrabold');
    if (idSignTitle) idSignTitle.textContent = pName;
    const idBottomBoxPs = idCardCapture.querySelectorAll('.bg-\\[\\#003366\\] p');
    if (idBottomBoxPs && idBottomBoxPs.length >= 2) {
      idBottomBoxPs[0].textContent = `🇮🇳 ${pName} परिवार के गौरवशाली सदस्य`;
      idBottomBoxPs[1].textContent = isDefaultPlant ? `हेल्पलाइन: ${pHelp} • इंस्टाग्राम: @bharatpeyjal` : `हेल्पलाइन: ${pHelp} • ${pCity}`;
    }
  }

  const slipCapture = document.getElementById('salarySlipCapture');
  if (slipCapture) {
    const slipLogoImg = slipCapture.querySelector('.border-b-2 img');
    if (slipLogoImg) { slipLogoImg.src = activeLogoSrc; slipLogoImg.onerror = function () { this.src = fallbackLogoSrc; }; }
    const slipHeaderPs = slipCapture.querySelectorAll('.border-b-2 p');
    if (slipHeaderPs && slipHeaderPs.length >= 2) {
      slipHeaderPs[0].textContent = `${pName} | ${pCity}`;
      slipHeaderPs[1].textContent = `हेल्पलाइन: ${pHelp}` + (pEmail ? ` | ईमेल: ${pEmail}` : ` | Plant ID: ${pId}`);
    }
    const gridStrongEls = slipCapture.querySelectorAll('.grid-cols-2.border-b strong');
    if (gridStrongEls && gridStrongEls.length >= 4) gridStrongEls[3].textContent = `${pCity} 🇮🇳`;
    const stampSpans = slipCapture.querySelectorAll('.border-slate-300 span');
    if (stampSpans && stampSpans.length >= 2) {
      const words = pName.toUpperCase().split(/\s+/).filter(Boolean);
      stampSpans[0].textContent = words[0] || "BHARAT";
      stampSpans[1].textContent = words.slice(1, 3).join(" ") || "PEYJAL";
    }
  }

  const journeyTitle = document.querySelector('#view-increment h6');
  if (journeyTitle) journeyTitle.textContent = `${pName} के साथ मेरा सफर`;
}

// ================= 4. PASSBOOK REGISTER & SMART LOG-DRIVEN ATTENDANCE ENGINE =================
function injectPassbookRegisterUI() {
  const salaryView = document.getElementById('view-salary');
  if (!salaryView || document.getElementById('staffSalaryModeSwitcher')) return;

  const firstCard = salaryView.firstElementChild;
  const oldSummaryCard = firstCard ? firstCard.nextElementSibling : null;
  if (oldSummaryCard) oldSummaryCard.id = 'staffSummary1to9Card';

  const switcherCard = document.createElement('div');
  switcherCard.id = 'staffSalaryModeSwitcher';
  switcherCard.className = 'bg-white rounded-2xl p-1.5 border border-slate-200/90 shadow-sm grid grid-cols-2 gap-1.5';
  switcherCard.innerHTML = `
    <button id="btnModePassbook" type="button" onclick="setSalaryViewMode('passbook')" class="py-2 px-2.5 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 bg-brand-blue text-white shadow-sm">
      <i class="fa-solid fa-book-open"></i><span>डेली डायरी (रजिस्टर)</span>
    </button>
    <button id="btnModeSummary" type="button" onclick="setSalaryViewMode('summary')" class="py-2 px-2.5 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 bg-slate-100 text-slate-600">
      <i class="fa-solid fa-list-ol"></i><span>कैटेगरी हिसाब (1-9)</span>
    </button>
  `;

  const passbookDiv = document.createElement('div');
  passbookDiv.id = 'staffPassbookSection';
  passbookDiv.className = 'space-y-2.5';
  passbookDiv.innerHTML = `
    <div class="bg-white rounded-2xl p-3 border border-slate-200/90 shadow-sm space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <h6 class="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
          <i class="fa-solid fa-book-open text-emerald-600"></i>
          <span>डेली डायरी / रजिस्टर हिसाब (Passbook)</span>
        </h6>
        <span id="staffLogCountBadge" class="text-[10px] font-bold bg-blue-50 text-brand-blue border border-blue-200 px-2 py-0.5 rounded-full whitespace-nowrap">0 एंट्री</span>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div class="relative">
          <select id="salaryTabMonthSelector" onchange="onMonthChange(this.value)" class="w-full bg-blue-50/80 border border-blue-200 rounded-xl px-2.5 py-2 text-xs font-extrabold text-brand-blue outline-none"></select>
        </div>
        <select id="staffLogFilterCat" onchange="renderStaffPassbookLogs()" class="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-700 outline-none">
          <option value="ALL">सभी कैटेगरी</option>
          <option value="bonus">इनाम / हाज़िरी / बोनस (+)</option>
          <option value="advance">Advance / खर्चा (-)</option>
          <option value="leave">छुट्टी / हाफ डे कटौती (-)</option>
          <option value="penalty">Penalty / नुकसान (-)</option>
          <option value="missed">Missed Delivery (-)</option>
        </select>
      </div>
      <div class="bg-slate-50 border border-slate-200/90 rounded-2xl p-2.5 space-y-1.5">
        <div class="grid grid-cols-3 gap-1.5 text-center">
          <div class="bg-emerald-50/80 border border-emerald-200 rounded-xl p-2">
            <span class="block text-[9.5px] font-bold text-emerald-800">कुल इंसेंटिव/बोनस</span>
            <strong id="stLogSumInc" class="text-xs font-extrabold text-emerald-600">+₹0</strong>
          </div>
          <div class="bg-amber-50/80 border border-amber-200 rounded-xl p-2">
            <span class="block text-[9.5px] font-bold text-amber-800">कुल एडवांस</span>
            <strong id="stLogSumAdv" class="text-xs font-extrabold text-amber-700">-₹0</strong>
          </div>
          <div class="bg-rose-50/80 border border-rose-200 rounded-xl p-2">
            <span class="block text-[9.5px] font-bold text-rose-800">कुल कटौती</span>
            <strong id="stLogSumCut" class="text-xs font-extrabold text-rose-600">-₹0</strong>
            <span id="stLogSumHalfNote" class="hidden block text-[8.5px] font-bold text-purple-700 leading-tight mt-0.5">0 हाफ डे</span>
          </div>
        </div>
        <p class="text-[10px] text-slate-400 font-semibold text-center pt-0.5">💡 पूरी डिटेल व कारण पढ़ने के लिए किसी भी एंट्री पर टैप करें</p>
      </div>
    </div>
    <div id="staffPassbookListContainer" class="space-y-2"></div>
    <div id="staffPassbookEmptyBox" class="hidden bg-white rounded-2xl p-5 border border-slate-200 text-center">
      <p class="text-xs font-bold text-slate-400">इस श्रेणी में कोई एंट्री दर्ज नहीं है।</p>
    </div>
    <div class="bg-blue-50/80 rounded-2xl px-3.5 py-3 border border-blue-200/80 shadow-sm">
      <div class="flex items-center justify-between">
        <span class="font-extrabold text-xs text-brand-blue">कुल शुद्ध देय (Net Payable)</span>
        <span class="font-extrabold text-lg text-brand-blue" id="passbookNetPayBottom">₹0</span>
      </div>
      <div class="flex items-center justify-between text-[11px] font-bold mt-1 pt-1 border-t border-blue-200/60">
        <span class="text-emerald-700">भुगतान हुआ: <strong id="passbookPaidText">₹0</strong></span>
        <span class="text-rose-600">बकाया: <strong id="passbookDueText">₹0</strong></span>
      </div>
    </div>
  `;

  if (firstCard && firstCard.nextSibling) {
    salaryView.insertBefore(switcherCard, firstCard.nextSibling);
    salaryView.insertBefore(passbookDiv, switcherCard.nextSibling);
  } else {
    salaryView.appendChild(switcherCard);
    salaryView.appendChild(passbookDiv);
  }

  const item5Row = document.getElementById('item5')?.closest('.px-3\\.5');
  if (item5Row && !document.getElementById('staffCustomPlusContainer')) {
    const customPlusBox = document.createElement('div');
    customPlusBox.id = 'staffCustomPlusContainer';
    customPlusBox.className = 'divide-y divide-emerald-100 bg-emerald-50/40';
    item5Row.parentNode.insertBefore(customPlusBox, item5Row.nextSibling);
  }

  const item9Row = document.getElementById('item9')?.closest('.px-3\\.5');
  if (item9Row && !document.getElementById('staffCustomMinusContainer')) {
    const customMinusBox = document.createElement('div');
    customMinusBox.id = 'staffCustomMinusContainer';
    customMinusBox.className = 'divide-y divide-rose-100 bg-rose-50/40';
    item9Row.parentNode.insertBefore(customMinusBox, item9Row.nextSibling);
  }

  if (!document.getElementById('staffLogDetailModal')) {
    const modal = document.createElement('div');
    modal.id = 'staffLogDetailModal';
    modal.className = 'fixed inset-0 bg-slate-900/75 backdrop-blur-sm z-50 hidden items-center justify-center p-4 overflow-y-auto';
    modal.onclick = (e) => { if (e.target === modal) closeStaffLogDetailModal(); };
    modal.innerHTML = `
      <div class="bg-white w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl my-auto border border-slate-100">
        <div class="bg-gradient-to-r from-[#002244] via-[#003366] to-[#0284c7] text-white px-5 py-3.5 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <span class="block text-[9.5px] font-bold uppercase tracking-wider text-amber-300">📒 डायरी एंट्री विवरण</span>
            <h5 id="sldStaffTitle" class="font-extrabold text-sm truncate">जल मित्र हिसाब</h5>
          </div>
          <button type="button" onclick="closeStaffLogDetailModal()" class="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white shrink-0"><i class="fa-solid fa-xmark text-base"></i></button>
        </div>
        <div class="p-5 space-y-3 text-xs">
          <div class="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-2xl p-3">
            <div><span class="block text-[10px] font-bold text-slate-500">कैटेगरी</span><span id="sldCategoryBadge" class="inline-block mt-1 text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full bg-blue-100 text-brand-blue">---</span></div>
            <div class="text-right"><span class="block text-[10px] font-bold text-slate-500">रकम (Amount)</span><strong id="sldAmount" class="block text-xl font-extrabold text-slate-900 mt-0.5">₹0</strong></div>
          </div>
          <div class="grid grid-cols-2 gap-2 text-[11px]">
            <div class="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5"><span class="block text-[9.5px] font-bold text-slate-400">तारीख / अवधि</span><strong id="sldDate" class="text-slate-800 font-bold">---</strong></div>
            <div class="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5"><span class="block text-[9.5px] font-bold text-slate-400">वेतन माह (Month)</span><strong id="sldMonth" class="text-slate-800 font-bold">---</strong></div>
          </div>
          <div class="bg-slate-50 border border-slate-200/80 rounded-xl p-3"><span class="block text-[10px] font-bold text-slate-500 mb-1">पूरा विवरण / किस बात का पैसा है:</span><p id="sldCustomer" class="text-xs font-extrabold text-slate-900 break-words leading-relaxed">---</p></div>
          <div id="sldRemarksWrap" class="hidden bg-amber-50/70 border border-amber-200 rounded-xl p-3"><span class="block text-[10px] font-bold text-amber-800 mb-1">अतिरिक्त नोट / रिमार्क्स:</span><p id="sldRemarks" class="text-xs font-semibold text-amber-950 break-words leading-relaxed">---</p></div>
          <button type="button" onclick="closeStaffLogDetailModal()" class="w-full bg-brand-blue text-white py-2.5 rounded-xl font-bold text-xs shadow transition active:scale-95">ठीक है (बंद करें)</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
  }

  setSalaryViewMode(currentSalaryViewMode);
}

function setSalaryViewMode(mode) {
  currentSalaryViewMode = (mode === 'summary') ? 'summary' : 'passbook';
  localStorage.setItem('bp_staff_salary_view_mode', currentSalaryViewMode);

  const passbookSec = document.getElementById('staffPassbookSection');
  const summaryCard = document.getElementById('staffSummary1to9Card');
  const btnPass = document.getElementById('btnModePassbook');
  const btnSum = document.getElementById('btnModeSummary');

  const activeCls = "py-2 px-2.5 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 bg-brand-blue text-white shadow-sm";
  const inactiveCls = "py-2 px-2.5 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 bg-slate-100 text-slate-600 hover:bg-slate-200/70";

  if (currentSalaryViewMode === 'passbook') {
    if (passbookSec) passbookSec.classList.remove('hidden');
    if (summaryCard) summaryCard.classList.add('hidden');
    if (btnPass) btnPass.className = activeCls;
    if (btnSum) btnSum.className = inactiveCls;
    renderStaffPassbookLogs();
  } else {
    if (passbookSec) passbookSec.classList.add('hidden');
    if (summaryCard) summaryCard.classList.remove('hidden');
    if (btnSum) btnSum.className = activeCls;
    if (btnPass) btnPass.className = inactiveCls;
  }
}

// Reconciles month data with logs: Separates Attendance Bonus logs -> md.attendanceBonus, Custom (+) -> customPlusList, Custom (-) -> customMinusList
function reconcileStaffMonthsWithLogs(monthMap, staffLogs) {
  Object.keys(monthMap).forEach(mKey => {
    const md = monthMap[mKey];
    const mLower = String(mKey).toLowerCase();
    const mLogs = staffLogs.filter(l => {
      const lm = String(l.month || '').toLowerCase();
      return lm.includes(mLower) || mLower.includes(lm);
    });

    const realAltList = [], customPlusList = [], customMinusList = [];
    let realAltTotal = 0, customPlusTotal = 0, customMinusTotal = 0, logAttendanceBonus = 0;

    mLogs.forEach(l => {
      const info = classifyStaffLogCategory(l.category);
      const amt = Number(l.amount || 0);
      const entry = { date: l.date, catName: info.displayName, customer: l.customer || 'विवरण', remarks: l.remarks || '', amount: amt };

      if (info.isAttendanceBonus) {
        // Plant Owner added Attendance Bonus via Category -> Route directly to Point 5 (100% हाज़िरी इनाम)!
        logAttendanceBonus += amt;
      } else if (info.isCustom && info.customType === 'plus') {
        customPlusList.push(entry);
        customPlusTotal += amt;
      } else if (info.isCustom && info.customType === 'minus') {
        customMinusList.push(entry);
        customMinusTotal += amt;
      } else {
        const cLow = String(l.category || '').toLowerCase();
        if (cLow.includes('alt') || cLow.includes('अल्टरनेटिव')) {
          realAltList.push({ date: l.date, customer: l.customer, amount: amt });
          realAltTotal += amt;
        }
      }
    });

    md.altList = realAltList;
    md.altIncentiveTotal = realAltTotal;
    md.customPlusList = customPlusList;
    md.customPlusTotal = customPlusTotal;
    md.customMinusList = customMinusList;
    md.customMinusTotal = customMinusTotal;
    md.attendanceBonus = logAttendanceBonus;
    md.standardDamagePenalty = Math.max(0, Number(md.damagePenalty || 0) - customMinusTotal);

    // Recalculate totalIncentive & inHand using strictly Log-Driven Attendance Bonus (No automatic ₹200!)
    const regInc = Number(md.regIncentiveTotal || 0);
    const targetBonus = Number(md.bookingPercentBonus || 0);
    md.totalIncentive = regInc + realAltTotal + customPlusTotal + targetBonus + logAttendanceBonus;
    md.inHand = (Number(md.baseSalary || 0) + md.totalIncentive) - (Number(md.totalPenalties || 0) + Number(md.advanceTaken || 0));
  });
}

function getOrComputeStaffMonthData(m) {
  if (globalMonthMap[m]) return globalMonthMap[m];
  const mLower = String(m || '').toLowerCase();
  const mLogs = globalStaffLogs.filter(l => {
    const lm = String(l.month || '').toLowerCase();
    return lm.includes(mLower) || mLower.includes(lm);
  });

  const regList = [], altList = [], halfDayList = [], customPlusList = [], customMinusList = [];
  let regInc = 0, altInc = 0, customPlusTotal = 0, customMinusTotal = 0, logAttBonus = 0;
  let missedTotal = 0, missedCount = 0, advTotal = 0, dmgTotal = 0;

  mLogs.forEach(l => {
    const info = classifyStaffLogCategory(l.category);
    const c = String(l.category || '').toLowerCase();
    const amt = Number(l.amount || 0);
    const entry = { date: l.date, catName: info.displayName, customer: l.customer || 'विवरण', remarks: l.remarks || '', amount: amt };

    if (info.isAttendanceBonus) {
      logAttBonus += amt;
    } else if (info.isCustom && info.customType === 'plus') {
      customPlusList.push(entry); customPlusTotal += amt;
    } else if (info.isCustom && info.customType === 'minus') {
      customMinusList.push(entry); customMinusTotal += amt;
    } else if (c.includes('damage') || c.includes('penalty') || c.includes('lost') || c.includes('नुकसान') || c.includes('हर्जाना')) {
      dmgTotal += amt;
    } else if (c.includes('missed') || c.includes('छूटी') || c.includes('पानी')) {
      missedTotal += amt; missedCount++;
    } else if (c.includes('regular') || c.includes('रेगुलर')) {
      regList.push(entry); regInc += amt;
    } else if (c.includes('alt') || c.includes('अल्टरनेटिव')) {
      altList.push(entry); altInc += amt;
    } else if (c.includes('advance') || c.includes('एडवांस')) {
      advTotal += amt;
    } else if (c.includes('half') || c.includes('हाफ')) {
      halfDayList.push(entry);
    }
  });

  const totalInc = regInc + altInc + customPlusTotal + logAttBonus;
  const totalPen = missedTotal + dmgTotal + customMinusTotal;

  return {
    month: m, baseSalary: 0, bookingPercentBonus: 0, leaveDays: halfDayList.length * 0.5,
    fullLeaveDays: 0, halfDays: halfDayList.length, halfDayList, leaveCut: 0,
    missedDeliveries: missedTotal, missedCount, damagePenalty: dmgTotal + customMinusTotal,
    standardDamagePenalty: dmgTotal, advanceTaken: advTotal, regList, altList,
    regIncentiveTotal: regInc, altIncentiveTotal: altInc, customPlusList, customPlusTotal,
    customMinusList, customMinusTotal, attendanceBonus: logAttBonus, totalIncentive: totalInc,
    totalPenalties: totalPen, inHand: Math.max(0, totalInc - (totalPen + advTotal)), paidAmount: 0
  };
}

// Updates the Dashboard "हाज़िरी रिकॉर्ड" Card & Point 5 text cleanly based on Log-Driven Attendance Bonus!
function syncAttendanceCardStatus(d) {
  if (!d) return;
  const totalLeave = Number(d.leaveDays || 0);
  const halfDaysCount = d.halfDays !== undefined ? Number(d.halfDays) : (totalLeave % 1 !== 0 ? 1 : 0);
  const fullLeavesCount = d.fullLeaveDays !== undefined ? Number(d.fullLeaveDays) : Math.max(0, Math.floor(totalLeave - (halfDaysCount * 0.5)));
  const attBonus = Number(d.attendanceBonus || 0);

  let leaveSummaryText = (fullLeavesCount > 0 && halfDaysCount > 0)
    ? `${fullLeavesCount} छुट्टी + ${halfDaysCount} हाफ डे`
    : (halfDaysCount > 0 ? `${halfDaysCount} हाफ डे` : `${totalLeave} दिन छुट्टी`);

  const attPercentEl = document.getElementById('vAttendancePercent');
  const attBonusTextEl = document.getElementById('vAttendanceBonusText');
  const item5DescEl = document.getElementById('item5Desc');

  if (totalLeave === 0 && halfDaysCount === 0) {
    if (attPercentEl) attPercentEl.textContent = "100% हाज़िरी";
    if (attBonusTextEl) {
      attBonusTextEl.textContent = attBonus > 0 ? `+₹${attBonus} नकद इनाम मिला` : "0 छुट्टी • नियमित उपस्थित ✓";
      attBonusTextEl.className = attBonus > 0
        ? "text-[10px] text-emerald-700 font-extrabold block truncate"
        : "text-[10px] text-brand-blue font-semibold block truncate";
    }
    if (item5DescEl) {
      item5DescEl.textContent = attBonus > 0 ? `पात्र (+₹${attBonus} हाज़िरी बोनस मिला)` : "100% उपस्थित (0 छुट्टी)";
    }
  } else {
    if (attPercentEl) attPercentEl.textContent = leaveSummaryText;
    if (attBonusTextEl) {
      attBonusTextEl.textContent = attBonus > 0 ? `+₹${attBonus} इनाम मिला` : "इनाम के पात्र नहीं";
      attBonusTextEl.className = attBonus > 0
        ? "text-[10px] text-emerald-700 font-extrabold block truncate"
        : "text-[10px] text-slate-500 font-semibold block truncate";
    }
    if (item5DescEl) {
      item5DescEl.textContent = attBonus > 0 ? `+₹${attBonus} हाज़िरी बोनस` : `अपात्र (${leaveSummaryText})`;
    }
  }
}

function openStaffLogDetailModal(dispIdx) {
  const log = currentDisplayedPassbookLogs[dispIdx];
  if (!log) return;

  const st = getStaffLogStyle(log.category, log.amount);
  const cleanCat = formatStaffCategoryDisplay(log.category);

  document.getElementById('sldStaffTitle').textContent = `${currentStaff.name} (${currentStaff.id})`;
  const catBadge = document.getElementById('sldCategoryBadge');
  catBadge.textContent = cleanCat || '---';
  catBadge.className = `inline-block mt-1 text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full ${st.badgeClass}`;

  const amtEl = document.getElementById('sldAmount');
  amtEl.textContent = st.amtText;
  amtEl.className = `block text-xl font-extrabold mt-0.5 ${st.amtColor}`;

  const fullDate = log.dateIso ? log.dateIso.split('-').reverse().join('/') : (log.date || 'मासिक');
  document.getElementById('sldDate').textContent = fullDate;
  document.getElementById('sldMonth').textContent = log.month || currentSelectedMonth || '---';
  document.getElementById('sldCustomer').textContent = log.customer || 'कोई विवरण दर्ज नहीं है';

  const remWrap = document.getElementById('sldRemarksWrap');
  const remEl = document.getElementById('sldRemarks');
  if (log.remarks && String(log.remarks).trim()) { remEl.textContent = log.remarks; remWrap.classList.remove('hidden'); }
  else remWrap.classList.add('hidden');

  const modal = document.getElementById('staffLogDetailModal');
  if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); document.body.classList.add('overflow-hidden'); }
}

function closeStaffLogDetailModal() {
  const modal = document.getElementById('staffLogDetailModal');
  if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); document.body.classList.remove('overflow-hidden'); }
}

// CLEAN PASSBOOK RENDERER: Shows real daily logs (including Category Attendance Bonus) + Salary Sheet Leave Deduction if leaves > 0
function renderStaffPassbookLogs() {
  const container = document.getElementById('staffPassbookListContainer');
  const emptyBox = document.getElementById('staffPassbookEmptyBox');
  if (!container || !emptyBox) return;

  const catF = (document.getElementById('staffLogFilterCat')?.value || 'ALL').toLowerCase();
  const selMonthLower = String(currentSelectedMonth || '').toLowerCase();
  const d = getOrComputeStaffMonthData(currentSelectedMonth) || {};

  syncAttendanceCardStatus(d);

  const rawMonthLogs = [];
  globalStaffLogs.forEach(l => {
    if (String(l.staffId || '').toUpperCase() === '__SYSTEM_CATS__') return;
    const lMonth = String(l.month || '').toLowerCase();
    if (selMonthLower && lMonth && !lMonth.includes(selMonthLower) && !selMonthLower.includes(lMonth)) return;
    rawMonthLogs.push(l);
  });

  const combinedEntries = rawMonthLogs.slice().reverse();

  const fullLeaves = Number(d.fullLeaveDays || 0);
  const halfDays = Number(d.halfDays || 0);
  const leaveCutTotal = Number(d.leaveCut || 0);
  const perDayRate = (Number(d.baseSalary) > 0) ? Math.round(Number(d.baseSalary) / 30) : 267;
  const fullLeaveCutOnly = fullLeaves * perDayRate;

  // If staff took Full Leaves (entered in Salary Sheet), show the Leave Deduction entry in Passbook so math matches 100%!
  if (fullLeaves > 0 && leaveCutTotal > 0) {
    const cutToShow = (halfDays === 0) ? leaveCutTotal : fullLeaveCutOnly;
    combinedEntries.unshift({
      isSystemAuto: true,
      date: `${fullLeaves} दिन छुट्टी`,
      dateIso: "",
      month: currentSelectedMonth,
      category: "छुट्टी कटौती (Leave)",
      customer: `${fullLeaves} दिन अनुपस्थित (@ ₹${perDayRate}/दिन छुट्टी कटौती)`,
      remarks: `इस माह आपकी ${fullLeaves} पूरी छुट्टी दर्ज है, जिसकी ₹${cutToShow} छुट्टी कटौती हुई।`,
      amount: cutToShow
    });
  }

  if (Number(d.bookingPercentBonus || 0) > 0) {
    combinedEntries.unshift({
      isSystemAuto: true,
      date: "मासिक बोनस",
      dateIso: "",
      month: currentSelectedMonth,
      category: "टारगेट बोनस",
      customer: "बुकिंग व मासिक टारगेट बोनस",
      remarks: "मासिक टारगेट पूर्ण करने पर विशेष बोनस।",
      amount: Number(d.bookingPercentBonus)
    });
  }

  const filtered = [];
  combinedEntries.forEach(item => {
    const c = String(item.category || '').toLowerCase();
    if (catF !== 'all') {
      if (catF === 'advance' && !(c.includes('advance') || c.includes('एडवांस'))) return;
      if (catF === 'leave' && !(c.includes('छुट्टी') || c.includes('leave') || c.includes('half') || c.includes('हाफ'))) return;
      if (catF === 'penalty' && !(c.includes('damage') || c.includes('penalty') || c.includes('lost') || c.includes('नुकसान') || c.includes('हर्जाना'))) return;
      if (catF === 'missed' && !(c.includes('missed') || c.includes('छूटी') || c.includes('पानी'))) return;
      if (catF === 'bonus' && !(isAttendanceBonusCategory(c) || c.includes('टारगेट') || c.includes('target') || c.includes('regular') || c.includes('alternate') || c.includes('alt') || c.includes('रेगुलर') || c.includes('अल्टरनेटिव'))) return;
    }
    filtered.push(item);
  });

  currentDisplayedPassbookLogs = filtered;

  let sumInc = 0, sumAdv = 0, sumCut = 0, halfCount = 0;
  filtered.forEach(log => {
    const c = String(log.category || '').toLowerCase();
    const amt = Number(log.amount || 0);
    if (c.includes('छुट्टी') || c.includes('leave') || c.includes('damage') || c.includes('penalty') || c.includes('lost') || c.includes('नुकसान') || c.includes('हर्जाना') || c.includes('missed') || c.includes('छूटी') || c.includes('पानी')) {
      sumCut += amt;
    } else if (c.includes('half') || c.includes('हाफ')) {
      halfCount++;
      sumCut += (amt > 0 ? amt : Math.round(perDayRate / 2));
    } else if (c.includes('advance') || c.includes('एडवांस')) {
      sumAdv += amt;
    } else if (isAttendanceBonusCategory(c) || c.includes('टारगेट') || c.includes('target') || c.includes('regular') || c.includes('alternate') || c.includes('alt') || c.includes('रेगुलर') || c.includes('अल्टरनेटिव')) {
      sumInc += amt;
    }
  });

  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT('staffLogCountBadge', `${filtered.length} एंट्री`);
  setT('stLogSumInc', `+₹${sumInc.toLocaleString('en-IN')}`);
  setT('stLogSumAdv', `-₹${sumAdv.toLocaleString('en-IN')}`);
  setT('stLogSumCut', `-₹${sumCut.toLocaleString('en-IN')}`);

  const halfNote = document.getElementById('stLogSumHalfNote');
  if (halfNote) {
    if (halfCount > 0) { halfNote.textContent = `${halfCount} हाफ डे`; halfNote.classList.remove('hidden'); }
    else halfNote.classList.add('hidden');
  }

  container.innerHTML = '';
  if (filtered.length === 0) { emptyBox.classList.remove('hidden'); return; }
  emptyBox.classList.add('hidden');

  filtered.forEach((log, dispIdx) => {
    const st = getStaffLogStyle(log.category, log.amount);
    const cleanCat = formatStaffCategoryDisplay(log.category);
    const isAutoCard = Boolean(log.isSystemAuto);
    const borderClass = isAutoCard
      ? (st.amtText.startsWith('+') ? 'border-emerald-300 bg-emerald-50/30' : 'border-rose-300 bg-rose-50/30')
      : 'border-slate-200/90 bg-white';

    const row = document.createElement('button');
    row.type = 'button';
    row.onclick = () => openStaffLogDetailModal(dispIdx);
    row.className = `w-full text-left hover:bg-blue-50/40 rounded-xl p-3 border ${borderClass} shadow-sm flex items-center justify-between gap-2.5 active:scale-[0.99] transition`;
    row.innerHTML = `
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1.5 flex-wrap mb-0.5">
          <span class="text-[10.5px] font-bold text-brand-blue">${escapeHtml(currentStaff.name)}</span>
          <span class="${st.badgeClass} text-[9.5px] font-extrabold px-2 py-0.5 rounded-full">${escapeHtml(cleanCat)}</span>
          <span class="text-[10px] text-slate-400">📅 ${escapeHtml(log.date)}</span>
        </div>
        <p class="text-xs font-bold text-slate-800 truncate">${escapeHtml(log.customer || 'विवरण')}</p>
        ${log.remarks ? `<p class="text-[10px] text-slate-500 truncate mt-0.5">${escapeHtml(log.remarks)}</p>` : ''}
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <strong class="text-sm font-extrabold ${st.amtColor}">${st.amtText === 'Auto (आधा दिन)' ? `-₹${Math.round(perDayRate / 2)}` : st.amtText}</strong>
        <i class="fa-solid fa-chevron-right text-slate-300 text-[10px]"></i>
      </div>`;
    container.appendChild(row);
  });
}
// === END OF STAFF-SAAS.JS ===