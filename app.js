const STORAGE_KEY = "workout-desk-records-v1";
const WORKOUT_TYPES = [
  "5km",
  "10km",
  "15km",
  "下肢力量",
  "下肢功能",
  "基础素质练习",
  "手臂",
  "打球",
  "抽墙",
  "抽墙40min",
  "核心",
  "游泳",
  "爬楼",
  "练球",
  "羽毛球",
  "羽球专项",
  "肩",
  "背",
  "胸",
  "跑步"
];

const workoutForm = document.getElementById("workoutForm");
const formPanel = document.querySelector(".form-panel");
const resetFormButton = document.getElementById("resetFormButton");
const recordsBody = document.getElementById("recordsBody");
const emptyState = document.getElementById("emptyState");
const recordsTable = document.getElementById("recordsTable");
const rowTemplate = document.getElementById("recordRowTemplate");
const searchInput = document.getElementById("searchInput");
const filterType = document.getElementById("filterType");
const viewMode = document.getElementById("viewMode");
const exportJsonButton = document.getElementById("exportJsonButton");
const exportCsvButton = document.getElementById("exportCsvButton");
const importInput = document.getElementById("importInput");
const prevMonthButton = document.getElementById("prevMonthButton");
const currentMonthButton = document.getElementById("currentMonthButton");
const nextMonthButton = document.getElementById("nextMonthButton");
const prevPageButton = document.getElementById("prevPageButton");
const nextPageButton = document.getElementById("nextPageButton");
const paginationText = document.getElementById("paginationText");
const pagination = document.getElementById("pagination");
const formStatus = document.getElementById("formStatus");

const todayMinutes = document.getElementById("todayMinutes");
const todaySummary = document.getElementById("todaySummary");
const latestWeight = document.getElementById("latestWeight");
const latestBodyFat = document.getElementById("latestBodyFat");
const weekDuration = document.getElementById("weekDuration");
const weekSessions = document.getElementById("weekSessions");
const streakDays = document.getElementById("streakDays");
const topWorkout = document.getElementById("topWorkout");
const weightTrend = document.getElementById("weightTrend");
const bodyFatTrend = document.getElementById("bodyFatTrend");
const weeklyChart = document.getElementById("weeklyChart");
const monthLabel = document.getElementById("monthLabel");
const monthGrid = document.getElementById("monthGrid");

let records = loadRecords();
let currentMonthOffset = 0;
let activeCalendarDate = "";
let currentPage = 1;
const PAGE_SIZE = 10;

bootstrap();

function bootstrap() {
  renderTypeOptions();
  document.getElementById("date").value = getTodayString();
  workoutForm.addEventListener("submit", handleSubmit);
  resetFormButton.addEventListener("click", resetForm);
  searchInput.addEventListener("input", handleFilterChange);
  filterType.addEventListener("change", handleFilterChange);
  viewMode.addEventListener("change", handleFilterChange);
  exportJsonButton.addEventListener("click", exportJson);
  exportCsvButton.addEventListener("click", exportCsv);
  importInput.addEventListener("change", importData);
  recordsBody.addEventListener("click", handleTableClick);
  monthGrid.addEventListener("click", handleMonthGridClick);
  monthGrid.addEventListener("change", handleMonthGridChange);
  prevMonthButton.addEventListener("click", () => shiftMonth(-1));
  currentMonthButton.addEventListener("click", () => setCurrentMonth());
  nextMonthButton.addEventListener("click", () => shiftMonth(1));
  prevPageButton.addEventListener("click", () => changePage(-1));
  nextPageButton.addEventListener("click", () => changePage(1));
  render();
}

function handleSubmit(event) {
  event.preventDefault();

  const formData = new FormData(workoutForm);
  const record = {
    id: crypto.randomUUID(),
    date: formData.get("date"),
    type: formData.get("type"),
    duration: Number(formData.get("duration")),
    distance: safeNumber(formData.get("distance")),
    calories: safeNumber(formData.get("calories")),
    weight: safeNumber(formData.get("weight")),
    bodyFat: safeNumber(formData.get("bodyFat")),
    intensity: formData.get("intensity"),
    diet: String(formData.get("diet")).trim(),
    recovery: String(formData.get("recovery")).trim(),
    notes: String(formData.get("notes")).trim()
  };

  applyWorkoutDefaults(record);
  records = [record, ...records].sort(sortByDateDesc);
  persistRecords();
  resetForm();
  document.getElementById("date").value = getTodayString();
  setFormStatus("记录已保存");
  render();
}

function resetForm() {
  workoutForm.reset();
  document.getElementById("date").value = getTodayString();
  document.getElementById("intensity").value = "适中";
  setFormStatus("表单已清空");
}

function handleTableClick(event) {
  const button = event.target.closest("button[data-action='delete']");
  if (!button) {
    return;
  }

  const row = button.closest("tr");
  const { id } = row.dataset;

  records = records.filter((record) => record.id !== id);
  persistRecords();
  setFormStatus("记录已删除");
  render();
}

function render() {
  renderFilterOptions();
  renderMonthCalendar();
  renderTable();
  renderStats();
  renderChart();
}

function renderTypeOptions() {
  const typeSelect = document.getElementById("type");
  const currentValue = typeSelect.value;
  typeSelect.innerHTML = "";

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "请选择";
  typeSelect.append(placeholder);

  for (const type of WORKOUT_TYPES) {
    const option = document.createElement("option");
    option.value = type;
    option.textContent = type;
    typeSelect.append(option);
  }

  typeSelect.value = WORKOUT_TYPES.includes(currentValue) ? currentValue : "";
}

function renderFilterOptions() {
  const types = ["全部", ...WORKOUT_TYPES];
  const currentValue = filterType.value || "全部";

  filterType.innerHTML = "";
  for (const type of types) {
    const option = document.createElement("option");
    option.value = type;
    option.textContent = type === "全部" ? "全部类型" : type;
    filterType.append(option);
  }

  filterType.value = types.includes(currentValue) ? currentValue : "全部";
}

function renderTable() {
  const visibleRecords = getVisibleRecords();
  const totalPages = Math.max(1, Math.ceil(visibleRecords.length / PAGE_SIZE));
  currentPage = Math.min(currentPage, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const pagedRecords = visibleRecords.slice(startIndex, startIndex + PAGE_SIZE);
  recordsBody.innerHTML = "";

  if (visibleRecords.length === 0) {
    emptyState.hidden = false;
    recordsTable.hidden = true;
    pagination.hidden = true;
    return;
  }

  emptyState.hidden = true;
  recordsTable.hidden = false;
  pagination.hidden = false;
  paginationText.textContent = `第 ${currentPage} / ${totalPages} 页`;
  prevPageButton.disabled = currentPage === 1;
  nextPageButton.disabled = currentPage === totalPages;

  for (const record of pagedRecords) {
    const fragment = rowTemplate.content.cloneNode(true);
    const row = fragment.querySelector("tr");
    row.dataset.id = record.id;
    row.querySelector("[data-field='date']").textContent = formatDate(record.date);
    row.querySelector("[data-field='type']").textContent = record.type;
    row.querySelector("[data-field='duration']").textContent = `${record.duration} 分钟`;
    row.querySelector("[data-field='distance']").textContent = record.distance ? `${record.distance} km` : "-";
    row.querySelector("[data-field='intensity']").textContent = record.intensity;
    row.querySelector("[data-field='calories']").textContent = record.calories ? `${record.calories} kcal` : "-";
    row.querySelector("[data-field='weight']").textContent = record.weight ? `${record.weight} kg` : "-";
    row.querySelector("[data-field='bodyFat']").textContent = record.bodyFat ? `${record.bodyFat}%` : "-";
    row.querySelector("[data-field='diet']").textContent = record.diet || "-";
    row.querySelector("[data-field='recovery']").textContent = record.recovery || "-";
    row.querySelector("[data-field='notes']").textContent = record.notes || "-";
    recordsBody.append(fragment);
  }
}

function handleFilterChange() {
  currentPage = 1;
  render();
}

function renderStats() {
  const today = getTodayString();
  const todayRecords = records.filter((record) => record.date === today);
  const todayDurationValue = todayRecords.reduce((sum, record) => sum + record.duration, 0);
  const typeSummary = todayRecords.map((record) => record.type).join("、");

  todayMinutes.textContent = `${todayDurationValue} 分钟`;
  todaySummary.textContent = todayRecords.length
    ? `${todayRecords.length} 次训练，包含 ${typeSummary}`
    : "今天还没有训练记录";

  const thisWeekRecords = records.filter((record) => isInLastSevenDays(record.date));
  const totalDuration = thisWeekRecords.reduce((sum, record) => sum + record.duration, 0);
  weekDuration.textContent = `${totalDuration} 分钟`;
  weekSessions.textContent = `${thisWeekRecords.length} 次`;
  streakDays.textContent = `${calculateStreak(records)} 天`;
  topWorkout.textContent = calculateTopWorkout(thisWeekRecords);
  updateBodyMetrics();
}

function renderChart() {
  const series = buildWeeklySeries(records);
  const maxDuration = Math.max(...series.map((item) => item.total), 1);

  weeklyChart.innerHTML = "";
  for (const item of series) {
    const bar = document.createElement("div");
    bar.className = "chart-bar";

    const value = document.createElement("div");
    value.className = "chart-value";
    value.textContent = `${item.total}m`;

    const column = document.createElement("div");
    column.className = "chart-column";
    column.style.height = `${Math.max((item.total / maxDuration) * 150, item.total === 0 ? 6 : 24)}px`;

    const label = document.createElement("div");
    label.className = "chart-label";
    label.textContent = item.label;

    bar.append(value, column, label);
    weeklyChart.append(bar);
  }
}

function renderMonthCalendar() {
  const baseDate = getMonthBaseDate(currentMonthOffset);
  const monthDates = buildMonthCalendarDates(baseDate);
  monthLabel.textContent = formatMonthTitle(baseDate);

  monthGrid.innerHTML = "";
  for (const date of monthDates) {
    const dateString = toDateString(date);
    const items = records
      .filter((record) => record.date === dateString)
      .sort((a, b) => b.duration - a.duration);

    const cell = document.createElement("article");
    cell.className = "calendar-day";
    cell.dataset.date = dateString;
    if (date.getMonth() !== baseDate.getMonth()) {
      cell.classList.add("is-outside");
    }
    if (dateString === getTodayString()) {
      cell.classList.add("is-today");
    }
    if (activeCalendarDate === dateString) {
      cell.classList.add("is-editing");
    }

    const head = document.createElement("div");
    head.className = "calendar-day-head";

    const dayNumber = document.createElement("strong");
    dayNumber.textContent = `${date.getDate()}`;

    const meta = document.createElement("span");
    meta.textContent = items.length ? `${items.length} 项` : "";

    head.append(dayNumber, meta);

    const list = document.createElement("div");
    list.className = "calendar-list";

    const isEditing = activeCalendarDate === dateString;

    if (!items.length) {
      const empty = document.createElement("div");
      empty.className = "calendar-empty";
      empty.textContent = isPastDate(dateString) ? "休息" : "无记录";
      list.append(empty);
    } else {
      for (const item of items.slice(0, 3)) {
        const entry = document.createElement("div");
        entry.className = "calendar-item";
        entry.dataset.id = item.id;

        if (isEditing) {
          const form = document.createElement("div");
          form.className = "calendar-item-form";

          const typeSelect = document.createElement("select");
          typeSelect.className = "calendar-select";
          typeSelect.dataset.id = item.id;
          typeSelect.dataset.field = "type";
          for (const type of WORKOUT_TYPES) {
            const option = document.createElement("option");
            option.value = type;
            option.textContent = type;
            option.selected = type === item.type;
            typeSelect.append(option);
          }

          const valueInput = document.createElement("input");
          valueInput.className = "calendar-input";
          valueInput.type = "number";
          valueInput.step = "0.1";
          valueInput.dataset.id = item.id;
          valueInput.dataset.field = getCalendarValueField(item.type);
          valueInput.placeholder = getCalendarValuePlaceholder(item.type);
          valueInput.value = String(getCalendarEditableValue(item));

          const note = document.createElement("div");
          note.className = "calendar-item-note";
          note.textContent = getCalendarDisplayText(item);

          form.append(typeSelect, valueInput);
          entry.append(form, note);
        } else {
          const name = document.createElement("strong");
          name.textContent = item.type || "记录";

          const detail = document.createElement("span");
          detail.textContent = getCalendarDisplayText(item);

          entry.append(name, detail);
        }
        list.append(entry);
      }

      if (items.length > 3) {
        const more = document.createElement("div");
        more.className = "calendar-more";
        more.textContent = `+${items.length - 3} 条`;
        list.append(more);
      }
    }

    cell.append(head, list);
    monthGrid.append(cell);
  }
}

function handleMonthGridClick(event) {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) {
    return;
  }

  const cell = event.target.closest(".calendar-day");
  if (!cell) {
    return;
  }

  const { date } = cell.dataset;
  activeCalendarDate = activeCalendarDate === date ? "" : date;
  renderMonthCalendar();
}

function getMonthBaseDate(monthOffset) {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
}

function buildMonthCalendarDates(baseDate) {
  const firstDay = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
  const firstWeekday = firstDay.getDay() === 0 ? 7 : firstDay.getDay();
  const startDate = new Date(firstDay);
  startDate.setDate(firstDay.getDate() - (firstWeekday - 1));

  return Array.from({ length: 35 }, (_, index) => {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + index);
    return date;
  });
}

function formatMonthTitle(date) {
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月`;
}

function getVisibleRecords() {
  const query = searchInput.value.trim().toLowerCase();
  const typeValue = filterType.value;
  const modeValue = viewMode.value;

  return records.filter((record) => {
    const matchesType = typeValue === "全部" || typeValue === record.type;
    const matchesQuery =
      !query ||
      record.type.toLowerCase().includes(query) ||
      record.notes.toLowerCase().includes(query) ||
      (record.diet || "").toLowerCase().includes(query) ||
      (record.recovery || "").toLowerCase().includes(query);
    const matchesMode =
      modeValue === "all" ||
      (modeValue === "training" && (record.type || record.duration > 0 || record.distance > 0 || record.calories > 0)) ||
      (modeValue === "body" && (record.weight > 0 || record.bodyFat > 0));
    return matchesType && matchesQuery && matchesMode;
  });
}

function buildWeeklySeries(sourceRecords) {
  const dates = [];
  const baseDate = new Date();
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(baseDate);
    date.setDate(baseDate.getDate() - offset);
    dates.push(toDateString(date));
  }

  return dates.map((dateString) => {
    const total = sourceRecords
      .filter((record) => record.date === dateString)
      .reduce((sum, record) => sum + record.duration, 0);

    return {
      label: formatShortDate(dateString),
      total
    };
  });
}

function calculateTopWorkout(sourceRecords) {
  if (!sourceRecords.length) {
    return "暂无";
  }

  const counts = new Map();
  for (const record of sourceRecords) {
    counts.set(record.type, (counts.get(record.type) || 0) + 1);
  }

  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

function calculateStreak(sourceRecords) {
  if (!sourceRecords.length) {
    return 0;
  }

  const dateSet = new Set(sourceRecords.map((record) => record.date));
  let streak = 0;
  let current = new Date();

  while (dateSet.has(toDateString(current))) {
    streak += 1;
    current.setDate(current.getDate() - 1);
  }

  return streak;
}

function exportJson() {
  const blob = new Blob([JSON.stringify(records, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `workout-records-${getTodayString()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function exportCsv() {
  const header = [
    "日期",
    "运动类型",
    "时长（分钟）",
    "距离（公里）",
    "消耗（千卡）",
    "体重（kg）",
    "体脂率（%）",
    "体感强度",
    "饮食记录",
    "放松安排",
    "备注"
  ];
  const rows = records.map((record) => [
    record.date,
    record.type,
    record.duration,
    record.distance || "",
    record.calories || "",
    record.weight || "",
    record.bodyFat || "",
    record.intensity,
    record.diet || "",
    record.recovery || "",
    record.notes || ""
  ]);
  const content = [header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\n");
  const blob = new Blob(["\uFEFF", content], {
    type: "text/csv;charset=utf-8"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `workout-records-${getTodayString()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function importData(event) {
  const [file] = event.target.files || [];
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const importedRecords = parseImportedRecords(file.name, String(reader.result));
      records = importedRecords
        .filter(isValidRecord)
        .sort(sortByDateDesc);
      persistRecords();
      render();
      resetForm();
      setFormStatus(`已导入 ${records.length} 条记录`);
    } catch (error) {
      setFormStatus("导入失败，请检查文件格式");
      alert("导入失败，请确认文件是本应用导出的 JSON / CSV，或列名包含日期、运动类型、时长等字段。");
    } finally {
      importInput.value = "";
    }
  };

  reader.readAsText(file);
}

function isValidRecord(item) {
  return (
    item &&
    typeof item.id === "string" &&
    typeof item.date === "string" &&
    typeof item.type === "string" &&
    (item.type === "" || WORKOUT_TYPES.includes(item.type))
  );
}

function persistRecords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function loadRecords() {
  try {
    const defaultRecords = Array.isArray(window.DEFAULT_WORKOUT_RECORDS)
      ? window.DEFAULT_WORKOUT_RECORDS.map(normalizeImportedRecord).filter(isValidRecord)
      : [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initialRecords = (defaultRecords.length ? defaultRecords : getSeedRecords()).sort(sortByDateDesc);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initialRecords));
      return initialRecords;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      const fallbackRecords = (defaultRecords.length ? defaultRecords : getSeedRecords()).sort(sortByDateDesc);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fallbackRecords));
      return fallbackRecords;
    }

    const localRecords = parsed.map(normalizeImportedRecord).filter(isValidRecord);
    const mergedRecords = mergeRecords(defaultRecords, localRecords).sort(sortByDateDesc);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mergedRecords));
    return mergedRecords;
  } catch (error) {
    const defaultRecords = Array.isArray(window.DEFAULT_WORKOUT_RECORDS)
      ? window.DEFAULT_WORKOUT_RECORDS.map(normalizeImportedRecord).filter(isValidRecord)
      : [];
    const fallbackRecords = (defaultRecords.length ? defaultRecords : getSeedRecords()).sort(sortByDateDesc);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fallbackRecords));
    return fallbackRecords;
  }
}

function getSeedRecords() {
  return [
    {
      id: crypto.randomUUID(),
      date: shiftToday(-2),
      type: "跑步",
      duration: 35,
      distance: 5.2,
      calories: 318,
      weight: 82.8,
      bodyFat: 16.4,
      intensity: "适中",
      diet: "早餐食堂，午餐健康餐，晚餐米饭加鸡胸",
      recovery: "拉伸 10 分钟",
      notes: "配速稳定，结束后拉伸 10 分钟"
    },
    {
      id: crypto.randomUUID(),
      date: shiftToday(-1),
      type: "胸",
      duration: 50,
      distance: 0,
      calories: 260,
      weight: 82.5,
      bodyFat: 16.2,
      intensity: "较高",
      diet: "早餐面包鸡蛋，晚餐食堂",
      recovery: "泡沫轴 15 分钟",
      notes: "深蹲、卧推、划船各 4 组"
    }
  ].sort(sortByDateDesc);
}

function sortByDateDesc(a, b) {
  return new Date(b.date) - new Date(a.date);
}

function formatDate(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  return new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    weekday: "short"
  }).format(date);
}

function formatShortDate(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function formatMonthDay(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  return `${date.getMonth() + 1}.${date.getDate()}`;
}

function safeNumber(value) {
  if (value === null || value === undefined || value === "") {
    return 0;
  }

  const normalized = String(value).replace(/[^\d.-]/g, "");
  const result = Number(normalized);
  return Number.isFinite(result) ? result : 0;
}

function parseImportedRecords(fileName, rawText) {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("空文件");
  }

  if (fileName.toLowerCase().endsWith(".json")) {
    const parsed = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) {
      throw new Error("JSON 格式错误");
    }
    return parsed.map(normalizeImportedRecord);
  }

  return parseCsvRecords(trimmed);
}

function normalizeImportedRecord(item) {
  return {
    id: typeof item.id === "string" ? item.id : crypto.randomUUID(),
    date: normalizeDateValue(item.date),
    type: normalizeWorkoutType(item.type),
    duration: safeNumber(item.duration),
    distance: safeNumber(item.distance),
    calories: safeNumber(item.calories),
    weight: safeNumber(item.weight),
    bodyFat: safeNumber(item.bodyFat),
    intensity: String(item.intensity || "适中").trim() || "适中",
    diet: String(item.diet || "").trim(),
    recovery: String(item.recovery || "").trim(),
    notes: String(item.notes || "").trim()
  };
}

function parseCsvRecords(text) {
  const lines = splitCsvLines(text.replace(/^\uFEFF/, ""));
  if (lines.length < 2) {
    throw new Error("CSV 数据不足");
  }

  const headers = parseCsvLine(lines[0]).map((item) => item.trim());
  return lines.slice(1).filter(Boolean).map((line) => {
    const values = parseCsvLine(line);
    const row = Object.fromEntries(headers.map((header, index) => [header, values[index] || ""]));

    return {
      id: crypto.randomUUID(),
      date: normalizeDateValue(
        row["日期"] || row["date"] || row["训练日期"] || row["时间"] || row["日期 date"]
      ),
      type: normalizeWorkoutType(String(row["运动类型"] || row["项目"] || row["type"] || row["训练项目"] || "").trim()),
      duration: Number(
        row["时长（分钟）"] || row["时长"] || row["duration"] || row["训练时长"] || row["分钟"] || 0
      ),
      distance: safeNumber(row["距离（公里）"] || row["距离"] || row["distance"]),
      calories: safeNumber(row["消耗（千卡）"] || row["热量"] || row["calories"]),
      weight: safeNumber(row["体重（kg）"] || row["体重/KG"] || row["体重"] || row["weight"]),
      bodyFat: safeNumber(row["体脂率（%）"] || row["体脂率%"] || row["体脂率"] || row["bodyFat"]),
      intensity: String(row["体感强度"] || row["强度"] || row["intensity"] || "适中").trim() || "适中",
      diet: String(row["饮食记录"] || row["饮食安排"] || row["饮食"] || row["diet"] || "").trim(),
      recovery: String(row["放松安排"] || row["恢复"] || row["功能性"] || row["recovery"] || "").trim(),
      notes: String(row["备注"] || row["问题总结"] || row["说明"] || row["notes"] || "").trim()
    };
  });
}

function splitCsvLines(text) {
  return text.split(/\r?\n/).filter((line) => line.trim());
}

function parseCsvLine(line) {
  const cells = [];
  let current = "";
  let insideQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"') {
      if (insideQuotes && next === '"') {
        current += '"';
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === "," && !insideQuotes) {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }

  cells.push(current);
  return cells;
}

function escapeCsvCell(value) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function normalizeDateValue(value) {
  const text = String(value || "").trim();
  if (!text) {
    return "";
  }

  const normalized = text.replace(/\//g, "-").replace(/\./g, "-");
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    return text;
  }
  return toDateString(date);
}

function normalizeWorkoutType(value) {
  const text = String(value || "").trim();
  return WORKOUT_TYPES.includes(text) ? text : "";
}

function isInLastSevenDays(dateString) {
  const target = new Date(`${dateString}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const sixDaysAgo = new Date(today);
  sixDaysAgo.setDate(today.getDate() - 6);
  return target >= sixDaysAgo && target <= today;
}

function getTodayString() {
  return toDateString(new Date());
}

function shiftToday(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return toDateString(date);
}

function toDateString(date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function setFormStatus(message) {
  formStatus.textContent = message;
}

function handleMonthGridChange(event) {
  const target = event.target;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) {
    return;
  }

  const { id, field } = target.dataset;
  if (!id || !field) {
    return;
  }

  const record = records.find((item) => item.id === id);
  if (!record) {
    return;
  }

  if (field === "type") {
    record.type = normalizeWorkoutType(target.value);
    if (isGymType(record.type)) {
      record.duration = 120;
    }
    if (isPresetRunningType(record.type)) {
      record.distance = Number(record.type.replace("km", ""));
    }
  }

  if (field === "distance") {
    record.distance = safeNumber(target.value);
  }

  if (field === "duration") {
    record.duration = safeNumber(target.value);
  }

  applyWorkoutDefaults(record);
  persistRecords();
  setFormStatus("月历内容已更新");
  render();
}

function getCalendarDisplayText(record) {
  if (isRunningType(record.type)) {
    return `${record.distance || 0} km`;
  }
  if (isGymType(record.type)) {
    return "120 min";
  }
  if (record.type === "打球") {
    return record.duration > 0 ? `${record.duration} min` : "未填写时长";
  }
  return record.duration > 0 ? `${record.duration} min` : "未填写时长";
}

function getCalendarEditableValue(record) {
  if (isRunningType(record.type)) {
    return record.distance || 0;
  }
  if (isGymType(record.type)) {
    return 120;
  }
  return record.duration || 0;
}

function getCalendarValueField(type) {
  return isRunningType(type) ? "distance" : "duration";
}

function getCalendarValuePlaceholder(type) {
  return isRunningType(type) ? "公里" : "分钟";
}

function isRunningType(type) {
  return type === "跑步" || type === "5km" || type === "10km" || type === "15km";
}

function isPresetRunningType(type) {
  return type === "5km" || type === "10km" || type === "15km";
}

function isGymType(type) {
  return ["下肢力量", "下肢功能", "基础素质练习", "手臂", "核心", "肩", "背", "胸"].includes(type);
}

function isPastDate(dateString) {
  return dateString < getTodayString();
}

function mergeRecords(defaultRecords, localRecords) {
  const merged = [...localRecords];
  const seen = new Set(localRecords.map((record) => buildRecordKey(record)));

  for (const record of defaultRecords) {
    const key = buildRecordKey(record);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    merged.push(record);
  }

  return merged;
}

function buildRecordKey(record) {
  return [record.date, record.type, record.duration, record.distance, record.notes].join("|");
}

function applyWorkoutDefaults(record) {
  if (isGymType(record.type)) {
    record.duration = 120;
  }
  if (isPresetRunningType(record.type)) {
    record.distance = Number(record.type.replace("km", ""));
    record.duration = 0;
  }
  if (record.type === "跑步") {
    record.duration = 0;
  }
}

function shiftMonth(delta) {
  currentMonthOffset += delta;
  activeCalendarDate = "";
  renderMonthCalendar();
}

function setCurrentMonth() {
  currentMonthOffset = 0;
  activeCalendarDate = "";
  renderMonthCalendar();
}

function changePage(delta) {
  currentPage = Math.max(1, currentPage + delta);
  renderTable();
}

function updateBodyMetrics() {
  const latestWeightRecord = findLatestMetricRecord("weight");
  const latestBodyFatRecord = findLatestMetricRecord("bodyFat");
  latestWeight.textContent = latestWeightRecord ? `最新体重: ${latestWeightRecord.weight} kg` : "最新体重: 暂无";
  latestBodyFat.textContent = latestBodyFatRecord ? `最新体脂: ${latestBodyFatRecord.bodyFat}%` : "最新体脂: 暂无";
  weightTrend.textContent = latestWeightRecord ? `${latestWeightRecord.weight} kg` : "暂无";
  bodyFatTrend.textContent = latestBodyFatRecord ? `${latestBodyFatRecord.bodyFat}%` : "暂无";
}

function findLatestMetricRecord(field) {
  return records.find((record) => Number(record[field]) > 0) || null;
}
