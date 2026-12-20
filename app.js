const START_HOUR = 5;
const END_HOUR = 23;
const PRESET_COLORS = ["#dcfce7", "#dbeafe", "#fef3c7", "#fce7f3", "#ede9fe", "#fee2e2", "#e0f2fe"];

let currentDate = new Date();
let deferredInstallPrompt = null;

function getContrastTextColor(hex) {
  if (!hex || !hex.startsWith("#")) return "#0f172a";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? "#0f172a" : "#ffffff";
}

function showSaveStatus(message) {
  const el = document.getElementById("saveStatus");
  if (el) el.textContent = message;
}

async function renderDay() {
  const dateKey = formatDateKey(currentDate);
  const info = getJalaliInfo(currentDate);

  document.getElementById("jalaliDateDisplay").textContent = info.fullText;
  document.getElementById("weekdayDisplay").textContent = info.weekday;

  const jdEl = document.getElementById("jumpDay");
  const jmEl = document.getElementById("jumpMonth");
  const jyEl = document.getElementById("jumpYear");
  if (jdEl) jdEl.value = info.jd;
  if (jmEl) jmEl.value = info.jm;
  if (jyEl) jyEl.value = info.jy;

  const badge = document.getElementById("holidayBadge");
  badge.classList.toggle("hidden", !info.isHoliday);

  const occasionsEl = document.getElementById("occasionsDisplay");
  occasionsEl.textContent = info.occasions.length
    ? "مناسبت: " + info.occasions.join(" | ")
    : "مناسبتی ثبت نشده است.";

  const entries = await getEntriesByDate(dateKey);
  const entryMap = {};
  entries.forEach((e) => (entryMap[e.hour] = e));

  const container = document.getElementById("hoursContainer");
  container.innerHTML = "";
  let filledCount = 0;

  for (let h = START_HOUR; h < END_HOUR; h++) {
    const data = entryMap[h] || { text: "", color: "" };
    if (data.text.trim()) filledCount++;

    const card = document.createElement("div");
    card.className = "hour-card";

    const header = document.createElement("div");
    header.className = "hour-card-header";

    const label = document.createElement("span");
    label.className = "hour-label";
    label.textContent = `ساعت ${toPersianDigits(h)} تا ${toPersianDigits(h + 1)}`;

    const colorControls = document.createElement("div");
    colorControls.className = "color-controls";

    const textarea = document.createElement("textarea");
    textarea.className = "activity-input";
    textarea.placeholder = "فعالیت این ساعت را بنویسید...";
    textarea.value = data.text;
    let currentColor = data.color || "";

    const applyColorStyle = (hex) => {
      currentColor = hex;
      if (hex) {
        textarea.style.backgroundColor = hex;
        textarea.style.color = getContrastTextColor(hex);
      } else {
        textarea.style.backgroundColor = "#ffffff";
        textarea.style.color = "#0f172a";
      }
      colorControls.querySelectorAll(".color-swatch").forEach((sw) => {
        sw.classList.toggle("active", sw.dataset.color === hex);
      });
    };

    const persist = async () => {
      showSaveStatus("در حال ذخیره...");
      await saveHourEntry(dateKey, h, textarea.value, currentColor);
      showSaveStatus("ذخیره شد.");
      updateFilledCount();
    };

    PRESET_COLORS.forEach((colorHex) => {
      const sw = document.createElement("button");
      sw.type = "button";
      sw.className = "color-swatch";
      sw.style.backgroundColor = colorHex;
      sw.dataset.color = colorHex;
      sw.title = "انتخاب رنگ";
      sw.addEventListener("click", () => {
        applyColorStyle(colorHex);
        persist();
      });
      colorControls.appendChild(sw);
    });

    const customPicker = document.createElement("input");
    customPicker.type = "color";
    customPicker.className = "custom-color-input";
    customPicker.value = currentColor || "#ffffff";
    customPicker.title = "رنگ سفارشی";
    customPicker.addEventListener("input", () => {
      applyColorStyle(customPicker.value);
      persist();
    });

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "clear-color-btn";
    clearBtn.textContent = "حذف رنگ";
    clearBtn.addEventListener("click", () => {
      applyColorStyle("");
      persist();
    });

    colorControls.appendChild(customPicker);
    colorControls.appendChild(clearBtn);

    let debounceTimer;
    textarea.addEventListener("input", () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(persist, 300);
    });

    applyColorStyle(currentColor);

    header.appendChild(label);
    header.appendChild(colorControls);
    card.appendChild(header);
    card.appendChild(textarea);
    container.appendChild(card);
  }

  document.getElementById("filledCount").textContent = `${toPersianDigits(filledCount)} ساعت ثبت‌شده`;
}

async function updateFilledCount() {
  const dateKey = formatDateKey(currentDate);
  const entries = await getEntriesByDate(dateKey);
  const count = entries.filter((e) => e.text.trim()).length;
  document.getElementById("filledCount").textContent = `${toPersianDigits(count)} ساعت ثبت‌شده`;
}

async function exportToExcel(mode) {
  if (typeof ExcelJS === "undefined") {
    alert("کتابخانه اکسل بارگذاری نشده است. برای ساخت فایل اکسل به اتصال اولیه نیاز است.");
    return;
  }

  const allEntries = await getAllEntries();
  let filtered = allEntries;

  const todayKey = formatDateKey(currentDate);
  const currentInfo = getJalaliInfo(currentDate);

  if (mode === "today") {
    filtered = allEntries.filter((e) => e.dateKey === todayKey);
  } else if (mode === "month") {
    filtered = allEntries.filter((e) => {
      const [y, m, d] = e.dateKey.split("-").map(Number);
      const j = gregorianToJalali(y, m, d);
      return j.jy === currentInfo.jy && j.jm === currentInfo.jm;
    });
  } else if (mode === "custom") {
    const start = document.getElementById("exportStartDate").value;
    const end = document.getElementById("exportEndDate").value;
    if (start && end) {
      filtered = allEntries.filter((e) => e.dateKey >= start && e.dateKey <= end);
    }
  }

  filtered.sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.hour - b.hour);

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("گزارش فعالیت‌ها", {
    views: [{ rightToLeft: true }]
  });

  sheet.columns = [
    { header: "تاریخ شمسی", key: "date", width: 18 },
    { header: "روز هفته", key: "weekday", width: 14 },
    { header: "مناسبت روز", key: "occasion", width: 28 },
    { header: "ساعت", key: "hour", width: 14 },
    { header: "فعالیت ثبت‌شده", key: "activity", width: 42 }
  ];

  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
  sheet.getRow(1).alignment = { horizontal: "center", vertical: "middle" };

  filtered.forEach((item) => {
    const [y, m, d] = item.dateKey.split("-").map(Number);
    const info = getJalaliInfo(new Date(y, m - 1, d));
    const row = sheet.addRow({
      date: info.fullText,
      weekday: info.weekday,
      occasion: info.occasions.join(" | ") || "-",
      hour: `${toPersianDigits(item.hour)} تا ${toPersianDigits(item.hour + 1)}`,
      activity: item.text
    });

    row.alignment = { horizontal: "right", vertical: "middle", wrapText: true };

    if (item.color && item.color.startsWith("#")) {
      const argbBg = "FF" + item.color.slice(1).toUpperCase();
      const argbText = getContrastTextColor(item.color) === "#ffffff" ? "FFFFFFFF" : "FF0F172A";
      const cell = row.getCell("activity");
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argbBg } };
      cell.font = { color: { argb: argbText } };
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `daily-activities-${todayKey}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

document.addEventListener("DOMContentLoaded", () => {
  const daySel = document.getElementById("jumpDay");
  const monthSel = document.getElementById("jumpMonth");
  const yearSel = document.getElementById("jumpYear");

  if (daySel && monthSel && yearSel) {
    for (let d = 1; d <= 31; d++) {
      const opt = document.createElement("option");
      opt.value = d;
      opt.textContent = toPersianDigits(d);
      daySel.appendChild(opt);
    }
    JALALI_MONTHS.forEach((mName, idx) => {
      const opt = document.createElement("option");
      opt.value = idx + 1;
      opt.textContent = mName;
      monthSel.appendChild(opt);
    });
    for (let y = 1395; y <= 1420; y++) {
      const opt = document.createElement("option");
      opt.value = y;
      opt.textContent = toPersianDigits(y);
      yearSel.appendChild(opt);
    }
  }

  renderDay();

  const jumpBtn = document.getElementById("jumpBtn");
  if (jumpBtn) {
    jumpBtn.addEventListener("click", () => {
      const jy = Number(yearSel.value);
      const jm = Number(monthSel.value);
      const jd = Number(daySel.value);
      currentDate = jalaliToGregorian(jy, jm, jd);
      renderDay();
    });
  }

  document.getElementById("prevDayBtn").addEventListener("click", () => {
    currentDate.setDate(currentDate.getDate() - 1);
    renderDay();
  });

  document.getElementById("nextDayBtn").addEventListener("click", () => {
    currentDate.setDate(currentDate.getDate() + 1);
    renderDay();
  });

  document.getElementById("todayBtn").addEventListener("click", () => {
    currentDate = new Date();
    renderDay();
  });

  document.getElementById("openExportModalBtn").addEventListener("click", () => {
    document.getElementById("exportModal").classList.remove("hidden");
  });
  document.getElementById("openBackupModalBtn").addEventListener("click", () => {
    document.getElementById("backupModal").classList.remove("hidden");
  });
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.close).classList.add("hidden");
    });
  });

  document.querySelectorAll('input[name="exportRange"]').forEach((radio) => {
    radio.addEventListener("change", (e) => {
      document.getElementById("customRangeInputs").classList.toggle("hidden", e.target.value !== "custom");
    });
  });

  document.getElementById("runExportBtn").addEventListener("click", async () => {
    const mode = document.querySelector('input[name="exportRange"]:checked').value;
    await exportToExcel(mode);
    document.getElementById("exportModal").classList.add("hidden");
  });

  document.getElementById("downloadBackupBtn").addEventListener("click", async () => {
    const data = await getAllEntries();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daily-tracker-backup-${formatDateKey(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("restoreFileInput").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const entries = JSON.parse(text);
      if (Array.isArray(entries)) {
        await restoreAllEntries(entries);
        alert("بازیابی اطلاعات با موفقیت انجام شد.");
        renderDay();
      }
    } catch {
      alert("فایل پشتیبان معتبر نیست.");
    }
  });

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    document.getElementById("installBtn").classList.remove("hidden");
  });

  document.getElementById("installBtn").addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    document.getElementById("installBtn").classList.add("hidden");
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  }
});
