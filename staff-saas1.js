/* ===================================================================
   JALMITRA SAAS - STAFF APP MULTI-TENANT & DYNAMIC BRANDING ENGINE
   File 1 of 3: staff-saas.js (v3.3.0 - Fixed "Powered by JalMitra SaaS" Splash)
   =================================================================== */

const API_URL = "https://script.google.com/macros/s/AKfycbxTzRuoHBEUEM9GJSLFwxMwZzaroIYRANnIgJP7OCHWX_lkeP1cHv9SfK9sMF9vNz3X/exec";
const SAAS_MASTER_API_URL = "https://script.google.com/macros/s/AKfycbwkkxVOz-Ajw_SSKCXdLnoUkmwNu3Dj09iFme-0AgL_6yebEfzgd-TtwTUsVIPVfrBzVg/exec";

// Global Multi-Tenant Plant State for Staff App
let currentStaffPlantId = localStorage.getItem('bp_staff_plant_id') || "BP000001";
let currentStaffSheetId = localStorage.getItem('bp_staff_sheet_id') || "";

let staffPlantProfile = {
  plant_id: "BP000001",
  plant_name: "भारत पेयजल",
  owner_name: "Plant Owner",
  mobile: "7860393198",
  email: "hi@bharatpeyjal.in.net",
  helpline: "7860393198",
  city_address: "हरदोई, उत्तर प्रदेश (पिन: 241001)",
  logo_url: "",
  sheet_id: "",
  status: "Active",
  is_blocked: false,
  is_expired: false
};

// Helper: Smartly trims very long plant names so the Top Header never breaks
function formatHeaderPlantName(rawName, maxChars = 18) {
  const clean = String(rawName || "भारत पेयजल").trim().replace(/\s+/g, " ");
  if (clean.length <= maxChars) return clean;
  return clean.slice(0, maxChars - 1).trim() + "…";
}

// ================= 1. INITIALIZE MULTI-TENANT UI & URL PARAMS =================
function initStaffSaaSEngine() {
  // Always keep Splash Screen static as "Powered by JalMitra SaaS"
  const poweredBrandEl = document.querySelector('.powered-brand');
  if (poweredBrandEl) poweredBrandEl.textContent = "JalMitra SaaS";

  // Ensure Header has the auto-truncated Plant Name element next to the Logo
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

  // Check if URL has ?plantId=BP000002 (Magic Login Link from Plant Owner)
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
      if (val && val.length >= 4) {
        verifyAndLoadStaffPlant(val, true);
      }
    });
  }

  const idInput = document.getElementById('inputId');
  if (urlStaffId && idInput) {
    idInput.value = urlStaffId;
  }

  // Load cached Plant Profile from localStorage for instant branding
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

  if (urlPlantId) {
    verifyAndLoadStaffPlant(urlPlantId, true);
  }
}

// ================= 2. FETCH & VERIFY PLANT FROM SAAS MASTER =================
async function verifyAndLoadStaffPlant(plantIdInput, silent = false) {
  const cleanPlantId = String(plantIdInput || currentStaffPlantId || "BP000001").trim().toUpperCase();
  try {
    const url = `${SAAS_MASTER_API_URL}?action=client_auth_check&plantId=${encodeURIComponent(cleanPlantId)}&verifyPin=false&_t=${Date.now()}`;
    const res = await fetch(url).then(r => r.json());

    if (!res.success || !res.plant) {
      return {
        success: false,
        message: res.message || `यह Plant ID (${cleanPlantId}) रजिस्टर्ड नहीं है! कृपया अपने मालिक से सही Plant ID पूछें।`
      };
    }

    const p = res.plant;
    currentStaffPlantId = p.plant_id || cleanPlantId;
    currentStaffSheetId = p.sheet_id || "";
    staffPlantProfile = { ...staffPlantProfile, ...p };

    localStorage.setItem('bp_staff_plant_id', currentStaffPlantId);
    localStorage.setItem('bp_staff_sheet_id', currentStaffSheetId);
    localStorage.setItem('bp_staff_plant_profile', JSON.stringify(staffPlantProfile));

    applyStaffPlantBranding();

    if (p.is_blocked) {
      return {
        success: false,
        message: `⛔ आपके प्लांट (${p.plant_name}) का खाता अस्थायी रूप से होल्ड पर है। कृपया अपने प्लांट मालिक से संपर्क करें।`
      };
    }
    if (p.is_expired) {
      return {
        success: false,
        message: `⚠️ आपके आर.ओ. प्लांट (${p.plant_name}) का सब्सक्रिप्शन समाप्त हो गया है। कृपया अपने प्लांट मालिक से प्लान रिन्यू करने को कहें।`
      };
    }

    return {
      success: true,
      plant: staffPlantProfile
    };
  } catch (err) {
    if (!silent) {
      console.warn("SaaS Master lookup warning, falling back to cached plant info:", err);
    }
    return {
      success: true,
      plant: staffPlantProfile
    };
  }
}

// ================= 3. DYNAMIC PLANT BRANDING & SMART HEADER GUARD =================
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

  // 1. Splash Screen Powered By Brand -> Always fixed as "JalMitra SaaS"
  const poweredBrandEl = document.querySelector('.powered-brand');
  if (poweredBrandEl) poweredBrandEl.textContent = "JalMitra SaaS";

  // 2. Top App Header (Logo + Auto-Truncated Plant Name + Helpline Call Link)
  const headerLogoImg = document.querySelector('#appHeader img');
  if (headerLogoImg) {
    headerLogoImg.src = activeLogoSrc;
    headerLogoImg.alt = pName;
    headerLogoImg.onerror = function () { this.src = fallbackLogoSrc; };
  }

  const headerNameEl = document.getElementById('headerPlantName');
  const headerSubEl = document.getElementById('headerPlantSub');
  if (headerNameEl) {
    headerNameEl.textContent = formatHeaderPlantName(pName, 18);
    headerNameEl.title = pName;
  }
  if (headerSubEl) {
    headerSubEl.textContent = pOwner && pOwner !== "Plant Owner"
      ? formatHeaderPlantName(`जल मित्र • ${pOwner}`, 22)
      : "जल मित्र ऐप";
  }

  const cleanPhone = String(pHelp).replace(/[^\d+]/g, '');
  const telHref = cleanPhone ? `tel:${cleanPhone.startsWith('+') ? cleanPhone : '+91' + cleanPhone.slice(-10)}` : 'tel:+917860393198';

  const headerCallBtn = document.getElementById('headerCallBtn');
  if (headerCallBtn) headerCallBtn.href = telHref;

  // 3. Sidebar Plant Owner Contact Details & Helpline
  const sidePlantNameEl = document.getElementById('sidePlantName');
  const sidePlantOwnerEl = document.getElementById('sidePlantOwner');
  const sidePlantCityEl = document.getElementById('sidePlantCity');
  const sideHelplineLink = document.getElementById('sideHelplineLink');
  const sideHelplineText = document.getElementById('sideHelplineText');

  if (sidePlantNameEl) sidePlantNameEl.textContent = `${pName} (${pId})`;
  if (sidePlantOwnerEl) {
    if (pOwner && pOwner !== "Plant Owner") {
      sidePlantOwnerEl.textContent = `संचालक: ${pOwner}`;
      sidePlantOwnerEl.classList.remove('hidden');
    } else {
      sidePlantOwnerEl.classList.add('hidden');
    }
  }
  if (sidePlantCityEl) sidePlantCityEl.textContent = `📍 ${pCity}`;
  if (sideHelplineLink) sideHelplineLink.href = telHref;
  if (sideHelplineText) sideHelplineText.textContent = `हेल्पलाइन (${pHelp})`;

  const sideInstaLink = document.getElementById('sideInstaLink');
  if (sideInstaLink) {
    sideInstaLink.classList.toggle('hidden', !isDefaultPlant);
  }

  const sideFooterP = document.getElementById('sideFooterBrand');
  if (sideFooterP) {
    sideFooterP.textContent = `🇮🇳 ${pName} • जल मित्र ऐप`;
  }

  // 4. Digital Employee ID Card (#digitalIdCardCapture) Dynamic Branding
  const idCardCapture = document.getElementById('digitalIdCardCapture');
  if (idCardCapture) {
    const idLogoImg = idCardCapture.querySelector('.bg-gradient-to-br img');
    if (idLogoImg) {
      idLogoImg.src = activeLogoSrc;
      idLogoImg.alt = pName;
      idLogoImg.onerror = function () { this.src = fallbackLogoSrc; };
    }

    const idHeaderTitle = idCardCapture.querySelector('.bg-gradient-to-br .font-extrabold');
    if (idHeaderTitle) idHeaderTitle.textContent = pName;

    const idSealText = idCardCapture.querySelector('.text-slate-700.font-bold');
    if (idSealText) idSealText.textContent = `${pName} सत्यापित`;

    const idSignTitle = idCardCapture.querySelector('.italic.font-extrabold');
    if (idSignTitle) idSignTitle.textContent = pName;

    const idBottomBoxPs = idCardCapture.querySelectorAll('.bg-\\[\\#003366\\] p');
    if (idBottomBoxPs && idBottomBoxPs.length >= 2) {
      idBottomBoxPs[0].textContent = `🇮🇳 ${pName} परिवार के गौरवशाली सदस्य`;
      idBottomBoxPs[1].textContent = isDefaultPlant
        ? `हेल्पलाइन: ${pHelp} • इंस्टाग्राम: @bharatpeyjal`
        : `हेल्पलाइन: ${pHelp} • ${pCity}`;
    }
  }

  // 5. Official 2-Column Salary Slip (#salarySlipCapture) Dynamic Branding
  const slipCapture = document.getElementById('salarySlipCapture');
  if (slipCapture) {
    const slipLogoImg = slipCapture.querySelector('.border-b-2 img');
    if (slipLogoImg) {
      slipLogoImg.src = activeLogoSrc;
      slipLogoImg.alt = pName;
      slipLogoImg.onerror = function () { this.src = fallbackLogoSrc; };
    }

    const slipHeaderPs = slipCapture.querySelectorAll('.border-b-2 p');
    if (slipHeaderPs && slipHeaderPs.length >= 2) {
      slipHeaderPs[0].textContent = `${pName} | ${pCity}`;
      slipHeaderPs[1].textContent = `हेल्पलाइन: ${pHelp}` + (pEmail ? ` | ईमेल: ${pEmail}` : ` | Plant ID: ${pId}`);
    }

    const gridStrongEls = slipCapture.querySelectorAll('.grid-cols-2.border-b strong');
    if (gridStrongEls && gridStrongEls.length >= 4) {
      gridStrongEls[3].textContent = `${pCity} 🇮🇳`;
    }

    const stampSpans = slipCapture.querySelectorAll('.border-slate-300 span');
    if (stampSpans && stampSpans.length >= 2) {
      const words = pName.toUpperCase().split(/\s+/).filter(Boolean);
      stampSpans[0].textContent = words[0] || "BHARAT";
      stampSpans[1].textContent = words.slice(1, 3).join(" ") || "PEYJAL";
    }
  }

  // 6. Career Report & Increment Tab (#view-increment) Dynamic Plant Name
  const journeyTitle = document.querySelector('#view-increment h6');
  if (journeyTitle) {
    journeyTitle.textContent = `${pName} के साथ मेरा सफर`;
  }
  const tenureSub = document.getElementById('repTenureSub');
  if (tenureSub && tenureSub.textContent.includes('पेयजल')) {
    tenureSub.textContent = `${pName} के साथ`;
  }
}
// === END OF STAFF-SAAS.JS ===