#!/usr/bin/env python3
"""Actualisation Garmin directe de CORE.

Lit Garmin Connect en accès direct (jetons locaux ~/.garminconnect,
lecture seule), calcule le résumé récupération (jour, 7 jours, 28 jours
contre les 28 jours précédents) et les dernières activités, puis écrit
le résultat dans Supabase via la fonction RPC `garmin_direct_upsert`
(voir supabase/migrations/20261210_garmin_direct.sql).

Aucun secret dans ce fichier : la clé service Supabase est lue dans la
variable d'environnement SUPABASE_SERVICE_KEY au moment de l'exécution
(fournie par le coffre de Muse lors de la tâche programmée).

Usage :
  garmin-direct-sync.py --dry-run          # affiche le résumé, n'écrit rien
  garmin-direct-sync.py --out resume.json  # écrit le résumé en JSON local
  garmin-direct-sync.py --write            # envoie le résumé à Supabase (RPC)
"""
import argparse
import json
import os
import statistics
import sys
import urllib.request
from datetime import date, timedelta

SUPABASE_URL = "https://fbdtqpmlnoqddnuxvppf.supabase.co"
TOKEN_DIR = os.path.expanduser("~/.garminconnect")
SOURCE_LABEL = "Garmin — accès direct"
DAYS = 60  # fenêtre lue : 28 jours courants + 28 jours de comparaison + marge


def mean(values):
    vals = [v for v in values if isinstance(v, (int, float))]
    return round(statistics.fmean(vals), 1) if vals else None


def fetch_daily(garmin, day):
    """Métriques d'un jour ; chaque appel est protégé (donnée absente = None)."""
    iso = day.isoformat()
    row = {"metric_date": iso, "source": SOURCE_LABEL, "payload": {}}
    p = row["payload"]
    try:
        sleep = garmin.get_sleep_data(iso) or {}
        dto = sleep.get("dailySleepDTO") or {}
        secs = dto.get("sleepTimeSeconds")
        if secs:
            p["sleep_hours"] = round(secs / 3600, 2)
        score = (dto.get("sleepScores") or {}).get("overall", {}).get("value")
        if score is not None:
            p["sleep_score"] = score
    except Exception:
        pass
    try:
        hrv = garmin.get_hrv_data(iso) or {}
        summary = hrv.get("hrvSummary") or {}
        if summary.get("lastNightAvg") is not None:
            p["hrv_ms"] = summary["lastNightAvg"]
    except Exception:
        pass
    try:
        stats = garmin.get_stats(iso) or {}
        if stats.get("restingHeartRate") is not None:
            p["resting_hr_bpm"] = stats["restingHeartRate"]
        if stats.get("totalSteps") is not None:
            p["steps"] = stats["totalSteps"]
        if stats.get("averageStressLevel") is not None:
            p["stress_avg"] = stats["averageStressLevel"]
        if stats.get("bodyBatteryHighestValue") is not None:
            p["body_battery_max"] = stats["bodyBatteryHighestValue"]
        if stats.get("bodyBatteryChargedValue") is not None:
            p["body_battery_charged"] = stats["bodyBatteryChargedValue"]
    except Exception:
        pass
    return row if p else None


def trends(rows, today):
    """Moyennes 7 j et 28 j contre les 28 jours précédents (fenêtres glissantes)."""
    by_date = {r["metric_date"]: r["payload"] for r in rows}

    def window(end_offset, length, key):
        vals = []
        for i in range(end_offset, end_offset + length):
            d = (today - timedelta(days=i)).isoformat()
            if d in by_date and by_date[d].get(key) is not None:
                vals.append(by_date[d][key])
        return mean(vals)

    out = {}
    for key in ("sleep_hours", "sleep_score", "hrv_ms", "resting_hr_bpm", "steps"):
        out[key] = {
            "avg_7d": window(0, 7, key),
            "avg_28d": window(0, 28, key),
            "avg_prev_28d": window(28, 28, key),
        }
    return out


def fetch_activities(garmin, today):
    start = (today - timedelta(days=DAYS)).isoformat()
    acts = garmin.get_activities_by_date(start, today.isoformat()) or []
    rows = []
    for a in acts[:40]:
        start_local = a.get("startTimeLocal") or ""
        day = start_local[:10]
        if not day:
            continue
        dist_m = a.get("distance") or 0
        dur_s = a.get("duration") or 0
        rows.append({
            "source_id": f"garmin-direct:{a.get('activityId')}",
            "activity_date": day,
            "payload": {
                "name": a.get("activityName") or "Activité",
                "activity_type": (a.get("activityType") or {}).get("typeKey") or "",
                "distance_km": round(dist_m / 1000, 2) if dist_m else None,
                "duration_min": round(dur_s / 60, 1) if dur_s else None,
                "average_hr_bpm": a.get("averageHR"),
                "elevation_gain_m": round(a.get("elevationGain")) if a.get("elevationGain") else None,
                "source": SOURCE_LABEL,
                "start_time": start_local,
            },
        })
    return rows


def build_summary():
    from garminconnect import Garmin

    garmin = Garmin()
    garmin.login(TOKEN_DIR)
    today = date.today()
    rows = []
    for i in range(DAYS):
        row = fetch_daily(garmin, today - timedelta(days=i))
        if row:
            rows.append(row)
    rows.sort(key=lambda r: r["metric_date"])
    if rows:
        rows[-1]["payload"]["trends"] = trends(rows, today)
        rows[-1]["payload"]["synced_by"] = "claude-garmin-direct"
    return {"metrics": rows, "activities": fetch_activities(garmin, today)}


def write_supabase(summary):
    key = os.environ.get("SUPABASE_SERVICE_KEY")
    if not key:
        sys.exit("SUPABASE_SERVICE_KEY absente : écriture impossible (clé service requise, jamais dans le dépôt).")
    body = json.dumps({"p_metrics": summary["metrics"], "p_activities": summary["activities"]}).encode()
    req = urllib.request.Request(
        SUPABASE_URL + "/rest/v1/rpc/garmin_direct_upsert",
        data=body,
        headers={"apikey": key, "Authorization": "Bearer " + key, "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dry-run", action="store_true", help="affiche le résumé sans écrire")
    parser.add_argument("--out", metavar="FICHIER", help="écrit le résumé JSON dans un fichier")
    parser.add_argument("--write", action="store_true", help="envoie le résumé à Supabase via RPC")
    args = parser.parse_args()

    summary = build_summary()
    latest = summary["metrics"][-1] if summary["metrics"] else {}
    print(f"Jours de métriques : {len(summary['metrics'])} | Activités : {len(summary['activities'])}")
    print("Dernier jour :", json.dumps(latest, ensure_ascii=False))
    if args.out:
        with open(args.out, "w", encoding="utf-8") as fh:
            json.dump(summary, fh, ensure_ascii=False, indent=1)
        print("Résumé écrit dans", args.out)
    if args.write:
        result = write_supabase(summary)
        print("Écriture Supabase :", json.dumps(result, ensure_ascii=False))
    elif not args.out:
        print("(dry-run : rien n'a été écrit)")


if __name__ == "__main__":
    main()
