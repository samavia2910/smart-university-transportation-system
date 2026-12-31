"""Loads the 2025 UOL "Transport - Point Timings List" from transport/data/uol_stops_2025.csv."""
import csv
from datetime import time
from decimal import Decimal
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from transport.models import PickupPoint, Route
from transport.serializers import minutes_between

DATA = Path(__file__).resolve().parents[2] / "data" / "uol_stops_2025.csv"

# The printed list numbers its routes but does not name them. These names describe the areas served.
ROUTE_NAMES = {
    "R01": "Model Town, Township, Johar Town", "R02": "Gulshan Ravi, Band Road, Sabzazaar",
    "R03": "Khokhar Town, Islampura, Samanabad", "R04": "Samanabad, Iqbal Town, Thokar",
    "R05": "Dharampura, Cantt, Gulberg", "R06": "DHA, Badian Road, Walton",
    "R07": "Gajju Matta, Ferozpur Road, Hanjarwal", "R08": "Mughalpura, Baghbanpura, Ichhra",
    "R09": "Begum Kot, Alrehman Garden", "R10": "Muridke, Kala Shah Kaku, Shahdara",
    "R11": "Main Campus, Raiwind Road", "R12": "Eden Canal Villas, Bahria Town",
    "R13": "Sheikhupura City", "R13-A": "Sheikhupura, Motorway City", "R14": "Kasur, Kahna",
    "R15": "Raiwind", "SHQ": "Sharaqpur",
}


def load_rows():
    with DATA.open(encoding="utf-8", newline="") as file:
        rows = list(csv.DictReader(file))
    for row in rows:
        row["morning_time"] = time.fromisoformat(row["morning_time"])
    return rows


class Command(BaseCommand):
    help = "Create the UOL routes and pickup points. Existing records are left as they are."

    @transaction.atomic
    def handle(self, *args, **options):
        rows = load_rows()
        created = 0
        for code, name in ROUTE_NAMES.items():
            stops = [row for row in rows if row["route"] == code]
            first = min(row["morning_time"] for row in stops)
            route, _ = Route.objects.get_or_create(code=code, defaults={"name": name})
            for row in stops:
                _, new = PickupPoint.objects.get_or_create(route=route, name=row["name"], defaults={
                    "area": row["area"], "fare": Decimal(row["fare"]),
                    "minutes_from_start": minutes_between(first, row["morning_time"]),
                    "latitude": row["latitude"] or None, "longitude": row["longitude"] or None})
                created += new
        self.stdout.write(self.style.SUCCESS(f"{len(ROUTE_NAMES)} routes ready, {created} pickup points added."))
