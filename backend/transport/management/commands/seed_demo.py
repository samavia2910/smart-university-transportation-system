"""Adds clearly fictional people, buses and requests so the system can be demonstrated."""
import os
from datetime import date, datetime, time, timedelta

from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import User
from announcements.models import Announcement
from drivers.models import DriverProfile
from students.models import StudentProfile
from transport.models import (Bus, BusSchedule, FeeRecord, PickupPoint, Route, TransportAssignment,
                              TransportRequest)
from transport.serializers import shift

from .import_routes import load_rows

CAMPUS_ARRIVAL = time(7, 45)  # Demo assumption: the printed list gives no campus arrival time.
EVENING_DEPARTURES = [time(15, 10), time(17, 15)]  # Printed on the 2025 list.

DRIVERS = [("Demo", "Driver"), ("Aslam", "Khan"), ("Rashid", "Mehmood"), ("Tariq", "Hussain"),
           ("Naveed", "Akhtar"), ("Shahid", "Iqbal")]
STUDENTS = [("Demo", "Student", "Technology", 8), ("Ali", "Raza", "Computer Science", 5),
            ("Fatima", "Noor", "Pharmacy", 3), ("Usman", "Tariq", "Engineering", 6),
            ("Hira", "Aslam", "Technology", 7), ("Bilal", "Ahmed", "Business", 2),
            ("Zainab", "Malik", "Allied Health", 4), ("Hamza", "Sheikh", "Computer Science", 1)]


class Command(BaseCommand):
    help = "Import UOL routes and add demo accounts. All demo accounts use DEMO_PASSWORD from .env."

    @transaction.atomic
    def handle(self, *args, **options):
        password = os.environ.get("DEMO_PASSWORD")
        if not password:
            raise CommandError("Set DEMO_PASSWORD in backend/.env first.")
        if User.objects.filter(email="admin@uol.example").exists():
            raise CommandError("Demo data is already present.")
        call_command("import_routes", stdout=self.stdout)

        def account(email, role, first, last, **extra):
            return User.objects.create_user(email, password, role=role, first_name=first,
                                            last_name=last, **extra)

        admin = account("admin@uol.example", "admin", "Transport", "Office")
        drivers = []
        for number, (first, last) in enumerate(DRIVERS, 1):
            email = "driver@uol.example" if number == 1 else f"driver{number}@uol.example"
            user = account(email, "driver", first, last, phone=f"0300000{number:04}")
            drivers.append(DriverProfile.objects.create(
                user=user, license_number=f"DEMO-{number:04}", license_expiry=date(2029, 6, 30),
                experience_years=3 + number))

        rows = load_rows()
        buses = {}
        for number, route in enumerate(Route.objects.all(), 1):
            bus = Bus.objects.create(
                bus_number=f"UOL-{number:02}", registration_plate=f"DEMO-{number:03}", capacity=50,
                model="Hino Coach", route=route,
                driver=drivers[number - 1] if number <= len(drivers) else None)
            buses[route.code] = bus
            times = [row["morning_time"] for row in rows if row["route"] == route.code]
            length = int((datetime.combine(date.min, CAMPUS_ARRIVAL)
                          - datetime.combine(date.min, min(times))).total_seconds() // 60)
            BusSchedule.objects.create(bus=bus, direction="to_campus", departure_time=min(times),
                                       arrival_time=CAMPUS_ARRIVAL)
            for departure in EVENING_DEPARTURES:
                BusSchedule.objects.create(bus=bus, direction="from_campus", departure_time=departure,
                                           arrival_time=shift(departure, length))

        stops = {name: PickupPoint.objects.get(route__code=code, name=name) for code, name in (
            ("R01", "Expo Center"), ("R01", "Akbar Chowk"), ("R04", "Thokar Niaz Baig"),
            ("R05", "M.M. Alam Road"), ("R08", "Ichhra Stop"), ("R15", "Khara Chowk Raiwind"))}
        month = date.today().replace(day=1)
        last_month = (month - timedelta(days=1)).replace(day=1)
        # Pickup point for each student, and whether the request is already approved.
        plan = [("Expo Center", True), ("Akbar Chowk", True), ("Thokar Niaz Baig", True),
                ("M.M. Alam Road", True), ("Ichhra Stop", False), ("Khara Chowk Raiwind", False),
                ("Expo Center", False), (None, False)]
        for number, ((first, last, department, semester), (stop_name, approved)) in enumerate(
                zip(STUDENTS, plan), 1):
            email = "student@uol.example" if number == 1 else f"student{number}@uol.example"
            user = account(email, "student", first, last, phone=f"0311000{number:04}")
            student = StudentProfile.objects.create(
                user=user, registration_number=f"990000{number:02}", department=department,
                semester=semester)
            if not stop_name:
                continue
            stop = stops[stop_name]
            item = TransportRequest.objects.create(student=student, pickup_point=stop)
            if approved:
                item.status = TransportRequest.Status.APPROVED
                item.reviewed_by, item.reviewed_at = admin, item.created_at
                item.save()
                TransportAssignment.objects.create(student=student, bus=buses[stop.route.code],
                                                   pickup_point=stop)
                FeeRecord.objects.create(student=student, month=last_month, amount=stop.fare,
                                         paid_on=last_month + timedelta(days=5))
                FeeRecord.objects.create(student=student, month=month, amount=stop.fare)

        for title, body, extra in (
            ("Welcome to UOL Transport online",
             "Routes, pickup points and timings are now available here. Register to request a seat.", {}),
            ("Please be at your stop five minutes early",
             "Buses leave each stop at the listed time and cannot wait.",
             {"category": "schedule", "audience": "students"}),
            ("Vehicle inspection on Saturday",
             "Drivers should bring their bus to the campus workshop by 9:00 am.",
             {"category": "general", "audience": "drivers"}),
            ("Delay expected on Route 1",
             "Road work near Akbar Chowk may add 10 minutes to the morning run this week.",
             {"category": "delay", "route": buses["R01"].route}),
        ):
            Announcement.objects.create(title=title, body=body, created_by=admin, **extra)
        self.stdout.write(self.style.SUCCESS(
            "Demo data added. Log in as admin@uol.example, driver@uol.example or student@uol.example "
            "with the DEMO_PASSWORD from .env."))
