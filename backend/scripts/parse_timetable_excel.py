# -*- coding: utf-8 -*-
"""Parse the school timetable Excel into a JSON payload for DB import."""
from __future__ import annotations

import json
import re
import sys
from collections import defaultdict
from openpyxl import load_workbook

EXCEL_PATH = r"C:\Users\Apro\Downloads\時間割_ Dars jadvali（2026_09～）.xlsx"
OUT_PATH = r"d:\Web\UniFlow\timetable\backend\scripts\timetable_excel_payload.json"

ROOM_CAPACITY = {
    "208": 25,
    "303": 25,
    "305": 25,
    "306": 25,
    "307": 25,
    "308": 25,
    "403": 25,
    "404": 25,
    "406": 25,
    "207": 30,
    "302": 30,
    "304": 30,
    "402": 30,
    "204": 50,
}

WEEKDAY_FROM_DATE = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]

GROUP_FINDER = re.compile(
    r"("
    r"O['’]zbekistonning eng yangi tarixi\s*[A-E]|"
    r"O['’]zbek tilini sohada qo['’]llash\s*2[0-9][A-E]|"
    r"Norasmiy kurs\s*24-?[A-D]|"
    r"Kompyuter lingvistikasi|"
    r"Norasmiy kurs\s*24-?A|"
    r"Yapon tili\s*2[0-9][A-E]|"
    r"Dinshinoslik\s*2[0-9][A-E]|"
    r"Dinshunoslik\s*2[0-9][A-E]|"
    r"Falsafa\s*2[0-9][A-E]|"
    r"Employability\s*-?\s*2[0-9]|"
    r"Co-?work\s*-?\s*2[0-9](?:\s*/\s*2[0-9])?|"
    r"IT\s*Dasturlashga kirish\s*2[0-9][A-E]|"
    r"IT\s*2[0-9](?:\s*[A-E])?(?:\s*/\s*2[0-9](?:\s*[A-E])?)?(?:\s*[A-Z]{2,})?|"
    r"N[2-5]\s*\(\s*2[0-9][A-E]\s*\)|"
    r"N[2-5][A-G]?|"
    r"Okayama(?:\s*[A-Z])?|"
    r"Asosiy kurs|"
    r"標準コース|"
    r"26[A-EⅮ]|"
    r"2[0-9][A-E]"
    r")",
    re.IGNORECASE,
)

ROOM_FINDER = re.compile(r"(Faollar zali|\b\d{3}\b)", re.IGNORECASE)
TEACHER_SPLIT = re.compile(r"\s*/\s*|\s*,\s*")
SKIP_CELL = re.compile(
    r"(independence day|teacher'?s day|冬休み|入学式|オリエンテーション|"
    r"面接|説明会|撮影|会話クラス|セミナー|漢字塾|中間試験|卒業試験|申込|"
    r"exam|cancelled|^\d{1,2}:\d{2}|～)",
    re.IGNORECASE,
)

VALID_GROUP = re.compile(
    r"^(IT |Japanese |N[2-5][A-G]?$|Okayama|Asosiy Kurs|Employability|Co-work|"
    r"Dinshunoslik |Falsafa |O'zbek tilini|O'zbekistonning eng yangi tarixi |"
    r"IT 24A Norasmiy|Norasmiy kurs|Kompyuter lingvistikasi)"
)


def norm(v) -> str:
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    s = str(v).replace("\u3000", " ").replace("\n", " ").replace("Ⅾ", "D").replace("Ｃ", "C")
    s = s.replace("'", "'").replace("'", "'").replace("`", "'")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def student_number(v) -> str:
    s = norm(v)
    if not s:
        return ""
    if re.fullmatch(r"\d+(\.0)?", s):
        return str(int(float(s)))
    digits = re.sub(r"\D", "", s)
    return digits


def canon_group(dept: str, raw: str) -> str:
    name = norm(raw)
    name = name.replace("Dinshinoslik", "Dinshunoslik")
    if dept == "IT":
        if re.fullmatch(r"26[A-E]", name):
            return f"IT {name}"
        m = re.fullmatch(r"IT\s*23([A-E])", name, re.I)
        if m:
            return f"IT 23{m.group(1).upper()}"
        if name.startswith("24-A") or "Axborot Xavfsizligi" in name:
            return "IT 24A"
        if "Norasmiy" in name or "科目履修" in name:
            return "IT 24A Norasmiy"
        if name == "Asosiy Kurs":
            return "Asosiy Kurs"
        m = re.search(r"IT\s*25([A-E])", name, re.I)
        if m:
            return f"IT 25{m.group(1).upper()}"
        return name
    if dept == "Japanese":
        if re.fullmatch(r"26[A-E]", name):
            return f"Japanese {name}"
        return name
    if dept == "Employability/Cowork":
        name = name.replace("Employability 23/ Co-work23", "Employability 23 / Co-work 23")
        name = name.replace("Employability 24 / Co-work24", "Employability 24 / Co-work 24")
        name = name.replace("Co-work20/21", "Co-work 20/21")
        return name
    return name


def parent_for_group(name: str) -> str:
    n = name.lower()
    if n.startswith("it ") or name in {"Asosiy Kurs", "IT 24A Norasmiy"}:
        return "IT"
    if n.startswith("japanese ") or re.fullmatch(r"n[2-5][a-g]?", n) or n.startswith("n5"):
        return "Japanese"
    if "okay macular" in n or n.startswith("okayama") or "asosiy" in n:
        return "Partner University"
    if "employability" in n or "co-work" in n or "cowork" in n:
        return "Employability/Cowork"
    return "Language University"


def cohort_for_group(name: str) -> str | None:
    m = re.search(r"(20|21|22|23|24|25|26)", name)
    if m:
        return m.group(1)
    if re.search(r"N[2-5]", name):
        return None
    if "20/21" in name:
        return "21"
    return None


def subject_for_lesson(group: str, text: str) -> str:
    t = text
    rules = [
        (r"Dasturlashga kirish", "Dasturlashga kirish"),
        (r"Motion graphics", "Motion graphics"),
        (r"UI-UX", "UI-UX"),
        (r"Python", "Python"),
        (r"\bDjango\b", "Django"),
        (r"\bAI\b", "AI"),
        (r"\bCS\b", "CS"),
        (r"\bPM\b", "PM"),
        (r"Kompyuter lingvistikasi", "Kompyuter lingvistikasi"),
        (r"O['’]zbekistonning eng yangi tarixi", "O'zbekistonning eng yangi tarixi"),
        (r"O['’]zbek tilini sohada", "O'zbek tilini sohada qo'llash"),
        (r"Dinshin?oslik|Dinshunoslik", "Dinshunoslik"),
        (r"Falsafa", "Falsafa"),
        (r"Yapon tili|日本語|N[2-5]", "Yapon tili"),
        (r"Employability", "Employability"),
        (r"Co-?work|コワーク", "Co-work"),
        (r"Okayama|標準コース|Asosiy kurs", "Asosiy kurs"),
        (r"Norasmiy", "Norasmiy kurs"),
    ]
    for pat, subj in rules:
        if re.search(pat, t, re.I) or re.search(pat, group, re.I):
            return subj
    if group.startswith("IT "):
        return "IT"
    return "Dars"


def canonical_lesson_group(token: str, context_group: str | None = None) -> str:
    t = norm(token)
    t = t.replace("Dinshinoslik", "Dinshunoslik")
    t = t.replace("26D", "26D")
    m = re.fullmatch(r"N5\s*\(\s*(2[0-9][A-E])\s*\)", t, re.I)
    if m:
        return f"Japanese {m.group(1).upper()}"
    if re.fullmatch(r"N[2-5][A-G]?", t, re.I):
        return t.upper()
    m = re.search(r"Yapon tili\s*(2[0-9][A-E])", t, re.I)
    if m:
        return f"Japanese {m.group(1).upper()}"
    m = re.search(r"O['’]zbek tilini sohada qo['’]llash\s*(2[0-9][A-E])", t, re.I)
    if m:
        return f"O'zbek tilini sohada qo'llash {m.group(1).upper()}"
    m = re.search(r"Dinshunoslik\s*(2[0-9][A-E])", t, re.I)
    if m:
        return f"Dinshunoslik {m.group(1).upper()}"
    m = re.search(r"Falsafa\s*(2[0-9])\s*([A-EＢ])", t, re.I)
    if m:
        letter = m.group(2).upper().replace("Ｂ", "B")
        return f"Falsafa {m.group(1)}{letter}"
    m = re.search(r"IT\s*Dasturlashga kirish\s*(2[0-9][A-E])", t, re.I)
    if m:
        return f"IT {m.group(1).upper()}"
    m = re.search(r"IT\s*(2[0-9])\s*([A-E])?", t, re.I)
    if m:
        return f"IT {m.group(1)}{(m.group(2) or '').upper()}".strip()
    m = re.search(r"Employability\s*-?\s*(2[0-9])", t, re.I)
    if m:
        return f"Employability {m.group(1)}"
    m = re.search(r"Co-?work\s*-?\s*(2[0-9])", t, re.I)
    if m:
        return f"Employability {m.group(1)} / Co-work {m.group(1)}"
    if t.lower().startswith("okay macular") or t.lower().startswith("okay"):
        return "Okayama A"
    m = re.search(r"Norasmiy kurs\s*24-?([A-D])", t, re.I)
    if m:
        return "IT 24A Norasmiy" if m.group(1).upper() == "A" else f"Norasmiy kurs 24-{m.group(1).upper()}"
    m = re.search(r"O['’]zbekistonning eng yangi tarixi\s*([A-E])", t, re.I)
    if m:
        return f"O'zbekistonning eng yangi tarixi {m.group(1).upper()}"
    if "asosiy" in t.lower() or "標準" in t:
        return "Asosiy Kurs"
    if t == "Kompyuter lingvistikasi":
        return context_group or "Kompyuter lingvistikasi"
    if re.fullmatch(r"26[A-E]", t):
        return f"IT {t}"
    if re.fullmatch(r"2[0-9][A-E]", t):
        return f"IT {t}"
    return t


TEACHER_BLOCKLIST = {
    "it", "pm", "ai", "cs", "php", "sql", "ui-ux", "python", "django",
    "motion", "graphics", "dasturlashga", "kirish", "asosiy", "kurs",
    "axborot", "xavfsizligi", "dasturiy", "injiniring", "sun'iy", "intellekt",
    "cg", "and", "design", "falsafa", "exam", "cancelled", "can", "do",
    "yapon", "tili", "norasmiy", "employability", "co-work", "cowork",
    "faollar", "zali", "introduction", "to", "graphic", "上級日本語",
}


def extract_teachers(fragment: str) -> list[str]:
    s = fragment
    s = ROOM_FINDER.sub(" ", s)
    s = GROUP_FINDER.sub(" ", s)
    s = re.sub(
        r"\b(IT|AI|CS|PM|PHP|SQL|UI-UX|Python|Django|Motion graphics|Dasturlashga kirish|CG and design|Axborot Xavfsizligi|Dasturiy Injiniring|Sun'iy Intellekt|Falsafa Exam|Cancelled|Can do)\b",
        " ",
        s,
        flags=re.I,
    )
    s = re.sub(r"[():：]", " ", s)
    chunks = [p.strip() for p in re.split(r"\s*/\s*", s) if p.strip()]
    teachers = []
    for chunk in chunks:
        chunk = re.sub(r"\s+", " ", chunk).strip(" -")
        if not chunk or re.search(r"\d", chunk):
            continue
        words = [w for w in chunk.split(" ") if w]
        # Keep trailing person-like words, drop leftover subject labels.
        names = []
        for w in words:
            key = w.lower().strip(".,")
            if key in TEACHER_BLOCKLIST:
                continue
            if len(w) < 2 or len(w) > 30:
                continue
            if re.fullmatch(r"[A-Z]{1,4}", w):
                continue
            names.append(w)
        if not names:
            continue
        # "M. Payazov" stays together; otherwise each remaining token is a teacher.
        if len(names) >= 2 and names[0].endswith("."):
            teachers.append(" ".join(names[:2]))
            names = names[2:]
        teachers.extend(names)
    # unique preserve order
    out = []
    for t in teachers:
        if t not in out:
            out.append(t)
    return out


def parse_lesson_cell(text: str, context_group: str | None = None) -> list[dict]:
    raw = norm(text)
    if not raw or SKIP_CELL.search(raw):
        return []
    matches = list(GROUP_FINDER.finditer(raw))
    lessons = []
    if not matches:
        # room-only subject cells like "Falsafa 25A"
        return []
    for i, m in enumerate(matches):
        start = m.start()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(raw)
        frag = raw[start:end].strip()
        group = canonical_lesson_group(m.group(1), context_group)
        rooms = ROOM_FINDER.findall(frag)
        room = None
        if rooms:
            room = rooms[0] if isinstance(rooms[0], str) else rooms[0][0]
            if room.isdigit():
                room = str(int(room))
        teachers = extract_teachers(frag)
        # also look a bit after group if room/teacher sit immediately after
        lessons.append(
            {
                "group": group,
                "room": room,
                "teachers": teachers,
                "subject": subject_for_lesson(group, frag),
                "raw": frag,
            }
        )
    return lessons


def parse_rosters(wb):
    students = {}
    groups = {}
    specs = [
        ("IT", "IT", [(3, re.compile(r"^26[A-E]$")), (2, re.compile(r"^(IT|24-|Asosiy|科目)"))]),
        ("PARTNER", "Partner University", [(2, re.compile(r".+"))]),
        ("JAPANESE", "Japanese", [(2, re.compile(r"^(26[A-E]|N[2-5])"))]),
        ("Employability Co-work", "Employability/Cowork", [(2, re.compile(r".+"))]),
        ("WLU", "Language University", [(2, re.compile(r".+"))]),
    ]
    for sheet, dept, header_rules in specs:
        ws = wb[sheet]
        headers = []
        for hr, rx in header_rules:
            for c in range(1, ws.max_column + 1):
                h = norm(ws.cell(hr, c).value)
                if h and rx.search(h):
                    headers.append((c, h, hr))
        for c, h, hr in headers:
            gname = canon_group(dept, h)
            groups[gname] = {
                "name": gname,
                "parentGroup": dept if dept != "Partner University" else "Partner University",
                "cohort": cohort_for_group(gname) or cohort_for_group(h),
            }
            if dept == "IT":
                groups[gname]["parentGroup"] = "IT"
            start = 3 if hr == 2 else 4
            if sheet == "IT" and hr == 3:
                start = 4
            for r in range(start, ws.max_row + 1):
                num = student_number(ws.cell(r, c).value)
                name = norm(ws.cell(r, c + 1).value)
                if not name or not num:
                    continue
                rec = students.setdefault(
                    num,
                    {"studentNumber": num, "fullName": name, "groups": []},
                )
                if gname not in rec["groups"]:
                    rec["groups"].append(gname)
    return students, groups


def parse_rooms(wb, extra_rooms):
    rooms = {}
    ws = wb["使用計画書"]
    for r in range(1, ws.max_row + 1):
        v = norm(ws.cell(r, 1).value)
        if re.fullmatch(r"\d{3}", v):
            rooms[v] = {"name": v, "capacity": ROOM_CAPACITY.get(v)}
    for name in extra_rooms:
        if name and name not in rooms:
            rooms[name] = {"name": name, "capacity": ROOM_CAPACITY.get(name)}
    for name in ["203", "206", "410", "Faollar zali"]:
        rooms.setdefault(name, {"name": name, "capacity": ROOM_CAPACITY.get(name)})
    return list(rooms.values())


def iter_month_cells(ws):
    covered = set()
    cells = []
    for mr in ws.merged_cells.ranges:
        for r in range(mr.min_row, mr.max_row + 1):
            for c in range(mr.min_col, mr.max_col + 1):
                covered.add((r, c))
        cells.append((mr.min_row, mr.min_col, norm(ws.cell(mr.min_row, mr.min_col).value)))
    for r in range(1, ws.max_row + 1):
        for c in range(1, ws.max_column + 1):
            if (r, c) in covered:
                continue
            v = norm(ws.cell(r, c).value)
            if v:
                cells.append((r, c, v))
    cells.sort(key=lambda item: (item[0], item[1]))
    for item in cells:
        yield item


def parse_month(wb, sheet, year, month, room_mode=False):
    ws = wb[sheet]
    room_by_col = {}
    group_by_col = {}
    if room_mode:
        for c in range(5, ws.max_column + 1):
            h = norm(ws.cell(1, c).value)
            if h:
                if h.endswith(".0"):
                    h = h[:-2]
                if "Faollar" in h:
                    h = "Faollar zali"
                room_by_col[c] = h
    else:
        for c in range(5, ws.max_column + 1):
            h = norm(ws.cell(1, c).value)
            if h and h not in {"イベント（任意参加）"}:
                group_by_col[c] = h

    day = None
    slot = None
    lessons = []
    unparsed = []
    for r, c, text in iter_month_cells(ws):
        if c == 1:
            if re.fullmatch(r"\d{1,2}", text):
                day = int(text)
            continue
        if c == 3 and re.fullmatch(r"[1-6]", text):
            slot = int(text)
            continue
        if c < 5 or not text or day is None or slot is None:
            continue
        context = None
        default_room = room_by_col.get(c)
        parsed = parse_lesson_cell(text, context)
        if not parsed and room_mode:
            # September cells are often just group/subject names
            token = text
            group = canonical_lesson_group(token)
            if group and not SKIP_CELL.search(text):
                parsed = [
                    {
                        "group": group,
                        "room": default_room,
                        "teachers": extract_teachers(text),
                        "subject": subject_for_lesson(group, text),
                        "raw": text,
                    }
                ]
        if not parsed:
            if not SKIP_CELL.search(text):
                unparsed.append({"sheet": sheet, "row": r, "col": c, "text": text})
            continue
        date = f"{year:04d}-{month:02d}-{day:02d}"
        for item in parsed:
            room = item["room"] or default_room
            lessons.append(
                {
                    "date": date,
                    "slotNumber": slot,
                    "group": item["group"],
                    "room": room,
                    "teachers": item["teachers"],
                    "subject": item["subject"],
                    "raw": item["raw"],
                    "sheet": sheet,
                }
            )
    return lessons, unparsed


def main():
    wb = load_workbook(EXCEL_PATH, data_only=True)
    students, groups = parse_rosters(wb)

    lessons = []
    unparsed = []
    for sheet, month, room_mode in [
        ("2026年9月", 9, True),
        ("2026年10月", 10, False),
        ("2026年11月", 11, False),
        ("2026年12月December", 12, False),
    ]:
        month_lessons, month_unparsed = parse_month(wb, sheet, 2026, month, room_mode)
        lessons.extend(month_lessons)
        unparsed.extend(month_unparsed)

    extra_rooms = {l["room"] for l in lessons if l.get("room")}
    rooms = parse_rooms(wb, extra_rooms)

    falsafa_alias = {
        g["name"]: g["name"]
        for g in groups.values()
        if g["name"].startswith("Falsafa ")
    }
    for gname in list(groups):
        if gname.startswith("Falsafa "):
            short = re.match(r"(Falsafa 2[0-9][A-E])", gname)
            if short:
                falsafa_alias[short.group(1)] = gname

    cleaned_lessons = []
    for lesson in lessons:
        lesson["group"] = falsafa_alias.get(lesson["group"], lesson["group"])
        if lesson["group"] in {"Employability 22 / Co-work 22"}:
            lesson["group"] = "Employability 22"
        if lesson["group"] in {"Employability 23"}:
            lesson["group"] = "Employability 23 / Co-work 23"
        if lesson["group"] in {"Employability 24"}:
            lesson["group"] = "Employability 24 / Co-work 24"
        if not VALID_GROUP.search(lesson["group"]) and lesson["group"] not in groups:
            continue
        cleaned_lessons.append(lesson)
        groups.setdefault(
            lesson["group"],
            {
                "name": lesson["group"],
                "parentGroup": parent_for_group(lesson["group"]),
                "cohort": cohort_for_group(lesson["group"]),
            },
        )
    lessons = cleaned_lessons

    teachers = {}
    subjects = {}
    for lesson in lessons:
        subjects.setdefault(
            lesson["subject"],
            {"name": lesson["subject"], "parentGroup": parent_for_group(lesson["group"]), "weeklyLessons": 0},
        )
        alias = {
            "Mkarramxon": "Mukarramxon",
            "Xunida": "Xusnida",
            "Javohir.": "Javohir",
            "Shahzodabou": "Shaxzodabonu",
            "Shahzodabonu": "Shaxzodabonu",
            "Shohzodabonu": "Shaxzodabonu",
        }
        names = []
        for raw_name in lesson["teachers"] or ["Belgilanmagan"]:
            name = alias.get(raw_name, raw_name)
            if name in {"オンライン", "科目履修"}:
                continue
            if name not in names:
                names.append(name)
        if not names:
            names = ["Belgilanmagan"]
        lesson["teachers"] = names
        for t in names:
            teachers.setdefault(t, {"fullName": t, "subjects": set(), "departments": set()})
            teachers[t]["subjects"].add(lesson["subject"])
            teachers[t]["departments"].add(parent_for_group(lesson["group"]))

    # weekly lessons from December unique weekday+slot per subject
    dec_keys = defaultdict(set)
    for lesson in lessons:
        if lesson["date"].startswith("2026-12-"):
            dec_keys[lesson["subject"]].add((lesson["date"], lesson["slotNumber"], lesson["group"]))
    for name, subj in subjects.items():
        count = len(dec_keys.get(name, ()))
        subj["weeklyLessons"] = max(1, round(count / 4)) if count else 1
        subj["totalLessons"] = count

    # departments / parent groups / cohorts
    parent_groups = [
        "IT",
        "Japanese",
        "Partner University",
        "Employability/Cowork",
        "Language University",
    ]
    cohorts = sorted({g["cohort"] for g in groups.values() if g.get("cohort")})

    payload = {
        "departments": parent_groups,
        "parentGroups": parent_groups,
        "cohorts": [{"code": c, "year": 2000 + int(c)} for c in cohorts],
        "rooms": rooms,
        "timeSlots": [
            {"slotNumber": 1, "start": "08:00", "end": "09:20"},
            {"slotNumber": 2, "start": "09:30", "end": "10:50"},
            {"slotNumber": 3, "start": "11:00", "end": "12:20"},
            {"slotNumber": 4, "start": "13:00", "end": "14:20"},
            {"slotNumber": 5, "start": "14:30", "end": "15:50"},
            {"slotNumber": 6, "start": "16:00", "end": "17:20"},
        ],
        "groups": list(groups.values()),
        "students": [
            {
                "studentNumber": s["studentNumber"],
                "fullName": s["fullName"],
                "groups": s["groups"],
            }
            for s in students.values()
        ],
        "teachers": [
            {
                "fullName": t["fullName"],
                "subjects": sorted(t["subjects"]),
                "departments": sorted(t["departments"]),
            }
            for t in teachers.values()
        ],
        "subjects": list(subjects.values()),
        "lessons": lessons,
        "unparsed": unparsed[:200],
        "stats": {
            "students": len(students),
            "groups": len(groups),
            "teachers": len(teachers),
            "subjects": len(subjects),
            "rooms": len(rooms),
            "lessons": len(lessons),
            "unparsed": len(unparsed),
        },
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print(json.dumps(payload["stats"], ensure_ascii=False))
    print("teachers:", ", ".join(sorted(teachers)))
    print("subjects:", ", ".join(sorted(subjects)))
    print("groups:", ", ".join(sorted(groups)))
    print("unparsed_sample:")
    for item in unparsed[:25]:
        print(" -", item["sheet"], item["text"])
    wb.close()


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
