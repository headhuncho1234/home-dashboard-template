#!/usr/bin/env python3
"""Turn an Apple Health export (export.zip or export.xml) into the JSON shape the
dashboard's health table stores (the same shape Health Auto Export sends):
  {"data": {"metrics": [...], "workouts": [...]}}
Keeps the last N days (default 30): sleep per night, weight, steps per day, workouts.
Usage: apple_health_to_payload.py <export.zip|export.xml> [days] > payload.json
"""
import json, sys, zipfile
from collections import defaultdict
from datetime import datetime, timedelta, timezone
import xml.etree.ElementTree as ET

src = sys.argv[1]
days = int(sys.argv[2]) if len(sys.argv) > 2 else 30

def open_xml(path):
    if path.endswith(".zip"):
        z = zipfile.ZipFile(path)
        name = next(n for n in z.namelist() if n.endswith("export.xml") and "cda" not in n.lower())
        return z.open(name)
    return open(path, "rb")

def parse(s):  # "2026-12-28 07:01:00 -0500"
    return datetime.strptime(s, "%Y-%m-%d %H:%M:%S %z")

def fmt(d):
    return d.strftime("%Y-%m-%d %H:%M:%S %z")

cutoff = datetime.now(timezone.utc) - timedelta(days=days)
ASLEEP = ("Asleep",)  # AsleepCore, AsleepDeep, AsleepREM, AsleepUnspecified, Asleep
sleep = defaultdict(list)          # night key -> [(start, end, stage)]
weights, steps, workouts = [], defaultdict(float), []
tz_seen = None

for ev, el in ET.iterparse(open_xml(src), events=("end",)):
    tag = el.tag
    if tag == "Record":
        t = el.get("type"); end = el.get("endDate")
        if not end:
            el.clear(); continue
        e = parse(end)
        if e < cutoff:
            el.clear(); continue
        tz_seen = tz_seen or e.tzinfo
        if t == "HKCategoryTypeIdentifierSleepAnalysis" and any(a in el.get("value", "") for a in ASLEEP):
            s = parse(el.get("startDate"))
            sleep[e.date().isoformat()].append((s, e, el.get("value", "")))
        elif t == "HKQuantityTypeIdentifierBodyMass":
            v = float(el.get("value")); v = v * 2.20462 if el.get("unit", "lb") == "kg" else v
            weights.append({"date": fmt(e), "qty": v})
        elif t == "HKQuantityTypeIdentifierStepCount":
            steps[e.date().isoformat()] += float(el.get("value", 0))
        el.clear()
    elif tag == "Workout":
        s = el.get("startDate")
        if s and parse(s) >= cutoff:
            dur = float(el.get("duration", 0)); unit = el.get("durationUnit", "min")
            secs = dur * 60 if unit.startswith("min") else dur * 3600 if unit.startswith("h") else dur
            kind = el.get("workoutActivityType", "Workout").replace("HKWorkoutActivityType", "")
            workouts.append({"name": kind, "start": s, "end": el.get("endDate"), "duration": round(secs)})
        el.clear()

def union_hours(ivs):
    ivs = sorted((a, b) for a, b, _ in ivs)
    total, cur = 0.0, None
    for a, b in ivs:
        if cur and a <= cur[1]:
            cur = (cur[0], max(cur[1], b))
        else:
            if cur: total += (cur[1] - cur[0]).total_seconds()
            cur = (a, b)
    if cur: total += (cur[1] - cur[0]).total_seconds()
    return total / 3600

def stage_hours(ivs, word):
    return union_hours([i for i in ivs if word in i[2]])

off = tz_seen.utcoffset(None) if tz_seen else timedelta(0)
sign = "-" if off < timedelta(0) else "+"
mins = abs(int(off.total_seconds() // 60))
zone = f"{sign}{mins // 60:02d}{mins % 60:02d}"
day = lambda k: f"{k} 00:00:00 {zone}"

payload = {"data": {
    "metrics": [
        {"name": "sleep_analysis", "units": "hr", "data": [
            {"date": day(k), "asleep": round(union_hours(v), 2), "deep": round(stage_hours(v, "Deep"), 2), "rem": round(stage_hours(v, "REM"), 2)}
            for k, v in sorted(sleep.items())]},
        {"name": "weight_body_mass", "units": "lb", "data": [
            {"date": w["date"], "qty": round(w["qty"], 2)} for w in sorted(weights, key=lambda w: w["date"])]},
        {"name": "step_count", "units": "count", "data": [
            {"date": day(k), "qty": round(v)} for k, v in sorted(steps.items())]},
    ],
    "workouts": workouts,
}, "source": "apple-health-export"}
json.dump(payload, sys.stdout)
print(f"nights={len(sleep)} weights={len(weights)} step_days={len(steps)} workouts={len(workouts)}", file=sys.stderr)
