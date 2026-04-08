from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

import openpyxl


def normalize_date(value) -> str:
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d")
    text = str(value or "").strip()
    if not text:
        return ""
    text = text.replace("/", "-").replace(".", "-")
    for fmt in ("%Y-%m-%d", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(text, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return text


def parse_duration(text: str) -> int:
    text = str(text or "")
    hour_matches = re.findall(r"(\d+(?:\.\d+)?)\s*h", text, flags=re.IGNORECASE)
    if hour_matches:
        return int(sum(float(item) for item in hour_matches) * 60)
    minute_matches = re.findall(r"(\d+)\s*min", text, flags=re.IGNORECASE)
    if minute_matches:
        return sum(int(item) for item in minute_matches)
    return 0


def parse_distance(text: str) -> float:
    text = str(text or "")
    km_matches = re.findall(r"(\d+(?:\.\d+)?)\s*km", text, flags=re.IGNORECASE)
    if km_matches:
        return sum(float(item) for item in km_matches)
    return 0


def detect_type(text: str) -> str:
    text = str(text or "").strip()
    if not text or text in {"/", "休息"}:
        return ""
    for keyword in ["跑步", "打球", "练球", "羽毛球", "游泳", "胸", "背", "肩", "腿", "核心", "手臂", "下肢力量", "爬楼"]:
        if keyword in text:
            return keyword
    return text.split("：")[0].split(",")[0]


def parse_challenge_sheet(ws):
    records = []
    headers = []
    for row_idx, row in enumerate(ws.iter_rows(values_only=True), start=1):
        values = list(row)
        if "日期" in values:
            headers = values
            continue
        if not headers:
            continue

        row_map = {str(headers[i]).strip(): values[i] for i in range(min(len(headers), len(values))) if headers[i]}
        date_value = row_map.get("日期")
        if not date_value:
            continue

        record = {
            "id": f"{ws.title}-{row_idx}",
            "date": normalize_date(date_value),
            "type": detect_type(row_map.get("运动") or row_map.get("功能性") or row_map.get("力量")),
            "duration": parse_duration(str(row_map.get("运动") or row_map.get("功能性") or "")),
            "distance": parse_distance(str(row_map.get("运动") or row_map.get("功能性") or "")),
            "calories": 0,
            "weight": float(row_map["体重/KG"]) if isinstance(row_map.get("体重/KG"), (int, float)) else 0,
            "bodyFat": float(row_map["体脂率%"]) if isinstance(row_map.get("体脂率%"), (int, float)) else 0,
            "intensity": "适中",
            "diet": str(row_map.get("饮食安排") or row_map.get("饮食") or "").strip(),
            "recovery": str(row_map.get("放松安排") or row_map.get("功能性") or "").strip(),
            "notes": str(row_map.get("问题总结") or row_map.get("周统计") or row_map.get("力量") or row_map.get("运动") or "").strip(),
        }
        records.append(record)
    return records


def parse_weekly_sheet(ws, year: int):
    records = []
    for row_idx, row in enumerate(ws.iter_rows(values_only=True), start=1):
        values = list(row)
        week_label = str(values[0] or "").strip()
        match = re.search(r"(\d{1,2})[.\-/](\d{1,2})\s*[-~]\s*(\d{1,2})[.\-/](\d{1,2})", week_label)
        if not match:
            continue

        start_month, start_day = int(match.group(1)), int(match.group(2))
        end_month = int(match.group(3))
        start_year = year - 1 if start_month == 12 and end_month == 1 else year
        start_date = datetime(start_year, start_month, start_day)
        weight_value = values[1] if len(values) > 1 else 0
        bodyfat_value = values[2] if len(values) > 2 else 0

        for offset, cell_index in enumerate(range(4, 11)):
            cell = str(values[cell_index] or "").strip() if cell_index < len(values) else ""
            if not cell or cell in {"/", "休息"}:
                continue
            record_date = (start_date + timedelta(days=offset)).strftime("%Y-%m-%d")
            records.append(
                {
                    "id": f"{ws.title}-{row_idx}-{cell_index}",
                    "date": record_date,
                    "type": detect_type(cell),
                    "duration": parse_duration(cell),
                    "distance": parse_distance(cell),
                    "calories": 0,
                    "weight": float(weight_value) if isinstance(weight_value, (int, float)) else 0,
                    "bodyFat": float(bodyfat_value) if isinstance(bodyfat_value, (int, float)) else 0,
                    "intensity": "适中",
                    "diet": "",
                    "recovery": "",
                    "notes": cell,
                }
            )
    return records


def main():
    if len(sys.argv) < 2:
        print("Usage: python3 import_excel.py <xlsx-path> [output-json]")
        raise SystemExit(1)

    source = Path(sys.argv[1]).expanduser()
    output = Path(sys.argv[2]).expanduser() if len(sys.argv) > 2 else Path("imported-workouts.json")

    workbook = openpyxl.load_workbook(source, data_only=True)
    records = []

    for sheet in workbook.worksheets:
        if sheet.title in {"75KG减重挑战（已结束）", "13%降脂挑战（暂停）"}:
            records.extend(parse_challenge_sheet(sheet))
        elif sheet.title.isdigit():
            records.extend(parse_weekly_sheet(sheet, int(sheet.title)))

    deduped = []
    seen = set()
    for record in sorted(records, key=lambda item: item["date"], reverse=True):
        key = (record["date"], record["type"], record["notes"])
        if key in seen:
            continue
        seen.add(key)
        deduped.append(record)

    output.write_text(json.dumps(deduped, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Exported {len(deduped)} records to {output}")


if __name__ == "__main__":
    main()
