/* ===================================================================
   JALMITRA SAAS - STAFF MOBILE APP CORE LOGIC (app.js)
   File 2 of 2: app.js (v3.6.0 - Compact Modular Edition - Never Truncates!)
   =================================================================== */

let globalMonthMap = {};
let globalMonthList = [];
let globalBookings = [];
let globalStaffLogs = [];
let currentDisplayedPassbookLogs = [];
let currentBookingFilter = 'Pending';
let currentSalaryViewMode = localStorage.getItem('bp_staff_salary_view_mode') || 'passbook';

let currentStaff = {
  name: "अतिथि", id: "BP---", phone: "पंजीकृत सदस्य",
  photo: "", dob: "", joiningDate: "", joiningDateDisplay: ""
};
let incrementState = { customers: 0, months: 0, targetCustomers: 36, targetMonths: 12 };
let currentSelectedMonth = "";
let isLoggedIn = false;

const STAFF_ENGLISH_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function getStaffRunningMonthName() {
  const now = new Date();
  return `${STAFF_ENGLISH_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
}

function getStaffDataCacheKey(plantId, staffId) {
  const p = String(plantId || currentStaffPlantId || 'BP000001').trim().toUpperCase();
  const s = String(staffId || '').trim().toUpperCase();
  return `bp_staff_data_cache_v2_${p}_${s}`;
}

// ================= 1. SPLASH SCREEN & INSTANT AUTO-LOGIN =================
window.addEventListener('DOMContentLoaded', () => {
  if (typeof initStaffSaaSEngine === 'function') initStaffSaaSEngine();
  if (typeof injectPassbookRegisterUI === 'function') injectPassbookRegisterUI();

  const savedPlantId = localStorage.getItem('bp_staff_plant_id') || "BP000001";
  const savedId = localStorage.getItem('bp_staff_id');
  const savedPin = localStorage.getItem('bp_staff_pin');
  const remember = localStorage.getItem('bp_remember_me');

  const plantInput = document.getElementById('inputPlantId');
  if (plantInput && !plantInput.value) plantInput.value = savedPlantId;

  const hasSavedSession = (remember === 'true' && savedId && savedPin);

  if (hasSavedSession) {
    hideLoginModal();
    if (plantInput) plantInput.value = currentStaffPlantId || savedPlantId;
    document.getElementById('inputId').value = savedId;
    document.getElementById('inputPin').value = savedPin;
    document.getElementById('rememberMeCheck').checked = true;

    const cacheKey = getStaffDataCacheKey(currentStaffPlantId || savedPlantId, savedId);
    const cachedJson = localStorage.getItem(cacheKey);
    if (cachedJson) {
      try {
        const parsedRes = JSON.parse(cachedJson);
        if (parsedRes && parsedRes.success) {
          isLoggedIn = true;
          hydrateStaffSessionData(parsedRes, savedId, true);
        }
      } catch (e) {}
    }
    doLogin(true);
  }

  const segments = document.querySelectorAll('.segmented-bar .segment');
  let currentSeg = 0;
  const splashDuration = hasSavedSession ? 950 : 1500;
  const segStep = Math.floor(splashDuration / 14);

  const barInterval = setInterval(() => {
    if (currentSeg < segments.length) {
      segments[currentSeg].classList.add('active');
      currentSeg++;
    }
  }, segStep);

  setTimeout(() => {
    clearInterval(barInterval);
    const splash = document.getElementById('splashScreen');
    if (splash) {
      splash.classList.add('fade-out');
      setTimeout(() => splash.remove(), 400);
    }
    if (!hasSavedSession && !isLoggedIn) showLoginModal(false);
  }, splashDuration);
});

// ================= 2. 4-TAB BOTTOM NAVIGATION SYSTEM =================
function navigateTab(tabKey) {
  const views = {
    'tab-dashboard': document.getElementById('view-dashboard'),
    'tab-bookings': document.getElementById('view-bookings'),
    'tab-salary': document.getElementById('view-salary'),
    'tab-increment': document.getElementById('view-increment')
  };
  const buttons = {
    'tab-dashboard': document.getElementById('btn-tab-dashboard'),
    'tab-bookings': document.getElementById('btn-tab-bookings'),
    'tab-salary': document.getElementById('btn-tab-salary'),
    'tab-increment': document.getElementById('btn-tab-increment')
  };

  Object.keys(views).forEach(key => {
    if (views[key]) { views[key].classList.add('hidden'); views[key].classList.remove('active'); }
    if (buttons[key]) buttons[key].classList.remove('active');
  });

  if (views[tabKey]) { views[tabKey].classList.remove('hidden'); views[tabKey].classList.add('active'); }
  if (buttons[tabKey]) buttons[tabKey].classList.add('active');

  if (tabKey === 'tab-salary' && typeof setSalaryViewMode === 'function') setSalaryViewMode(currentSalaryViewMode);
  if (tabKey === 'tab-increment') animateIncrementBars();
  if (tabKey === 'tab-bookings') renderBookings();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ================= 3. SIDEBAR DRAWER & LOGIN MODAL CONTROLLER =================
function toggleSidebar(open) {
  const sidebar = document.getElementById('appSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (open) { sidebar.classList.add('active'); backdrop.classList.add('active'); }
  else { sidebar.classList.remove('active'); backdrop.classList.remove('active'); }
}

function showLoginModal(canDismiss = true) {
  const modal = document.getElementById('loginModal');
  const dismissBtn = document.getElementById('dismissLoginBtn');
  if (!modal) return;
  modal.classList.remove('hidden'); modal.classList.add('flex');
  if (canDismiss && isLoggedIn) dismissBtn.classList.remove('hidden');
  else dismissBtn.classList.add('hidden');
}

function hideLoginModal() {
  const modal = document.getElementById('loginModal');
  if (!modal) return;
  modal.classList.add('hidden'); modal.classList.remove('flex');
}

function togglePinVisibility() {
  const pinField = document.getElementById('inputPin');
  const eyeIcon = document.getElementById('eyeIcon');
  if (pinField.type === "password") {
    pinField.type = "text"; eyeIcon.classList.replace('fa-eye', 'fa-eye-slash');
  } else {
    pinField.type = "password"; eyeIcon.classList.replace('fa-eye-slash', 'fa-eye');
  }
}

// ================= 4. LOCAL PROFILE PHOTO SYSTEM =================
function getStaffPhotoKey(staffId) {
  const cleanStaff = String(staffId || '').trim().toUpperCase();
  const cleanPlant = String(currentStaffPlantId || 'BP000001').trim().toUpperCase();
  return cleanStaff && cleanStaff !== 'BP---' ? `bp_profile_photo_${cleanPlant}_${cleanStaff}` : '';
}

function getSavedStaffPhoto(staffId) {
  const key = getStaffPhotoKey(staffId);
  if (!key) return '';
  try {
    return localStorage.getItem(key) || localStorage.getItem(`bp_profile_photo_${String(staffId).trim().toUpperCase()}`) || '';
  } catch (e) { return ''; }
}

function applyProfilePhotoUI() {
  const activePhoto = currentStaff.photo || "";
  const dashPhoto = document.getElementById('dashProfilePhoto');
  const dashIcon = document.getElementById('dashProfileIcon');
  if (dashPhoto && dashIcon) {
    if (activePhoto) { dashPhoto.src = activePhoto; dashPhoto.classList.remove('hidden'); dashIcon.classList.add('hidden'); }
    else { dashPhoto.src = ""; dashPhoto.classList.add('hidden'); dashIcon.classList.remove('hidden'); }
  }

  const sidePhoto = document.getElementById('sideProfilePhoto');
  const sideEmoji = document.getElementById('sideProfileEmoji');
  if (sidePhoto && sideEmoji) {
    if (activePhoto) { sidePhoto.src = activePhoto; sidePhoto.classList.remove('hidden'); sideEmoji.classList.add('hidden'); }
    else { sidePhoto.src = ""; sidePhoto.classList.add('hidden'); sideEmoji.classList.remove('hidden'); }
  }

  const idAvatar = document.getElementById('idCardAvatar');
  if (idAvatar) {
    idAvatar.src = activePhoto ? activePhoto : "app-icon.png";
    idAvatar.onerror = () => { idAvatar.src = "app-icon.png"; };
  }

  const idPhotoBtnLabel = document.getElementById('idPhotoBtnLabel');
  if (idPhotoBtnLabel) idPhotoBtnLabel.textContent = activePhoto ? "फोटो बदलें" : "ID कार्ड पर अपनी फोटो लगाएं";

  const removeBtn = document.getElementById('removePhotoBtn');
  if (removeBtn) {
    if (activePhoto) { removeBtn.classList.remove('hidden'); removeBtn.classList.add('flex'); }
    else { removeBtn.classList.add('hidden'); removeBtn.classList.remove('flex'); }
  }
}

function triggerProfilePhotoPicker() {
  if (!isLoggedIn) { showLoginModal(false); return; }
  const input = document.getElementById('profilePhotoInput');
  if (input) { input.value = ''; input.click(); }
}

function resizeAndCropSquareImage(file, size = 300) {
  return new Promise((resolve, reject) => {
    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const sx = Math.floor(((img.naturalWidth || img.width) - minSide) / 2);
        const sy = Math.floor(((img.naturalHeight || img.height) - minSide) / 2);
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(objUrl);
        resolve(dataUrl);
      } catch (err) { URL.revokeObjectURL(objUrl); reject(err); }
    };
    img.onerror = () => { URL.revokeObjectURL(objUrl); reject(new Error("फोटो लोड नहीं हो सकी।")); };
    img.src = objUrl;
  });
}

async function handleProfilePhotoUpload(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  if (!file.type || !file.type.startsWith('image/')) { alert("कृपया केवल फोटो (JPG/PNG) फाइल ही चुनें!"); return; }
  try {
    const compressedDataUrl = await resizeAndCropSquareImage(file, 300);
    const key = getStaffPhotoKey(currentStaff.id);
    if (key) localStorage.setItem(key, compressedDataUrl);
    currentStaff.photo = compressedDataUrl;
    applyProfilePhotoUI();
  } catch (err) { alert("फोटो सेव करने में समस्या आई: " + err.message); }
}

function removeProfilePhoto() {
  if (!isLoggedIn) return;
  const key = getStaffPhotoKey(currentStaff.id);
  if (key) localStorage.removeItem(key);
  currentStaff.photo = "";
  applyProfilePhotoUI();
}

// ================= 5. MULTI-TENANT AUTH & SESSION HYDRATION =================
function hydrateStaffSessionData(res, idVal, preserveSelectedMonth = false) {
  if (typeof injectPassbookRegisterUI === 'function') injectPassbookRegisterUI();

  const apiStaff = res.staff || {};
  const rawPhone = apiStaff.phone || apiStaff.mobile || (/^[6-9]\d{9}$/.test(idVal) ? idVal : "");
  const cleanDigits = String(rawPhone).replace(/\D/g, '');
  let detectedPhone = "पंजीकृत सदस्य";
  if (/^[6-9]\d{9}$/.test(cleanDigits)) detectedPhone = `+91 ${cleanDigits}`;
  else if (/^91[6-9]\d{9}$/.test(cleanDigits)) detectedPhone = `+91 ${cleanDigits.slice(2)}`;
  else if (rawPhone) detectedPhone = String(rawPhone);

  const staffIdResolved = apiStaff.id || idVal;
  const savedLocalPhoto = getSavedStaffPhoto(staffIdResolved);

  currentStaff = {
    name: apiStaff.name || idVal, id: staffIdResolved, phone: detectedPhone,
    photo: savedLocalPhoto || apiStaff.photo || "", dob: apiStaff.dob || "",
    joiningDate: apiStaff.joiningDate || apiStaff.joinDate || "",
    joiningDateDisplay: apiStaff.joiningDateDisplay || ""
  };

  const vNameEl = document.getElementById('vStaffName');
  const vIdEl = document.getElementById('vStaffId');
  if (vNameEl) vNameEl.textContent = currentStaff.name;
  if (vIdEl) vIdEl.textContent = `ID: ${currentStaff.id} • ${currentStaffPlantId}`;

  document.getElementById('sideStaffName').textContent = currentStaff.name;
  document.getElementById('sideStaffId').textContent = `ID: ${currentStaff.id} (${currentStaffPlantId})`;
  applyProfilePhotoUI();

  const hBadge = document.getElementById('headerBadge');
  if (hBadge) { hBadge.classList.remove('hidden'); hBadge.classList.add('flex'); }
  document.getElementById('sideLoginBtn').classList.add('hidden');
  document.getElementById('sideLogoutBtn').classList.remove('hidden');
  document.getElementById('sideLogoutBtn').classList.add('flex');

  globalStaffLogs = Array.isArray(res.logs) ? res.logs : [];
  globalMonthMap = res.monthDataMap || {};
  globalMonthList = res.monthList || Object.keys(globalMonthMap);

  const runningMonth = getStaffRunningMonthName();
  if (!globalMonthList.some(m => String(m).toLowerCase() === runningMonth.toLowerCase())) {
    globalMonthList.push(runningMonth);
  }

  if (typeof reconcileStaffMonthsWithLogs === 'function') {
    reconcileStaffMonthsWithLogs(globalMonthMap, globalStaffLogs);
  }

  ['monthSelector', 'salaryTabMonthSelector'].forEach(selId => {
    const mSelect = document.getElementById(selId);
    if (!mSelect) return;
    mSelect.innerHTML = '';
    globalMonthList.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m;
      const isRun = String(m).toLowerCase() === runningMonth.toLowerCase();
      opt.textContent = m + (isRun ? ' (चालू)' : '');
      mSelect.appendChild(opt);
    });
  });

  const matchedRun = globalMonthList.find(m => String(m).toLowerCase() === runningMonth.toLowerCase());
  const targetMonth = (preserveSelectedMonth && currentSelectedMonth && globalMonthList.includes(currentSelectedMonth))
    ? currentSelectedMonth
    : (matchedRun || res.defaultMonth || globalMonthList[globalMonthList.length - 1]);

  currentSelectedMonth = targetMonth;
  ['monthSelector', 'salaryTabMonthSelector'].forEach(selId => {
    const el = document.getElementById(selId);
    if (el) el.value = targetMonth;
  });

  renderMonthData(targetMonth);
  if (typeof renderStaffPassbookLogs === 'function') renderStaffPassbookLogs();
  if (typeof setSalaryViewMode === 'function') setSalaryViewMode(currentSalaryViewMode);

  globalBookings = Array.isArray(res.bookings) ? res.bookings : [];
  updateBookingBadgesAndAlert();
  renderBookings();

  calculateIncrementProgress(res);
  updateIncrementProgress();
  renderCareerReport(res);

  syncIdCardData();
  syncSalarySlipData();
  if (typeof applyStaffPlantBranding === 'function') applyStaffPlantBranding();
}

async function doLogin(isAutoLogin = false) {
  const plantInput = document.getElementById('inputPlantId');
  const plantIdVal = (plantInput ? plantInput.value.trim().toUpperCase() : currentStaffPlantId) || "BP000001";
  const idVal = document.getElementById('inputId').value.trim();
  const pinVal = document.getElementById('inputPin').value.trim();
  const err = document.getElementById('loginErr');
  const loginBtn = document.getElementById('loginBtn');
  const loadingBox = document.getElementById('loadingBox');

  if (!plantIdVal || !idVal || !pinVal) {
    if (!isAutoLogin) {
      err.textContent = "कृपया Plant ID, मोबाइल नंबर/Staff ID और PIN तीनों दर्ज करें!";
      err.classList.remove('hidden');
    }
    return;
  }

  err.classList.add('hidden');
  if (!isAutoLogin) {
    loginBtn.disabled = true;
    loginBtn.innerHTML = `<i class="fa-solid fa-spinner animate-spin mr-1"></i> सत्यापन व डेटा लोड हो रहा है...`;
    loadingBox.classList.remove('hidden'); loadingBox.classList.add('flex');
  } else {
    hideLoginModal();
  }

  try {
    if (typeof verifyAndLoadStaffPlant === 'function') {
      const plantCheck = await verifyAndLoadStaffPlant(plantIdVal, isAutoLogin);
      if (!plantCheck.success) {
        loginBtn.disabled = false;
        loginBtn.innerHTML = `<span>डैशबोर्ड खोलें</span> <i class="fa-solid fa-arrow-right text-xs"></i>`;
        loadingBox.classList.add('hidden'); loadingBox.classList.remove('flex');
        err.textContent = plantCheck.message; err.classList.remove('hidden');
        showLoginModal(false);
        return;
      }
    }

    const apiUrlWithPlant = `${API_URL}?plantId=${encodeURIComponent(currentStaffPlantId)}&sheetId=${encodeURIComponent(currentStaffSheetId)}&id=${encodeURIComponent(idVal)}&pin=${encodeURIComponent(pinVal)}&_t=${Date.now()}`;
    const res = await fetch(apiUrlWithPlant).then(r => r.json());

    loginBtn.disabled = false;
    loginBtn.innerHTML = `<span>डैशबोर्ड खोलें</span> <i class="fa-solid fa-arrow-right text-xs"></i>`;
    loadingBox.classList.add('hidden'); loadingBox.classList.remove('flex');

    if (!res.success) {
      err.textContent = res.message || "लॉगिन असफल रहा!";
      err.classList.remove('hidden');
      showLoginModal(false);
      if (isAutoLogin) {
        localStorage.removeItem('bp_staff_id'); localStorage.removeItem('bp_staff_pin'); localStorage.removeItem('bp_remember_me');
      }
      return;
    }

    const rememberCheck = document.getElementById('rememberMeCheck');
    if (rememberCheck && rememberCheck.checked) {
      localStorage.setItem('bp_staff_plant_id', currentStaffPlantId);
      localStorage.setItem('bp_staff_id', idVal);
      localStorage.setItem('bp_staff_pin', pinVal);
      localStorage.setItem('bp_remember_me', 'true');
    } else if (!isAutoLogin) {
      localStorage.removeItem('bp_staff_id'); localStorage.removeItem('bp_staff_pin'); localStorage.removeItem('bp_remember_me');
    }

    try { localStorage.setItem(getStaffDataCacheKey(currentStaffPlantId, idVal), JSON.stringify(res)); } catch (e) {}

    const wasAlreadyHydrated = isLoggedIn;
    isLoggedIn = true;
    hideLoginModal();
    hydrateStaffSessionData(res, idVal, wasAlreadyHydrated);

    if (!wasAlreadyHydrated) {
      currentBookingFilter = 'Pending';
      setBookingFilter('Pending');
      navigateTab('tab-dashboard');
    }
  } catch (error) {
    loginBtn.disabled = false;
    loginBtn.innerHTML = `<span>डैशबोर्ड खोलें</span> <i class="fa-solid fa-arrow-right text-xs"></i>`;
    loadingBox.classList.add('hidden'); loadingBox.classList.remove('flex');
    if (!isAutoLogin || !isLoggedIn) {
      err.textContent = "सर्वर कनेक्शन में समस्या: " + error.message;
      err.classList.remove('hidden');
      showLoginModal(false);
    }
  }
}

// ================= 6. RENDER MONTH DATA =================
function onMonthChange(selectedMonth) {
  currentSelectedMonth = selectedMonth;
  ['monthSelector', 'salaryTabMonthSelector'].forEach(selId => {
    const el = document.getElementById(selId);
    if (el) el.value = selectedMonth;
  });
  renderMonthData(selectedMonth);
  if (typeof renderStaffPassbookLogs === 'function') renderStaffPassbookLogs();
  syncIdCardData();
  syncSalarySlipData();
}

function renderMonthData(m) {
  const d = typeof getOrComputeStaffMonthData === 'function' ? getOrComputeStaffMonthData(m) : globalMonthMap[m];
  if (!d) return;

  document.getElementById('vPerfMonth').textContent = d.month;
  document.getElementById('vDetailMonth').textContent = d.month;

  const totalCust = (d.regList ? d.regList.length : 0) + (d.altList ? d.altList.length : 0);
  document.getElementById('vTotalCust').textContent = totalCust + " ग्राहक";
  document.getElementById('vCustBreakdown').textContent =
    `${d.regList ? d.regList.length : 0} रेगुलर + ${d.altList ? d.altList.length : 0} अल्टरनेटिव`;

  const missedCount = d.missedCount || 0;
  document.getElementById('vMissedDeliveries').textContent = missedCount + " शिकायत";
  document.getElementById('vMissedCutText').textContent = "₹" + (d.missedDeliveries || 0) + " कटौती हुई";
  document.getElementById('vPenaltyAmount').textContent = "₹" + (d.damagePenalty || 0);

  const totalLeave = Number(d.leaveDays || 0);
  const halfDaysCount = d.halfDays !== undefined ? Number(d.halfDays) : (totalLeave % 1 !== 0 ? 1 : 0);
  const fullLeavesCount = d.fullLeaveDays !== undefined ? Number(d.fullLeaveDays) : Math.max(0, Math.floor(totalLeave - (halfDaysCount * 0.5)));

  let leaveSummaryText = (fullLeavesCount > 0 && halfDaysCount > 0)
    ? `${fullLeavesCount} छुट्टी + ${halfDaysCount} हाफ डे`
    : (halfDaysCount > 0 ? `${halfDaysCount} हाफ डे` : `${totalLeave} दिन छुट्टी`);

  if (totalLeave === 0 && halfDaysCount === 0) {
    document.getElementById('vAttendancePercent').textContent = "100% हाज़िरी";
    document.getElementById('vAttendanceBonusText').textContent = "+₹200 नकद इनाम मिला";
  } else {
    document.getElementById('vAttendancePercent').textContent = leaveSummaryText;
    document.getElementById('vAttendanceBonusText').textContent =
      (d.attendanceBonus > 0) ? `+₹${d.attendanceBonus} इनाम मिला` : "इनाम के पात्र नहीं";
  }

  const inHand = Number(d.inHand || 0);
  document.getElementById('vInHand').textContent = "₹" + inHand.toLocaleString('en-IN');
  document.getElementById('finalInHandBottom').textContent = "₹" + inHand.toLocaleString('en-IN');

  const paid = (d.paidAmount !== undefined && d.paidAmount !== null && d.paidAmount !== "") ? Number(d.paidAmount) : 0;
  const pending = Math.max(0, inHand - paid);

  document.getElementById('vPaidAmount').textContent = "₹" + paid.toLocaleString('en-IN');
  document.getElementById('vPendingAmount').textContent = "₹" + pending.toLocaleString('en-IN');
  document.getElementById('bottomPaidText').textContent = "₹" + paid.toLocaleString('en-IN');
  document.getElementById('bottomDueText').textContent = "₹" + pending.toLocaleString('en-IN');

  const pbNet = document.getElementById('passbookNetPayBottom');
  const pbPaid = document.getElementById('passbookPaidText');
  const pbDue = document.getElementById('passbookDueText');
  if (pbNet) pbNet.textContent = "₹" + inHand.toLocaleString('en-IN');
  if (pbPaid) pbPaid.textContent = "₹" + paid.toLocaleString('en-IN');
  if (pbDue) pbDue.textContent = "₹" + pending.toLocaleString('en-IN');

  const statusTextEl = document.getElementById('vPaymentStatusText');
  if (pending === 0 && inHand > 0 && paid >= inHand) {
    statusTextEl.innerHTML = `<span class="inline-block bg-emerald-500 text-white text-[10px] font-bold px-3 py-0.5 rounded-full"><i class="fa-solid fa-circle-check mr-1"></i> पूरा भुगतान हो चुका है</span>`;
  } else if (pending > 0) {
    statusTextEl.innerHTML = `<span class="inline-block bg-amber-400 text-slate-900 text-[10px] font-bold px-3 py-0.5 rounded-full"><i class="fa-solid fa-clock mr-1"></i> शेष ₹${pending.toLocaleString('en-IN')} बाद में देय है</span>`;
  } else {
    statusTextEl.innerHTML = `<span class="inline-block bg-white/20 text-white text-[10px] px-2.5 py-0.5 rounded-full">हिसाब सामान्य</span>`;
  }

  document.getElementById('vStatBase').textContent = "₹" + (d.baseSalary || 0).toLocaleString('en-IN');
  document.getElementById('vStatIncentive').textContent = "+₹" + (d.totalIncentive || 0).toLocaleString('en-IN');
  document.getElementById('vStatCut').textContent = "-₹" + (d.totalPenalties || 0).toLocaleString('en-IN');
  document.getElementById('vStatAdv').textContent = "-₹" + (d.advanceTaken || 0).toLocaleString('en-IN');

  document.getElementById('item1').textContent = "₹" + (d.baseSalary || 0).toLocaleString('en-IN');
  document.getElementById('regCountLabel').textContent = `${d.regList ? d.regList.length : 0} टंकी जुड़ीं • सूची देखें ▾`;
  document.getElementById('regTotalAmount').textContent = "+₹" + (d.regIncentiveTotal || 0).toLocaleString('en-IN');
  renderList('regListItems', d.regList);

  document.getElementById('altCountLabel').textContent = `${d.altList ? d.altList.length : 0} टंकी जुड़ी • सूची देखें ▾`;
  document.getElementById('altTotalAmount').textContent = "+₹" + (d.altIncentiveTotal || 0).toLocaleString('en-IN');
  renderList('altListItems', d.altList);

  document.getElementById('item4').textContent = "+₹" + (d.bookingPercentBonus || 0).toLocaleString('en-IN');
  document.getElementById('item5').textContent = "+₹" + (d.attendanceBonus || 0).toLocaleString('en-IN');
  document.getElementById('item5Desc').textContent = (d.attendanceBonus > 0) ? "पात्र (हाज़िरी बोनस)" : `अपात्र (${leaveSummaryText})`;

  const customPlusContainer = document.getElementById('staffCustomPlusContainer');
  if (customPlusContainer) {
    const plusArr = Array.isArray(d.customPlusList) ? d.customPlusList : [];
    customPlusContainer.innerHTML = '';
    plusArr.forEach(cp => {
      const row = document.createElement('div');
      row.className = 'px-3.5 py-2.5 flex items-center justify-between';
      row.innerHTML = `<div><strong class="text-emerald-900 block">★ ${escapeHtml(cp.catName)}</strong><small class="text-[10px] text-emerald-700 font-semibold">📅 ${escapeHtml(cp.date)}: ${escapeHtml(cp.customer)}</small></div><div class="font-extrabold text-emerald-600">+₹${Number(cp.amount || 0).toLocaleString('en-IN')}</div>`;
      customPlusContainer.appendChild(row);
    });
  }

  const perDayRate = (d.baseSalary > 0) ? Math.round(d.baseSalary / 30) : (totalLeave > 0 && d.leaveCut > 0 ? Math.round(d.leaveCut / totalLeave) : 0);
  const halfDayDates = Array.isArray(d.halfDayList) && d.halfDayList.length > 0 ? ` (${d.halfDayList.map(h => h.date).join(', ')})` : "";

  document.getElementById('item6').textContent = "-₹" + (d.leaveCut || 0).toLocaleString('en-IN');
  document.getElementById('item6Desc').textContent = (totalLeave > 0 || halfDaysCount > 0)
    ? `${leaveSummaryText}${halfDayDates} • कुल ${totalLeave} दिन (@ ₹${perDayRate}/दिन)`
    : `0 दिन अनुपस्थित (@ ₹${perDayRate}/दिन)`;

  document.getElementById('item7').textContent = "-₹" + (d.missedDeliveries || 0).toLocaleString('en-IN');
  document.getElementById('item7Desc').textContent = missedCount > 0 ? `${missedCount} बार पानी छूटा` : "कोई कटौती नहीं";

  const stdDamage = d.standardDamagePenalty !== undefined ? Number(d.standardDamagePenalty) : Number(d.damagePenalty || 0);
  document.getElementById('item8').textContent = "-₹" + stdDamage.toLocaleString('en-IN');
  document.getElementById('item9').textContent = "-₹" + (d.advanceTaken || 0).toLocaleString('en-IN');

  const customMinusContainer = document.getElementById('staffCustomMinusContainer');
  if (customMinusContainer) {
    const minusArr = Array.isArray(d.customMinusList) ? d.customMinusList : [];
    customMinusContainer.innerHTML = '';
    minusArr.forEach(cm => {
      const row = document.createElement('div');
      row.className = 'px-3.5 py-2.5 flex items-center justify-between';
      row.innerHTML = `<div><strong class="text-rose-900 block">★ ${escapeHtml(cm.catName)}</strong><small class="text-[10px] text-rose-700 font-semibold">📅 ${escapeHtml(cm.date)}: ${escapeHtml(cm.customer)}</small></div><div class="font-extrabold text-rose-600">-₹${Number(cm.amount || 0).toLocaleString('en-IN')}</div>`;
      customMinusContainer.appendChild(row);
    });
  }
}

function renderList(targetId, list) {
  const box = document.getElementById(targetId);
  box.innerHTML = '';
  if (!list || list.length === 0) {
    box.innerHTML = '<span class="text-slate-400 text-[10.5px]">कोई नई टंकी दर्ज नहीं है।</span>';
    return;
  }
  list.forEach(item => {
    const row = document.createElement('div');
    row.className = "flex justify-between items-center py-1 border-b border-slate-100 last:border-0 gap-2";
    row.innerHTML = `<div class="truncate text-[11px] text-slate-700">📅 ${item.date}: <strong>${item.customer}</strong></div><span class="text-emerald-600 font-bold text-[11px] shrink-0">+₹${item.amount}</span>`;
    box.appendChild(row);
  });
}

function toggleAccordion(id) {
  document.getElementById(id)?.classList.toggle('hidden');
}

// ================= 7. WEDDING / FUNCTION BOOKINGS SYSTEM =================
function getTodayIsoLocal() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatTime12Hr(rawTime) {
  const t = String(rawTime || '').trim();
  if (!t || /\b(am|pm)\b/i.test(t)) return t;
  const match = t.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return t;
  let hour = parseInt(match[1], 10);
  const minute = match[2];
  if (isNaN(hour) || hour < 0 || hour > 23) return t;
  const ampm = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12 || 12;
  return `${String(hour).padStart(2, '0')}:${minute} ${ampm}`;
}

function getDeliveryTruckSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 40" class="w-8 h-5 shrink-0 drop-shadow-sm" aria-hidden="true"><rect x="2" y="6" width="36" height="22" rx="4" fill="#0284c7" stroke="#003366" stroke-width="2"/><path d="M20 11 C20 11 15 17 15 20.5 A5 5 0 0 0 25 20.5 C25 17 20 11 20 11 Z" fill="#e0f2fe"/><path d="M38 13 H50 L58 21 V28 H38 Z" fill="#f97316" stroke="#003366" stroke-width="2" stroke-linejoin="round"/><path d="M41 16 H49 L54 21 H41 Z" fill="#e0f2fe"/><rect x="3" y="27" width="56" height="3.5" rx="1.5" fill="#003366"/><circle cx="15" cy="32" r="5.5" fill="#1e293b" stroke="#ffffff" stroke-width="1.5"/><circle cx="15" cy="32" r="2" fill="#cbd5e1"/><circle cx="48" cy="32" r="5.5" fill="#1e293b" stroke="#ffffff" stroke-width="1.5"/><circle cx="48" cy="32" r="2" fill="#cbd5e1"/></svg>`;
}

function toggleBookingDetails(idx) {
  document.getElementById(`bookingDetailBox-${idx}`)?.classList.toggle('hidden');
  document.getElementById(`bookingDetailArrow-${idx}`)?.classList.toggle('rotate-180');
}

function updateBookingBadgesAndAlert() {
  const todayIso = getTodayIsoLocal();
  const pendingList = globalBookings.filter(b => b.status !== 'Delivered');
  const pendingCount = pendingList.length;
  const todayCount = pendingList.filter(b => b.deliveryDateIso === todayIso).length;

  const navBadge = document.getElementById('navBookingBadge');
  if (navBadge) {
    if (pendingCount > 0) { navBadge.textContent = pendingCount; navBadge.classList.remove('hidden'); navBadge.classList.add('inline-flex'); }
    else { navBadge.classList.add('hidden'); navBadge.classList.remove('inline-flex'); }
  }

  const sideBadge = document.getElementById('sideBookingBadge');
  if (sideBadge) {
    if (pendingCount > 0) { sideBadge.textContent = pendingCount; sideBadge.classList.remove('hidden'); }
    else sideBadge.classList.add('hidden');
  }

  const alertBox = document.getElementById('dashBookingAlert');
  const alertText = document.getElementById('dashBookingAlertText');
  if (alertBox && alertText) {
    if (pendingCount > 0) {
      alertText.textContent = (todayCount > 0) ? `🔥 आज ${todayCount} बुकिंग की डिलीवरी है! (कुल पेंडिंग: ${pendingCount})` : `आपकी ${pendingCount} आगामी शादी / फंक्शन बुकिंग पेंडिंग हैं`;
      alertBox.classList.remove('hidden'); alertBox.classList.add('flex');
    } else {
      alertBox.classList.add('hidden'); alertBox.classList.remove('flex');
    }
  }
}

function setBookingFilter(filter) {
  currentBookingFilter = (filter === 'Delivered') ? 'Delivered' : 'Pending';
  const pendingBtn = document.getElementById('bookingFilterPending');
  const deliveredBtn = document.getElementById('bookingFilterDelivered');
  const pendingCountBadge = document.getElementById('bookingFilterPendingCount');
  const deliveredCountBadge = document.getElementById('bookingFilterDeliveredCount');

  if (pendingBtn && deliveredBtn) {
    if (currentBookingFilter === 'Pending') {
      pendingBtn.className = "py-1.5 px-3 rounded-xl text-xs font-bold bg-white text-brand-blue shadow-sm transition flex items-center justify-center gap-1.5";
      deliveredBtn.className = "py-1.5 px-3 rounded-xl text-xs font-bold bg-white/15 text-white border border-white/20 transition flex items-center justify-center gap-1.5";
      if (pendingCountBadge) pendingCountBadge.className = "bg-amber-400 text-slate-900 text-[10px] font-extrabold px-1.5 py-0.2 rounded-full";
      if (deliveredCountBadge) deliveredCountBadge.className = "bg-white/25 text-white text-[10px] font-extrabold px-1.5 py-0.2 rounded-full";
    } else {
      deliveredBtn.className = "py-1.5 px-3 rounded-xl text-xs font-bold bg-white text-brand-blue shadow-sm transition flex items-center justify-center gap-1.5";
      pendingBtn.className = "py-1.5 px-3 rounded-xl text-xs font-bold bg-white/15 text-white border border-white/20 transition flex items-center justify-center gap-1.5";
      if (deliveredCountBadge) deliveredCountBadge.className = "bg-emerald-500 text-white text-[10px] font-extrabold px-1.5 py-0.2 rounded-full";
      if (pendingCountBadge) pendingCountBadge.className = "bg-white/25 text-white text-[10px] font-extrabold px-1.5 py-0.2 rounded-full";
    }
  }
  renderBookings();
}

function renderBookings() {
  const container = document.getElementById('bookingsListContainer');
  const emptyBox = document.getElementById('bookingsEmptyBox');
  const emptyText = document.getElementById('bookingsEmptyText');
  if (!container || !emptyBox) return;

  const pendingList = globalBookings.filter(b => b.status !== 'Delivered');
  const deliveredList = globalBookings.filter(b => b.status === 'Delivered');

  const pCountEl = document.getElementById('bookingFilterPendingCount');
  const dCountEl = document.getElementById('bookingFilterDeliveredCount');
  if (pCountEl) pCountEl.textContent = pendingList.length;
  if (dCountEl) dCountEl.textContent = deliveredList.length;

  const listToShow = (currentBookingFilter === 'Delivered') ? deliveredList : pendingList;
  container.innerHTML = '';

  if (listToShow.length === 0) {
    emptyBox.classList.remove('hidden');
    if (emptyText) emptyText.textContent = (currentBookingFilter === 'Delivered') ? "अभी कोई पूरी हुई बुकिंग दर्ज नहीं है।" : "अभी कोई आगामी शादी या फंक्शन बुकिंग पेंडिंग नहीं है।";
    return;
  }

  emptyBox.classList.add('hidden');
  const todayIso = getTodayIsoLocal();

  listToShow.forEach((b, idx) => {
    const isDelivered = b.status === 'Delivered';
    const isToday = !isDelivered && b.deliveryDateIso === todayIso;
    const isPastDue = !isDelivered && b.deliveryDateIso && b.deliveryDateIso < todayIso;

    let headerBgClass = 'bg-[#003366] text-white', cardBorderClass = 'border-slate-300';
    let statusPillHtml = `<span class="bg-white/20 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">📅 आगामी</span>`;

    if (isDelivered) {
      headerBgClass = 'bg-emerald-700 text-white'; cardBorderClass = 'border-emerald-300';
      statusPillHtml = `<span class="bg-white text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full">✓ डिलीवरी पूर्ण</span>`;
    } else if (isToday) {
      headerBgClass = 'bg-gradient-to-r from-rose-600 to-orange-600 text-white'; cardBorderClass = 'border-rose-400 ring-2 ring-rose-200';
      statusPillHtml = `<span class="bg-white text-rose-600 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shadow-sm">🔥 आज डिलीवरी!</span>`;
    } else if (isPastDue) {
      headerBgClass = 'bg-amber-700 text-white'; cardBorderClass = 'border-amber-300';
      statusPillHtml = `<span class="bg-amber-200 text-amber-950 text-[10px] font-extrabold px-2 py-0.5 rounded-full">⏰ पेंडिंग</span>`;
    }

    const assignBadgeHtml = (b.assignedType === 'ALL')
      ? `<span class="bg-white/20 text-blue-100 text-[9.5px] font-bold px-2 py-0.5 rounded-full">सभी (ALL)</span>`
      : `<span class="bg-amber-300 text-slate-900 text-[9.5px] font-extrabold px-2 py-0.5 rounded-full">आपकी ड्यूटी</span>`;

    const cleanPhone = String(b.mobile || '').replace(/[^\d+]/g, '');
    const hasPhone = cleanPhone.length >= 10;
    const telHref = hasPhone ? `tel:${cleanPhone}` : 'javascript:void(0)';

    const rawLoc = String(b.location || '').trim();
    const hasLocation = rawLoc.length > 0;
    const isMapUrl = /^https?:\/\//i.test(rawLoc);
    const mapHref = hasLocation ? (isMapUrl ? rawLoc : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(rawLoc)}`) : 'javascript:void(0)';

    const totalAmt = Number(b.totalAmount || 0);
    const advAmt = Number(b.advanceAmount || 0);
    const dueAmt = Number(b.dueAmount !== undefined ? b.dueAmount : Math.max(0, totalAmt - advAmt));
    const formattedTime = formatTime12Hr(b.deliveryTime);

    const card = document.createElement('div');
    card.className = `bg-white rounded-2xl border ${cardBorderClass} shadow-md overflow-hidden`;
    card.innerHTML = `
      <div class="${headerBgClass} px-3.5 py-2 flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 flex-wrap min-w-0">
          <span class="bg-black/25 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md">#${idx + 1}</span>
          <span class="text-xs font-extrabold truncate">🎉 ${escapeHtml(b.eventType || 'फंक्शन')}</span>
          ${assignBadgeHtml}
        </div>
        <div class="shrink-0">${statusPillHtml}</div>
      </div>
      <div class="p-3.5 space-y-2.5">
        <div class="bg-blue-50/70 border border-blue-200/80 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">${getDeliveryTruckSvg()}<div class="min-w-0 leading-tight"><span class="block text-[9.5px] font-bold text-slate-500">डिलीवरी तारीख व समय</span><strong class="block text-xs font-extrabold text-brand-blue truncate">${escapeHtml(b.deliveryDate || 'तारीख तय नहीं')}${formattedTime ? ` • ${escapeHtml(formattedTime)}` : ''}</strong></div></div>
          <span class="shrink-0 bg-white border border-sky-300 text-sky-800 text-xs font-extrabold px-2.5 py-1 rounded-lg shadow-sm">💧 ${Number(b.jarQty || 0)} जार</span>
        </div>
        <div class="flex items-center justify-between gap-2 px-0.5">
          <div class="min-w-0"><span class="block text-[10px] text-slate-500 font-semibold">ग्राहक का नाम</span><strong class="block text-sm font-extrabold text-slate-900 truncate">${escapeHtml(b.customerName || 'ग्राहक')}</strong></div>
          <div class="text-right shrink-0 ${dueAmt > 0 ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'} border rounded-xl px-2.5 py-1"><span class="block text-[9.5px] font-bold ${dueAmt > 0 ? 'text-rose-700' : 'text-emerald-700'}">बाकी लेने हैं</span><strong class="text-sm font-extrabold ${dueAmt > 0 ? 'text-rose-600' : 'text-emerald-600'}">₹${dueAmt.toLocaleString('en-IN')}</strong></div>
        </div>
        <div class="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex items-start gap-2 text-[11px]"><i class="fa-solid fa-location-dot text-rose-500 mt-0.5 shrink-0"></i><div class="min-w-0 flex-1 text-slate-700 font-semibold break-words">${hasLocation ? (isMapUrl ? 'Google Maps लोकेशन लिंक संलग्न है' : escapeHtml(rawLoc)) : 'लोकेशन दर्ज नहीं है'}</div></div>
        <div id="bookingDetailBox-${idx}" class="${isToday ? '' : 'hidden'} space-y-2 pt-0.5">
          <div class="grid grid-cols-3 gap-1.5 text-center">
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-2"><span class="block text-[9.5px] font-bold text-slate-500">कुल बिल</span><strong class="text-xs font-extrabold text-slate-800">₹${totalAmt.toLocaleString('en-IN')}</strong></div>
            <div class="bg-emerald-50/80 border border-emerald-200 rounded-xl p-2"><span class="block text-[9.5px] font-bold text-emerald-700">एडवांस जमा</span><strong class="text-xs font-extrabold text-emerald-600">₹${advAmt.toLocaleString('en-IN')}</strong></div>
            <div class="${dueAmt > 0 ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'} border rounded-xl p-2"><span class="block text-[9.5px] font-bold ${dueAmt > 0 ? 'text-rose-700' : 'text-emerald-700'}">बकाया</span><strong class="text-xs font-extrabold ${dueAmt > 0 ? 'text-rose-600' : 'text-emerald-600'}">₹${dueAmt.toLocaleString('en-IN')}</strong></div>
          </div>
          ${b.notes ? `<div class="bg-amber-50/80 border border-amber-200 rounded-xl p-2.5 flex items-start gap-2 text-[11px]"><i class="fa-solid fa-note-sticky text-amber-600 mt-0.5 shrink-0"></i><div class="text-amber-950 font-medium break-words"><strong>नोट:</strong> ${escapeHtml(b.notes)}</div></div>` : ''}
          <div class="flex items-center justify-between text-[10px] text-slate-400 font-mono px-1"><span>बुकिंग ID: #${escapeHtml(b.bookingId || '')}</span><span>मोबाइल: ${hasPhone ? escapeHtml(b.mobile) : 'उपलब्ध नहीं'}</span></div>
        </div>
        <div class="grid grid-cols-3 gap-2 pt-0.5">
          <a href="${telHref}" ${hasPhone ? '' : 'aria-disabled="true"'} class="${hasPhone ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm active:scale-95' : 'bg-slate-100 text-slate-400 pointer-events-none'} py-2 px-2 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1 transition"><i class="fa-solid fa-phone"></i><span>${hasPhone ? 'कॉल करें' : 'नंबर नहीं'}</span></a>
          <a href="${mapHref}" ${hasLocation ? 'target="_blank" rel="noopener noreferrer"' : 'aria-disabled="true"'} class="${hasLocation ? 'bg-brand-blue hover:bg-blue-900 text-white shadow-sm active:scale-95' : 'bg-slate-100 text-slate-400 pointer-events-none'} py-2 px-2 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1 transition"><i class="fa-solid fa-map-location-dot"></i><span>मैप खोलें</span></a>
          <button type="button" onclick="toggleBookingDetails(${idx})" class="bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 border border-slate-200 py-2 px-2 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1 transition"><span>डिटेल</span><i id="bookingDetailArrow-${idx}" class="fa-solid fa-chevron-down text-[9px] transition-transform duration-200 ${isToday ? 'rotate-180' : ''}"></i></button>
        </div>
      </div>`;
    container.appendChild(card);
  });
}

// ================= 8. CAREER REPORT & INCREMENT PROGRESS =================
function parseDateLocalSafe(dateStr) {
  if (!dateStr) return null;
  const isoMatch = String(dateStr).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
}

function calcMonthsFromJoinDate(dateStr) {
  const jd = parseDateLocalSafe(dateStr);
  if (!jd) return null;
  const now = new Date();
  if (jd > now) return 0;
  let months = (now.getFullYear() - jd.getFullYear()) * 12 + (now.getMonth() - jd.getMonth());
  if (now.getDate() < jd.getDate()) months -= 1;
  return Math.max(0, months);
}

function formatTenureDuration(dateStr, fallbackMonths = 0) {
  const pName = (typeof staffPlantProfile !== 'undefined' && staffPlantProfile.plant_name) ? staffPlantProfile.plant_name : "भारत पेयजल";
  const jd = parseDateLocalSafe(dateStr);
  if (!jd) return { main: `${fallbackMonths} माह`, sub: `${pName} के साथ` };
  const now = new Date();
  if (jd > now) return { main: "0 दिन", sub: "जॉइनिंग आगामी" };

  let years = now.getFullYear() - jd.getFullYear();
  let months = now.getMonth() - jd.getMonth();
  let days = now.getDate() - jd.getDate();

  if (days < 0) { months -= 1; days += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
  if (months < 0) { years -= 1; months += 12; }

  let mainText = (years > 0 && months > 0) ? `${years} वर्ष ${months} माह` : (years > 0 ? `${years} वर्ष${days > 0 ? ` ${days} दिन` : ''}` : (months > 0 && days > 0 ? `${months} माह ${days} दिन` : (months > 0 ? `${months} माह` : `${days} दिन`)));
  const totalFullMonths = (years * 12) + months;
  return { main: mainText, sub: totalFullMonths > 0 ? `कुल ${totalFullMonths} माह पूरे` : `${pName} के साथ` };
}

function renderCareerReport(apiRes = {}) {
  const pName = (typeof staffPlantProfile !== 'undefined' && staffPlantProfile.plant_name) ? staffPlantProfile.plant_name : "भारत पेयजल";
  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT('repJoinDateLabel', `जुड़ने की तिथि: ${currentStaff.joiningDateDisplay || '----'}`);

  const tenure = formatTenureDuration(currentStaff.joiningDate, incrementState.months);
  setT('repTotalTenure', tenure.main);
  setT('repTenureSub', tenure.sub);

  let allIncentive = 0, allReg = 0, allAlt = 0;
  globalMonthList.forEach(mKey => {
    const mData = globalMonthMap[mKey];
    if (mData) {
      allIncentive += Number(mData.totalIncentive || 0);
      allReg += Array.isArray(mData.regList) ? mData.regList.length : 0;
      allAlt += Array.isArray(mData.altList) ? mData.altList.length : 0;
    }
  });

  const allCust = allReg + allAlt;
  setT('repTotalIncentive', `₹${allIncentive.toLocaleString('en-IN')}`);
  setT('repTotalCustomers', `${allCust} ग्राहक`);
  setT('repCustSplit', `${allReg} रेगुलर + ${allAlt} अल्टरनेटिव`);

  const apiStaff = apiRes.staff || {};
  const apiInc = apiRes.increment || {};
  let incCount = Math.min(Math.floor(incrementState.months / 12), Math.floor(allCust / 36));
  if (apiInc.incrementCount !== undefined) incCount = Number(apiInc.incrementCount) || 0;
  else if (apiStaff.incrementCount !== undefined) incCount = Number(apiStaff.incrementCount) || 0;

  setT('repIncrementCount', `${incCount} बार`);
  setT('repIncrementSub', (incCount > 0) ? "वार्षिक इंक्रीमेंट अर्जित" : (isLoggedIn ? "पहला लक्ष्य प्रगति पर" : `${pName} परिवार`));
}

function calculateIncrementProgress(apiRes = {}) {
  const apiStaff = apiRes.staff || {};
  const apiInc = apiRes.increment || {};
  let monthsCount = Object.keys(globalMonthMap).length;
  if (apiInc.completedMonths !== undefined) monthsCount = Number(apiInc.completedMonths) || 0;
  else if (apiStaff.completedMonths !== undefined) monthsCount = Number(apiStaff.completedMonths) || 0;
  else {
    const joinedMonths = calcMonthsFromJoinDate(currentStaff.joiningDate);
    if (joinedMonths !== null) monthsCount = joinedMonths;
  }

  let totalNewCustomers = 0;
  if (apiInc.totalCustomers !== undefined) totalNewCustomers = Number(apiInc.totalCustomers) || 0;
  else if (apiStaff.totalCustomers !== undefined) totalNewCustomers = Number(apiStaff.totalCustomers) || 0;
  else {
    Object.keys(globalMonthMap).slice(-12).forEach(mKey => {
      const mData = globalMonthMap[mKey];
      if (mData) totalNewCustomers += (Array.isArray(mData.regList) ? mData.regList.length : 0) + (Array.isArray(mData.altList) ? mData.altList.length : 0);
    });
  }

  incrementState = { customers: Math.max(0, totalNewCustomers), months: Math.max(0, monthsCount), targetCustomers: 36, targetMonths: 12 };
}

function updateIncrementProgress() {
  const { customers, months, targetCustomers, targetMonths } = incrementState;
  const custPercent = Math.min(100, Math.round((customers / targetCustomers) * 100));
  const custRemaining = Math.max(0, targetCustomers - customers);
  const isCustDone = customers >= targetCustomers;

  const displayMonths = Math.min(targetMonths, months);
  const monthPercent = Math.min(100, Math.round((displayMonths / targetMonths) * 100));
  const monthRemaining = Math.max(0, targetMonths - displayMonths);
  const isMonthDone = months >= targetMonths;

  const overallPercent = Math.round((custPercent + monthPercent) / 2);
  const isEligible = isCustDone && isMonthDone;

  const overallBadge = document.getElementById('incOverallBadge');
  if (overallBadge) {
    overallBadge.textContent = isEligible ? "🎉 पात्र (Eligible)" : `प्रगति पर (${overallPercent}%)`;
    overallBadge.className = isEligible ? "inline-block bg-emerald-400 text-slate-900 text-[10px] font-extrabold px-2.5 py-1 rounded-full whitespace-nowrap shadow-sm" : "inline-block bg-amber-400 text-slate-900 text-[10px] font-extrabold px-2.5 py-1 rounded-full whitespace-nowrap shadow-sm";
  }

  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT('incCustProgressLabel', `आपकी वेतन वृद्धि प्रगति: ${customers} / ${targetCustomers} नए ग्राहक पूरे (${custPercent}%)`);
  setT('incCustPercentBadge', `${custPercent}%`);
  const custBar = document.getElementById('incCustBar');
  if (custBar) custBar.style.width = `${custPercent}%`;
  setT('incCustHint', isCustDone ? "🎉 बधाई हो! न्यूनतम 36 नए ग्राहकों का लक्ष्य पूरा हुआ" : `लक्ष्य पूरा करने के लिए ${custRemaining} नए ग्राहक और जोड़ें`);

  setT('incMonthProgressLabel', months > targetMonths ? `सेवाकाल: ${targetMonths} / ${targetMonths} माह पूरे (कुल ${months} माह)` : `सेवाकाल: ${displayMonths} / ${targetMonths} माह पूरे`);
  setT('incMonthPercentBadge', `${monthPercent}%`);
  const monthBar = document.getElementById('incMonthBar');
  if (monthBar) monthBar.style.width = `${monthPercent}%`;
  setT('incMonthHint', isMonthDone ? "✓ 1 वर्ष (12 माह) का सेवाकाल पूर्ण हुआ" : `वार्षिक समीक्षा में ${monthRemaining} माह शेष`);

  const summaryBox = document.getElementById('incSummaryBox');
  const summaryText = document.getElementById('incSummaryText');
  if (summaryBox && summaryText) {
    if (isEligible) {
      summaryBox.className = "bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 flex items-center gap-2";
      summaryText.textContent = "बधाई हो! आपने दोनों शर्तें पूरी कर ली हैं — आप वार्षिक वेतन वृद्धि (Increment) के लिए पात्र हैं!";
    } else {
      const perMonthNeed = monthRemaining > 0 ? Math.max(1, Math.ceil(custRemaining / monthRemaining)) : custRemaining;
      summaryText.textContent = `हर माह औसतन ${perMonthNeed} नए ग्राहक जोड़कर आप आसानी से वार्षिक वेतन वृद्धि का लक्ष्य पूरा कर सकते हैं!`;
    }
  }

  const cond1Badge = document.getElementById('incCond1Badge');
  const cond2Badge = document.getElementById('incCond2Badge');
  if (cond1Badge) {
    cond1Badge.textContent = isMonthDone ? "✓ पूर्ण" : `${displayMonths} / ${targetMonths} माह`;
    cond1Badge.className = isMonthDone ? "text-[9px] bg-emerald-100 text-emerald-700 font-bold px-2 py-0.5 rounded-full whitespace-nowrap" : "text-[9px] bg-slate-200 text-slate-700 font-bold px-2 py-0.5 rounded-full whitespace-nowrap";
  }
  if (cond2Badge) {
    cond2Badge.textContent = isCustDone ? "✓ पूर्ण" : `${customers} / ${targetCustomers} ग्राहक`;
    cond2Badge.className = isCustDone ? "text-[9px] bg-emerald-100 text-emerald-700 font-bold px-2 py-0.5 rounded-full whitespace-nowrap" : "text-[9px] bg-blue-100 text-brand-blue font-bold px-2 py-0.5 rounded-full whitespace-nowrap";
  }

  setT('dashIncPercent', isEligible ? "पात्र ✓" : `${custPercent}%`);
  const dashBar = document.getElementById('dashIncBar');
  if (dashBar) dashBar.style.width = `${custPercent}%`;
  setT('dashIncCustText', `${customers} / ${targetCustomers} नए ग्राहक`);
  setT('dashIncMonthText', `सेवाकाल: ${displayMonths} / ${targetMonths} माह`);
}

function animateIncrementBars() {
  const custBar = document.getElementById('incCustBar');
  const monthBar = document.getElementById('incMonthBar');
  if (!custBar || !monthBar) return;
  const custTargetW = Math.min(100, Math.round((incrementState.customers / incrementState.targetCustomers) * 100)) + '%';
  const monthTargetW = Math.min(100, Math.round((Math.min(incrementState.targetMonths, incrementState.months) / incrementState.targetMonths) * 100)) + '%';
  custBar.style.width = '0%'; monthBar.style.width = '0%';
  requestAnimationFrame(() => { setTimeout(() => { custBar.style.width = custTargetW; monthBar.style.width = monthTargetW; }, 60); });
}

// ================= 9. DIGITAL EMPLOYEE ID CARD & PAYSLIP SYSTEM =================
function syncIdCardData() {
  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT('idCardName', currentStaff.name || "जल मित्र");
  setT('idCardStaffId', currentStaff.id || "BP---");
  setT('idCardPhone', currentStaff.phone || "पंजीकृत सदस्य");
  setT('idCardDob', currentStaff.dob || "----");
  setT('idCardJoinDate', currentStaff.joiningDateDisplay || "----");
  setT('idCardMonth', currentSelectedMonth || "सत्यापित सदस्य");
  applyProfilePhotoUI();
  if (typeof applyStaffPlantBranding === 'function') applyStaffPlantBranding();
}

function openIdCardModal() {
  if (!isLoggedIn) { showLoginModal(false); return; }
  syncIdCardData();
  const modal = document.getElementById('idCardModal');
  if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); document.body.classList.add('overflow-hidden'); }
}

function closeIdCardModal() {
  const modal = document.getElementById('idCardModal');
  if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); document.body.classList.remove('overflow-hidden'); }
}

async function captureIdCardCanvas() {
  const cardEl = document.getElementById('digitalIdCardCapture');
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  cardEl.classList.add('id-card-capturing');
  try {
    return await html2canvas(cardEl, {
      scale: 3, useCORS: true, backgroundColor: '#ffffff', logging: false,
      onclone: (doc) => { const c = doc.getElementById('digitalIdCardCapture'); if (c) { c.style.width = '340px'; c.style.maxWidth = '340px'; c.style.margin = '0 auto'; c.style.boxShadow = 'none'; } }
    });
  } finally { cardEl.classList.remove('id-card-capturing'); }
}

async function downloadIdCard() {
  const btn = document.getElementById('downloadIdBtn');
  const orig = btn.innerHTML;
  try {
    btn.disabled = true; btn.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i> <span>बन रहा है...</span>`;
    const canvas = await captureIdCardCanvas();
    const link = document.createElement('a');
    link.download = `ID-Card-${currentStaffPlantId}-${currentStaff.id}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } catch (e) { alert("एरर: " + e.message); }
  finally { btn.disabled = false; btn.innerHTML = orig; }
}

async function shareIdCard() {
  const btn = document.getElementById('shareIdBtn');
  const orig = btn.innerHTML;
  const pName = (typeof staffPlantProfile !== 'undefined' && staffPlantProfile.plant_name) ? staffPlantProfile.plant_name : "भारत पेयजल";
  const shareCaption = `🇮🇳 मुझे गर्व है कि मैं *${pName}* परिवार का अधिकृत *जल मित्र* हूँ!\n👤 नाम: ${currentStaff.name}\n🆔 Staff ID: ${currentStaff.id} (${currentStaffPlantId})`;
  try {
    btn.disabled = true; btn.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i> <span>तैयार हो रहा...</span>`;
    if (typeof html2canvas !== 'undefined' && navigator.share) {
      const canvas = await captureIdCardCanvas();
      const blob = await new Promise(r => canvas.toBlob(r, 'image/png', 1.0));
      if (blob) {
        const file = new File([blob], `ID-Card-${currentStaff.id}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ title: 'ID Card', text: shareCaption, files: [file] }); return; }
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareCaption)}`, '_blank');
  } catch (e) { if (e && e.name !== 'AbortError') window.open(`https://wa.me/?text=${encodeURIComponent(shareCaption)}`, '_blank'); }
  finally { btn.disabled = false; btn.innerHTML = orig; }
}

function syncSalarySlipData() {
  const d = (typeof getOrComputeStaffMonthData === 'function' ? getOrComputeStaffMonthData(currentSelectedMonth) : globalMonthMap[currentSelectedMonth]) || {};
  const baseSalary = Number(d.baseSalary || 0);
  const regInc = Number(d.regIncentiveTotal || 0);
  const altInc = Number(d.altIncentiveTotal || 0);
  const targetBonus = Number(d.bookingPercentBonus || 0) + Number(d.customPlusTotal || 0);
  const attBonus = Number(d.attendanceBonus || 0);
  const grossTotal = baseSalary + regInc + altInc + targetBonus + attBonus;

  const leaveCut = Number(d.leaveCut || 0);
  const missedCut = Number(d.missedDeliveries || 0);
  const penaltyCut = Number(d.damagePenalty || 0);
  const advanceCut = Number(d.advanceTaken || 0);
  const totalDeductions = leaveCut + missedCut + penaltyCut + advanceCut;

  const netPay = d.inHand !== undefined ? Number(d.inHand) : (grossTotal - totalDeductions);
  const paid = (d.paidAmount !== undefined && d.paidAmount !== null && d.paidAmount !== "") ? Number(d.paidAmount) : 0;
  const due = Math.max(0, netPay - paid);

  const now = new Date();
  const issueDateStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  const setT = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  setT('slipMonthBadge', d.month || currentSelectedMonth || "चालू माह");
  setT('slipStaffName', currentStaff.name || "जल मित्र");
  setT('slipStaffId', `${currentStaff.id || "BP---"} (${currentStaffPlantId})`);
  setT('slipBaseSalary', `₹${baseSalary.toLocaleString('en-IN')}`);
  setT('slipRegIncentive', `+₹${regInc.toLocaleString('en-IN')}`);
  setT('slipAltIncentive', `+₹${altInc.toLocaleString('en-IN')}`);
  setT('slipTargetBonus', `+₹${targetBonus.toLocaleString('en-IN')}`);
  setT('slipAttBonus', `+₹${attBonus.toLocaleString('en-IN')}`);
  setT('slipGrossTotal', `₹${grossTotal.toLocaleString('en-IN')}`);
  setT('slipLeaveCut', `-₹${leaveCut.toLocaleString('en-IN')}`);
  setT('slipMissedCut', `-₹${missedCut.toLocaleString('en-IN')}`);
  setT('slipPenaltyCut', `-₹${penaltyCut.toLocaleString('en-IN')}`);
  setT('slipAdvanceCut', `-₹${advanceCut.toLocaleString('en-IN')}`);
  setT('slipTotalDeductions', `-₹${totalDeductions.toLocaleString('en-IN')}`);
  setT('slipNetPay', `₹${netPay.toLocaleString('en-IN')}`);
  setT('slipPaid', `₹${paid.toLocaleString('en-IN')}`);
  setT('slipDue', `₹${due.toLocaleString('en-IN')}`);
  setT('slipIssueDate', issueDateStr);
  if (typeof applyStaffPlantBranding === 'function') applyStaffPlantBranding();
}

function openSalarySlipModal() {
  if (!isLoggedIn) { showLoginModal(false); return; }
  syncSalarySlipData();
  const modal = document.getElementById('salarySlipModal');
  if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); document.body.classList.add('overflow-hidden'); }
}

function closeSalarySlipModal() {
  const modal = document.getElementById('salarySlipModal');
  if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); document.body.classList.remove('overflow-hidden'); }
}

async function captureSalarySlipCanvas() {
  const slipEl = document.getElementById('salarySlipCapture');
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  slipEl.classList.add('payslip-capturing');
  try {
    return await html2canvas(slipEl, {
      scale: 3, useCORS: true, backgroundColor: '#ffffff', logging: false, windowWidth: 800,
      onclone: (doc) => { const s = doc.getElementById('salarySlipCapture'); if (s) { s.style.width = '560px'; s.style.maxWidth = '560px'; s.style.margin = '0 auto'; s.style.boxShadow = 'none'; } }
    });
  } finally { slipEl.classList.remove('payslip-capturing'); }
}

async function downloadOrPrintSalarySlip() {
  const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  if (!isStandalone && window.self === window.top && typeof window.print === 'function') {
    document.body.classList.add('printing-payslip');
    setTimeout(() => { window.print(); setTimeout(() => document.body.classList.remove('printing-payslip'), 500); }, 80);
    return;
  }
  const btn = document.getElementById('downloadSlipBtn');
  const orig = btn.innerHTML;
  try {
    btn.disabled = true; btn.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i> <span>सेव हो रहा है...</span>`;
    const canvas = await captureSalarySlipCanvas();
    const link = document.createElement('a');
    link.download = `Payslip-${currentStaffPlantId}-${currentStaff.id}-${currentSelectedMonth}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } catch (e) { alert("एरर: " + e.message); }
  finally { btn.disabled = false; btn.innerHTML = orig; }
}

async function shareSalarySlip() {
  const btn = document.getElementById('shareSlipBtn');
  const orig = btn.innerHTML;
  const pName = (typeof staffPlantProfile !== 'undefined' && staffPlantProfile.plant_name) ? staffPlantProfile.plant_name : "भारत पेयजल";
  const netVal = document.getElementById('slipNetPay')?.textContent || "₹0";
  const shareText = `🇮🇳 *${pName} - आधिकारिक वेतन पर्ची*\n📅 माह: ${currentSelectedMonth}\n👤 नाम: ${currentStaff.name} (${currentStaff.id})\n✅ शुद्ध देय: *${netVal}*`;
  try {
    btn.disabled = true; btn.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i> <span>तैयार हो रहा...</span>`;
    if (typeof html2canvas !== 'undefined' && navigator.share) {
      const canvas = await captureSalarySlipCanvas();
      const blob = await new Promise(r => canvas.toBlob(r, 'image/png', 1.0));
      if (blob) {
        const file = new File([blob], `Payslip-${currentStaff.id}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ title: 'वेतन पर्ची', text: shareText, files: [file] }); return; }
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank');
  } catch (e) { if (e && e.name !== 'AbortError') window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank'); }
  finally { btn.disabled = false; btn.innerHTML = orig; }
}

function logout() {
  const oldCacheKey = getStaffDataCacheKey(currentStaffPlantId, localStorage.getItem('bp_staff_id'));
  if (oldCacheKey) localStorage.removeItem(oldCacheKey);
  localStorage.removeItem('bp_staff_id');
  localStorage.removeItem('bp_staff_pin');
  localStorage.removeItem('bp_remember_me');

  isLoggedIn = false;
  closeIdCardModal();
  closeSalarySlipModal();
  if (typeof closeStaffLogDetailModal === 'function') closeStaffLogDetailModal();
  document.getElementById('inputPin').value = '';

  currentStaff = { name: "अतिथि", id: "BP---", phone: "पंजीकृत सदस्य", photo: "", dob: "", joiningDate: "", joiningDateDisplay: "" };
  globalMonthMap = {}; globalMonthList = []; globalBookings = []; globalStaffLogs = []; currentDisplayedPassbookLogs = [];
  updateBookingBadgesAndAlert(); renderBookings();
  if (typeof renderStaffPassbookLogs === 'function') renderStaffPassbookLogs();

  incrementState = { customers: 0, months: 0, targetCustomers: 36, targetMonths: 12 };
  updateIncrementProgress(); renderCareerReport(); applyProfilePhotoUI();

  document.getElementById('sideStaffName').textContent = "लॉगिन नहीं हैं";
  document.getElementById('sideStaffId').textContent = "ID: ----";
  document.getElementById('sideLoginBtn').classList.remove('hidden');
  document.getElementById('sideLogoutBtn').classList.add('hidden');
  document.getElementById('sideLogoutBtn').classList.remove('flex');
  showLoginModal(false);
}
// === END OF STAFF APP.JS ===