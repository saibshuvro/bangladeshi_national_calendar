import {
  EARLIEST_SUPPORTED_BANGLA_YEAR,
  EARLIEST_SUPPORTED_GREGORIAN_DATE,
  convertToBanglaDate,
  getGregorianDateOfBanglaMonthStart,
  getNextBanglaMonthStart,
  getBanglaSeason,
  getPreviousBanglaMonthStart,
  isEstimatedBanglaDate,
  toBanglaName
} from './utils.js';

const BANGLADESH_TIME_ZONE = 'Asia/Dhaka';
const THEME_STORAGE_KEY = 'calendar-theme';
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
let currentCalendarDate;
let selectedCalendarDate = null;

class DateTimeBN {
  constructor(givenDate = null) {
    this.bstDate = givenDate === null ? getDhakaToday() : normalizeDate(givenDate);
    this.banglaDate = convertToBanglaDate(this.bstDate);
  }
}

function getDhakaToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BANGLADESH_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());

  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return new Date(Number(values.year), Number(values.month) - 1, Number(values.day), 12);
}

function normalizeDate(value) {
  if (value instanceof Date) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate(), 12);
  }

  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    throw new TypeError('Date must use the YYYY-MM-DD format.');
  }

  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
}

function toIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isSameDate(first, second) {
  return first.getFullYear() === second.getFullYear()
    && first.getMonth() === second.getMonth()
    && first.getDate() === second.getDate();
}

function toBanglaNumber(number) {
  const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(number).split('').map((digit) => banglaDigits[digit] || digit).join('');
}

function renderTodaySummary() {
  const today = new DateTimeBN();
  const isoDate = toIsoDate(today.bstDate);
  const banglaDateElement = document.getElementById('today-bangla-date');
  const gregorianDateElement = document.getElementById('today-gregorian-date');

  banglaDateElement.textContent =
    `আজ ${toBanglaNumber(today.banglaDate.day)} ${toBanglaName(today.banglaDate.month)} `
    + `${toBanglaNumber(today.banglaDate.year)} বঙ্গাব্দ, `
    + getBanglaSeason(today.banglaDate.month);
  banglaDateElement.dateTime = isoDate;

  gregorianDateElement.textContent = new Intl.DateTimeFormat('bn-BD', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(today.bstDate);
  gregorianDateElement.dateTime = isoDate;
}

function populateCalendarGrid(selectedDate = null) {
  const container = document.getElementById('calendar-grid');
  container.replaceChildren();

  const selected = new DateTimeBN(selectedDate);
  currentCalendarDate = selected;

  const startDate = getGregorianDateOfBanglaMonthStart(
    selected.bstDate,
    selected.banglaDate.month,
    selected.banglaDate.year
  );
  const calendarStartDate = new Date(startDate);
  calendarStartDate.setDate(startDate.getDate() - startDate.getDay());

  const visibleDates = [];
  const actualToday = getDhakaToday();
  let calendarRow;

  for (let index = 0; index < 42; index += 1) {
    if (index % 7 === 0) {
      calendarRow = document.createElement('div');
      calendarRow.className = 'calendar-row';
      calendarRow.setAttribute('role', 'row');
      container.appendChild(calendarRow);
    }

    const currentDate = new Date(calendarStartDate);
    currentDate.setDate(calendarStartDate.getDate() + index);
    visibleDates.push(currentDate);

    const cell = document.createElement('div');
    cell.className = 'calendar-cell';
    cell.setAttribute('role', 'gridcell');

    if (toIsoDate(currentDate) < EARLIEST_SUPPORTED_GREGORIAN_DATE) {
      cell.classList.add('outside-month', 'unsupported-date');
      cell.setAttribute('aria-disabled', 'true');
      calendarRow.appendChild(cell);
      continue;
    }

    const banglaDate = convertToBanglaDate(currentDate);

    if (
      banglaDate.month !== selected.banglaDate.month
      || banglaDate.year !== selected.banglaDate.year
    ) {
      cell.classList.add('outside-month');
    }

    if (isSameDate(currentDate, actualToday)) {
      cell.classList.add('today');
      cell.setAttribute('aria-current', 'date');
    }

    if (selectedCalendarDate && isSameDate(currentDate, selectedCalendarDate)) {
      cell.classList.add('selected');
      cell.setAttribute('aria-selected', 'true');
    }

    const banglaDiv = document.createElement('div');
    banglaDiv.className = 'bangla-date';
    banglaDiv.textContent = toBanglaNumber(banglaDate.day);

    const englishDiv = document.createElement('div');
    englishDiv.className = 'english-date';
    englishDiv.textContent = currentDate.getDate() === 1 || index === 0
      ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(currentDate)
      : currentDate.getDate();

    const gregorianLabel = new Intl.DateTimeFormat('bn-BD', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(currentDate);
    const estimateQualifier = isEstimatedBanglaDate(currentDate)
      ? ', আনুমানিক ঐতিহাসিক হিসাব'
      : '';
    cell.setAttribute(
      'aria-label',
      `${toBanglaNumber(banglaDate.day)} ${toBanglaName(banglaDate.month)} `
      + `${toBanglaNumber(banglaDate.year)} বঙ্গাব্দ, ${gregorianLabel}${estimateQualifier}`
    );

    cell.append(banglaDiv, englishDiv);
    calendarRow.appendChild(cell);
  }

  monthHeading.textContent =
    `${toBanglaName(selected.banglaDate.month)} ${toBanglaNumber(selected.banglaDate.year)}`;

  const firstVisibleDate = visibleDates[0];
  const lastVisibleDate = visibleDates.at(-1);
  const englishMonthFormatter = new Intl.DateTimeFormat('en', {
    month: 'long',
    year: 'numeric'
  });
  document.getElementById('english-month-year').textContent =
    `${englishMonthFormatter.format(firstVisibleDate)} – `
    + englishMonthFormatter.format(lastVisibleDate);

  historicalEstimateWarning.hidden = !isEstimatedBanglaDate(selected.bstDate);

  previousMonthButton.disabled =
    selected.banglaDate.year === EARLIEST_SUPPORTED_BANGLA_YEAR
    && selected.banglaDate.month === 'Boishakh';
}

const dateDialog = document.getElementById('date-modal');
const dateForm = document.getElementById('date-form');
const datePicker = document.getElementById('date-picker');
const datePickerError = document.getElementById('date-picker-error');
const sidebar = document.getElementById('sidebar');
const menuToggle = document.getElementById('menu-toggle');
const todayButton = document.getElementById('go-to-today');
const monthHeading = document.getElementById('bangla-month-year');
const previousMonthButton = document.getElementById('previous-month-btn');
const historicalEstimateWarning = document.getElementById('historical-estimate-warning');

datePicker.min = EARLIEST_SUPPORTED_GREGORIAN_DATE;

function setSidebar(open) {
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'মেনু বন্ধ করুন' : 'মেনু খুলুন');

  if (!open && sidebar.contains(document.activeElement)) {
    menuToggle.focus();
  }

  sidebar.classList.toggle('open', open);
  sidebar.setAttribute('aria-hidden', String(!open));
  sidebar.inert = !open;

  if (open) {
    todayButton.focus();
  }
}

function clearDatePickerError() {
  datePickerError.textContent = '';
  datePicker.removeAttribute('aria-invalid');
}

function showDatePickerError(message) {
  datePickerError.textContent = message;
  datePicker.setAttribute('aria-invalid', 'true');
  datePicker.focus();
}

menuToggle.addEventListener('click', () => {
  setSidebar(sidebar.inert);
});

document.getElementById('go-to-date').addEventListener('click', () => {
  setSidebar(false);
  clearDatePickerError();
  dateDialog.showModal();
});

function closeDateDialog(focusTarget = menuToggle) {
  dateDialog.close();
  focusTarget.focus();
}

dateDialog.querySelector('.close').addEventListener('click', () => closeDateDialog());

dateDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeDateDialog();
});

function isBackdropClick(event) {
  if (event.target !== dateDialog) {
    return false;
  }

  const { left, top, right, bottom } = dateDialog.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right
    || event.clientY < top || event.clientY >= bottom;
}

let pointerStartedOnBackdrop = false;
dateDialog.addEventListener('pointerdown', (event) => {
  pointerStartedOnBackdrop = isBackdropClick(event);
});

dateDialog.addEventListener('click', (event) => {
  if (pointerStartedOnBackdrop && isBackdropClick(event)) {
    closeDateDialog();
  }
  pointerStartedOnBackdrop = false;
});

window.addEventListener('click', (event) => {
  if (!sidebar.inert && !sidebar.contains(event.target) && event.target !== menuToggle) {
    setSidebar(false);
  }
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !dateDialog.open && !sidebar.inert) {
    setSidebar(false);
  }
});

datePicker.addEventListener('input', clearDatePickerError);

datePicker.addEventListener('invalid', (event) => {
  event.preventDefault();
  const { badInput, valueMissing, rangeUnderflow } = datePicker.validity;

  if (badInput) {
    showDatePickerError('একটি সম্পূর্ণ ও বৈধ তারিখ লিখুন।');
  } else if (valueMissing) {
    showDatePickerError('একটি তারিখ নির্বাচন করুন।');
  } else if (rangeUnderflow) {
    showDatePickerError('১৪ এপ্রিল ১৯৪৭ বা তার পরের তারিখ নির্বাচন করুন।');
  } else {
    showDatePickerError('একটি বৈধ তারিখ নির্বাচন করুন।');
  }
});

dateForm.addEventListener('submit', (event) => {
  event.preventDefault();

  if (!ISO_DATE_PATTERN.test(datePicker.value)) {
    showDatePickerError('চার অঙ্কের বছরসহ একটি বৈধ তারিখ লিখুন।');
    return;
  }

  selectedCalendarDate = normalizeDate(datePicker.value);
  populateCalendarGrid(selectedCalendarDate);
  closeDateDialog(monthHeading);
});

previousMonthButton.addEventListener('click', () => {
  populateCalendarGrid(getPreviousBanglaMonthStart(currentCalendarDate));
});

document.getElementById('next-month-btn').addEventListener('click', () => {
  populateCalendarGrid(getNextBanglaMonthStart(currentCalendarDate));
});

todayButton.addEventListener('click', () => {
  selectedCalendarDate = null;
  populateCalendarGrid();
  setSidebar(false);
});

const themeButton = document.getElementById('invert-colors-btn');
const themeColorMeta = document.querySelector('meta[name="theme-color"]');

function updateThemeState() {
  const isLight = document.documentElement.classList.contains('light-theme');
  themeButton.setAttribute('aria-pressed', String(isLight));
  themeColorMeta.content = isLight ? '#f4f8f5' : '#0b3d2e';
}

themeButton.addEventListener('click', () => {
  const isLight = document.documentElement.classList.toggle('light-theme');

  try {
    sessionStorage.setItem(THEME_STORAGE_KEY, isLight ? 'light' : 'dark');
  } catch {
    // Theme switching still works when browser storage is unavailable.
  }

  updateThemeState();
});

updateThemeState();
renderTodaySummary();
populateCalendarGrid();
