/**
 * ماژول تقویم شمسی (جلالی)، تبدیل تاریخ و پایگاه آفلاین مناسبت‌های رسمی ایران
 */
const JALALI_MONTHS = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"
];

const WEEKDAYS_FA = [
  "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"
];

function gregorianToJalali(gy, gm, gd) {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let gy2 = gm > 2 ? gy + 1 : gy;
  let days = 355666 + 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + g_d_m[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  let jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return { jy, jm, jd };
}

function toPersianDigits(input) {
  const digits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  return String(input).replace(/\d/g, (d) => digits[d]);
}

function formatDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getJalaliInfo(dateObj) {
  const { jy, jm, jd } = gregorianToJalali(
    dateObj.getFullYear(),
    dateObj.getMonth() + 1,
    dateObj.getDate()
  );
  const weekdayIndex = dateObj.getDay();
  const weekday = WEEKDAYS_FA[weekdayIndex];
  const monthName = JALALI_MONTHS[jm - 1];
  const fullText = `${toPersianDigits(jd)} ${monthName} ${toPersianDigits(jy)}`;
  const shortKey = `${String(jm).padStart(2, "0")}-${String(jd).padStart(2, "0")}`;

  const occasionData = getOccasionsForDate(shortKey, weekdayIndex);
  return {
    jy,
    jm,
    jd,
    monthName,
    weekday,
    fullText,
    shortKey,
    occasions: occasionData.list,
    isHoliday: occasionData.isHoliday
  };
}

const FIXED_SOLAR_OCCASIONS = {
  "01-01": { list: ["جشن نوروز / جشن سال نو"], holiday: true },
  "01-02": { list: ["عید نوروز"], holiday: true },
  "01-03": { list: ["عید نوروز"], holiday: true },
  "01-04": { list: ["عید نوروز"], holiday: true },
  "01-12": { list: ["روز جمهوری اسلامی"], holiday: true },
  "01-13": { list: ["جشن سیزده‌به‌در / روز طبیعت"], holiday: true },
  "02-01": { list: ["روز بزرگداشت سعدی"], holiday: false },
  "02-12": { list: ["روز معلم"], holiday: false },
  "02-25": { list: ["روز بزرگداشت فردوسی"], holiday: false },
  "03-14": { list: ["رحلت حضرت امام خمینی"], holiday: true },
  "03-15": { list: ["قیام ۱۵ خرداد"], holiday: true },
  "04-01": { list: ["جشن آب‌پاشونک / آغاز تابستان"], holiday: false },
  "04-14": { list: ["روز قلم"], holiday: false },
  "06-01": { list: ["روز بزرگداشت ابوعلی سینا و روز پزشک"], holiday: false },
  "07-01": { list: ["آغاز سال تحصیلی"], holiday: false },
  "07-20": { list: ["روز بزرگداشت حافظ"], holiday: false },
  "08-13": { list: ["روز دانش‌آموز"], holiday: false },
  "09-16": { list: ["روز دانشجو"], holiday: false },
  "09-30": { list: ["شب یلدا"], holiday: false },
  "10-05": { list: ["روز ایمنی در برابر زلزله"], holiday: false },
  "11-22": { list: ["پیروزی انقلاب اسلامی"], holiday: true },
  "12-05": { list: ["روز بزرگداشت خواجه نصیرالدین طوسی و روز مهندس"], holiday: false },
  "12-29": { list: ["روز ملی شدن صنعت نفت ایران"], holiday: true }
};

function getOccasionsForDate(shortKey, weekdayIndex) {
  const entry = FIXED_SOLAR_OCCASIONS[shortKey];
  const isFriday = weekdayIndex === 5;
  if (entry) {
    return {
      list: entry.list,
      isHoliday: entry.holiday || isFriday
    };
  }
  return {
    list: isFriday ? ["جمعه (تعطیل هفتگی)"] : [],
    isHoliday: isFriday
  };
}
// تبدیل تاریخ شمسی به میلادی برای رفتن به تاریخ دلخواه
function jalaliToGregorian(jy, jm, jd) {
  jy += 1595;
  let days = -355668 + 365 * jy + Math.floor(jy / 33) * 8 + Math.floor(((jy % 33) + 3) / 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const sal_a = [0, 31, ((gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm;
  for (gm = 1; gm <= 12 && gd > sal_a[gm]; gm++) gd -= sal_a[gm];
  return new Date(gy, gm - 1, gd);
}
