"""End-to-end API tests, run against a temporary MySQL database: python manage.py test"""
from datetime import date

from rest_framework.test import APITestCase

from accounts.models import User
from announcements.models import Announcement
from drivers.models import DriverProfile
from students.models import StudentProfile
from transport.models import (Bus, BusSchedule, FeeRecord, PickupPoint, Route, TransportAssignment,
                              TransportRequest)

PASSWORD = "Test-pass-9274"


class BaseTest(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_user("admin@uol.test", PASSWORD, first_name="Ada", role="admin")
        cls.driver_user = User.objects.create_user("driver@uol.test", PASSWORD, first_name="Dan",
                                                   role="driver", phone="03001234567")
        cls.driver = DriverProfile.objects.create(user=cls.driver_user, license_number="LHR-1",
                                                  license_expiry=date(2030, 1, 1))
        cls.route = Route.objects.create(code="R01", name="Johar Town")
        cls.other_route = Route.objects.create(code="R02", name="Band Road")
        cls.stop = PickupPoint.objects.create(route=cls.route, name="Expo Center", fare=7200)
        cls.stop2 = PickupPoint.objects.create(route=cls.route, name="PCSIR", fare=7200,
                                               minutes_from_start=20)
        cls.other_stop = PickupPoint.objects.create(route=cls.other_route, name="Shera Kot", fare=7970)
        cls.bus = Bus.objects.create(bus_number="UOL-01", registration_plate="LEB-1", capacity=1,
                                     route=cls.route, driver=cls.driver)
        cls.other_bus = Bus.objects.create(bus_number="UOL-02", registration_plate="LEB-2",
                                           capacity=40, route=cls.other_route)
        cls.student_user, cls.student = cls.make_student("student@uol.test", "70000001")
        cls.student2_user, cls.student2 = cls.make_student("second@uol.test", "70000002")

    @staticmethod
    def make_student(email, number):
        user = User.objects.create_user(email, PASSWORD, first_name="Sara", role="student")
        return user, StudentProfile.objects.create(user=user, registration_number=number,
                                                   department="Technology", semester=7)

    def login(self, email):
        response = self.client.post("/api/auth/login/", {"email": email, "password": PASSWORD})
        self.assertEqual(response.status_code, 200, response.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
        return response.data

    def as_admin(self):
        self.client.force_authenticate(self.admin)

    def as_student(self, user=None):
        self.client.force_authenticate(user or self.student_user)

    def as_driver(self):
        self.client.force_authenticate(self.driver_user)

    def submit(self, stop=None, user=None):
        self.as_student(user)
        return self.client.post("/api/requests/", {"pickup_point": (stop or self.stop).id})


class AuthTests(BaseTest):
    form = {"first_name": "Hina", "last_name": "Ali", "email": "Hina@UOL.test", "phone": "03111234567",
            "registration_number": "70148800", "department": "Technology", "semester": 8,
            "password": PASSWORD, "confirm_password": PASSWORD}

    def test_registration_saves_a_hashed_student(self):
        response = self.client.post("/api/auth/register/", {**self.form, "role": "admin"})
        self.assertEqual(response.status_code, 201, response.data)
        user = User.objects.get(email="hina@uol.test")
        self.assertEqual(user.role, "student")  # A role in the request is ignored.
        self.assertFalse(user.is_staff)
        self.assertNotIn(PASSWORD, user.password)
        self.assertTrue(user.check_password(PASSWORD))
        self.assertEqual(user.student_profile.registration_number, "70148800")

    def test_registration_validation(self):
        cases = {"email": "student@uol.test", "registration_number": "70000001", "phone": "12",
                 "semester": 20, "confirm_password": "different", "password": "12345678"}
        for field, value in cases.items():
            form = {**self.form, field: value}
            if field == "password":
                form["confirm_password"] = value
            response = self.client.post("/api/auth/register/", form)
            self.assertEqual(response.status_code, 400, field)
            self.assertIn(field, response.data)

    def test_every_role_can_log_in(self):
        for email, role in (("STUDENT@uol.test", "student"), ("admin@uol.test", "admin"),
                            ("driver@uol.test", "driver")):
            self.assertEqual(self.login(email)["user"]["role"], role)
            self.assertEqual(self.client.get("/api/auth/me/").data["role"], role)

    def test_wrong_password_and_inactive_account_are_refused(self):
        bad = self.client.post("/api/auth/login/", {"email": "admin@uol.test", "password": "nope"})
        self.assertEqual(bad.status_code, 401)
        self.login("student@uol.test")
        User.objects.filter(pk=self.student_user.pk).update(is_active=False)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)

    def test_logout_revokes_the_refresh_token(self):
        refresh = self.login("student@uol.test")["refresh"]
        self.assertEqual(self.client.post("/api/auth/refresh/", {"refresh": refresh}).status_code, 200)
        self.assertEqual(self.client.post("/api/auth/logout/", {"refresh": refresh}).status_code, 204)
        self.assertEqual(self.client.post("/api/auth/refresh/", {"refresh": refresh}).status_code, 401)

    def test_profile_and_password_change(self):
        old = self.login("student@uol.test")["refresh"]
        response = self.client.patch("/api/auth/me/", {
            "phone": "03009999999", "role": "admin", "profile": {"semester": 8}}, format="json")
        self.assertEqual(response.data["profile"]["semester"], 8)
        self.assertEqual(response.data["role"], "student")
        body = {"current_password": "wrong", "new_password": "Another-pass-55"}
        self.assertEqual(self.client.post("/api/auth/change-password/", body).status_code, 400)
        body["current_password"] = PASSWORD
        self.assertEqual(self.client.post("/api/auth/change-password/", body).status_code, 200)
        self.assertEqual(self.client.post("/api/auth/refresh/", {"refresh": old}).status_code, 401)


class PermissionTests(BaseTest):
    def test_anonymous_users_are_refused(self):
        for path in ("buses", "routes", "students", "requests", "fees", "reports", "auth/me",
                     "dashboard/admin", "announcements", "contact-messages"):
            self.assertEqual(self.client.get(f"/api/{path}/").status_code, 401, path)
        self.assertEqual(self.client.get("/api/public/overview/").status_code, 200)

    def test_admin_only_endpoints(self):
        for user in (self.student_user, self.driver_user):
            self.client.force_authenticate(user)
            for path in ("students", "drivers", "assignments", "reports", "dashboard/admin",
                         "contact-messages"):
                self.assertEqual(self.client.get(f"/api/{path}/").status_code, 403, path)
            for path in ("buses", "routes", "pickup-points", "schedules", "announcements", "fees",
                         "assignments", "drivers", "fees/generate"):
                self.assertEqual(self.client.post(f"/api/{path}/", {}).status_code, 403, path)
            self.assertEqual(self.client.delete(f"/api/buses/{self.bus.id}/").status_code, 403)

    def test_each_role_only_opens_its_own_dashboard(self):
        users = {"admin": self.admin, "student": self.student_user, "driver": self.driver_user}
        for role, user in users.items():
            self.client.force_authenticate(user)
            for target in users:
                expected = 200 if target == role else 403
                self.assertEqual(self.client.get(f"/api/dashboard/{target}/").status_code, expected)

    def test_drivers_cannot_use_requests_and_see_only_their_bus(self):
        self.as_driver()
        self.assertEqual(self.client.get("/api/requests/").status_code, 403)
        self.assertEqual(self.client.get("/api/fees/").status_code, 403)
        buses = self.client.get("/api/buses/").data["results"]
        self.assertEqual([b["id"] for b in buses], [self.bus.id])

    def test_students_only_reach_their_own_records(self):
        request_id = self.submit().data["id"]
        self.as_student(self.student2_user)
        self.assertEqual(self.client.get("/api/requests/").data["count"], 0)
        self.assertEqual(self.client.post(f"/api/requests/{request_id}/cancel/").status_code, 404)
        self.as_student()
        self.assertEqual(self.client.post(f"/api/requests/{request_id}/approve/",
                                          {"bus": self.bus.id}).status_code, 403)


class FleetTests(BaseTest):
    def test_bus_create_update_delete(self):
        self.as_admin()
        body = {"bus_number": "UOL-09", "registration_plate": "LEB-9", "capacity": 50,
                "status": "active", "route": self.route.id}
        created = self.client.post("/api/buses/", body)
        self.assertEqual(created.status_code, 201, created.data)
        url = f"/api/buses/{created.data['id']}/"
        self.as_student()
        self.assertIn("UOL-09", [b["bus_number"] for b in self.client.get("/api/buses/").data["results"]])
        self.as_admin()
        self.assertEqual(self.client.patch(url, {"capacity": 45}).data["capacity"], 45)
        self.assertEqual(self.client.post("/api/buses/", body).status_code, 400)
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(Bus.objects.filter(bus_number="UOL-09").exists())

    def test_driver_cannot_have_two_buses(self):
        self.as_admin()
        response = self.client.patch(f"/api/buses/{self.other_bus.id}/", {"driver": self.driver.id})
        self.assertEqual(response.status_code, 400)
        self.assertIn("driver", response.data)

    def test_bus_in_use_is_protected(self):
        TransportAssignment.objects.create(student=self.student, bus=self.bus, pickup_point=self.stop)
        self.as_admin()
        url = f"/api/buses/{self.bus.id}/"
        self.assertEqual(self.client.delete(url).status_code, 409)
        self.assertEqual(self.client.patch(url, {"route": self.other_route.id}).status_code, 400)
        self.assertEqual(self.client.delete(f"/api/routes/{self.route.id}/").status_code, 409)

    def test_routes_and_stops_reach_students_and_search(self):
        self.as_admin()
        route = self.client.post("/api/routes/", {"code": "R20", "name": "Raiwind"}).data
        stop = {"route": route["id"], "name": "Khara Chowk", "area": "Raiwind", "fare": 8850,
                "minutes_from_start": 5}
        self.assertEqual(self.client.post("/api/pickup-points/", stop).status_code, 201)
        self.assertEqual(self.client.post("/api/pickup-points/", stop).status_code, 400)
        self.assertEqual(self.client.post("/api/pickup-points/", {**stop, "name": "X", "latitude": 31}
                                          ).status_code, 400)
        self.as_student()
        found = self.client.get("/api/routes/?search=khara").data["results"]
        self.assertEqual([r["code"] for r in found], ["R20"])
        self.assertEqual(found[0]["pickup_points"][0]["name"], "Khara Chowk")
        Route.objects.filter(pk=route["id"]).update(is_active=False)
        self.assertEqual(self.client.get("/api/routes/?search=khara").data["count"], 0)

    def test_schedule_rules_and_stop_times(self):
        self.as_admin()
        body = {"bus": self.bus.id, "direction": "to_campus", "days": "weekdays",
                "departure_time": "06:30", "arrival_time": "07:30"}
        response = self.client.post("/api/schedules/", body)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual([s["time"] for s in response.data["stops"]], ["06:30", "06:50"])
        back = self.client.post("/api/schedules/", {**body, "direction": "from_campus",
                                                    "departure_time": "15:10", "arrival_time": "16:10"})
        self.assertEqual([(s["name"], s["time"]) for s in back.data["stops"]],
                         [("PCSIR", "15:50"), ("Expo Center", "16:10")])
        for change in ({"arrival_time": "06:00"}, {"departure_time": "07:00", "arrival_time": "08:00"},
                       {"days": "daily", "departure_time": "07:00", "arrival_time": "08:00"},
                       {"departure_time": "10:00", "arrival_time": "10:05"}):
            self.assertEqual(self.client.post("/api/schedules/", {**body, **change}).status_code, 400,
                             change)
        self.assertEqual(self.client.post("/api/schedules/", {**body, "days": "saturday"}).status_code, 201)
        self.as_student()
        self.assertEqual(self.client.get(f"/api/schedules/?bus__route={self.route.id}").data["count"], 3)


class RequestTests(BaseTest):
    def approve(self, request_id, bus):
        self.as_admin()
        return self.client.post(f"/api/requests/{request_id}/approve/", {"bus": bus.id})

    def test_request_to_assignment(self):
        BusSchedule.objects.create(bus=self.bus, direction="to_campus", departure_time="06:30",
                                   arrival_time="07:30")
        submitted = self.submit()
        self.assertEqual(submitted.status_code, 201, submitted.data)
        self.as_admin()
        dashboard = self.client.get("/api/dashboard/admin/").data
        self.assertEqual(dashboard["requests"]["pending"], 1)
        self.assertEqual(dashboard["pending_requests"][0]["id"], submitted.data["id"])
        self.assertEqual(self.approve(submitted.data["id"], self.bus).data["status"], "approved")
        self.as_student()
        assignment = self.client.get("/api/dashboard/student/").data["assignment"]
        self.assertEqual(assignment["bus"]["bus_number"], "UOL-01")
        self.assertEqual(assignment["route"]["code"], "R01")
        self.assertEqual(assignment["driver_phone"], "03001234567")
        self.assertEqual(len(assignment["schedules"]), 1)
        self.as_driver()
        driver = self.client.get("/api/dashboard/driver/").data
        self.assertEqual(driver["students_per_stop"], {self.stop.id: 1})

    def test_one_pending_request_and_cancelling(self):
        first = self.submit().data["id"]
        self.assertEqual(self.submit().status_code, 400)
        self.assertEqual(self.client.post(f"/api/requests/{first}/cancel/").data["status"], "cancelled")
        self.assertEqual(self.client.post(f"/api/requests/{first}/cancel/").status_code, 400)
        self.assertEqual(self.submit().status_code, 201)

    def test_reject_needs_a_reason_and_cannot_be_reviewed_twice(self):
        request_id = self.submit().data["id"]
        self.as_admin()
        url = f"/api/requests/{request_id}/reject/"
        self.assertEqual(self.client.post(url, {}).status_code, 400)
        self.assertEqual(self.client.post(url, {"remarks": "Route is full"}).data["status"], "rejected")
        self.assertEqual(self.approve(request_id, self.bus).status_code, 400)
        self.assertFalse(TransportAssignment.objects.exists())

    def test_full_wrong_or_broken_bus_is_refused(self):
        self.approve(self.submit().data["id"], self.bus)
        second = self.submit(user=self.student2_user).data["id"]
        self.assertIn("full", str(self.approve(second, self.bus).data))
        self.assertEqual(self.approve(second, self.other_bus).status_code, 400)
        Bus.objects.filter(pk=self.bus.pk).update(status="maintenance", capacity=40)
        self.assertEqual(self.approve(second, self.bus).status_code, 400)
        self.assertEqual(TransportRequest.objects.get(pk=second).status, "pending")

    def test_second_approval_moves_the_student(self):
        self.approve(self.submit().data["id"], self.bus)
        self.approve(self.submit(self.other_stop).data["id"], self.other_bus)
        self.assertEqual(TransportAssignment.objects.get(student=self.student).bus, self.other_bus)

    def test_admin_manages_assignments_directly(self):
        self.as_admin()
        body = {"student": self.student.id, "bus": self.bus.id, "pickup_point": self.stop.id}
        created = self.client.post("/api/assignments/", body)
        self.assertEqual(created.status_code, 201, created.data)
        url = f"/api/assignments/{created.data['id']}/"
        self.assertEqual(self.client.patch(url, {"bus": self.other_bus.id}).status_code, 400)
        moved = self.client.patch(url, {"bus": self.other_bus.id, "pickup_point": self.other_stop.id})
        self.assertEqual(moved.data["bus_number"], "UOL-02")
        self.assertEqual(self.client.delete(url).status_code, 204)


class OfficeTests(BaseTest):
    def test_driver_and_student_records(self):
        self.as_admin()
        body = {"first_name": "Bilal", "email": "bilal@uol.test", "license_number": "LHR-7",
                "license_expiry": "2031-01-01"}
        self.assertEqual(self.client.post("/api/drivers/", body).status_code, 400)
        created = self.client.post("/api/drivers/", {**body, "password": PASSWORD})
        self.assertEqual(created.status_code, 201, created.data)
        self.assertNotIn("password", created.data)
        self.login("bilal@uol.test")
        self.as_admin()
        url = f"/api/students/{self.student.id}/"
        self.assertEqual(self.client.patch(url, {"semester": 8, "is_active": False}).data["is_active"], False)
        self.assertEqual(self.client.patch(url, {"email": "second@uol.test"}).status_code, 400)
        self.assertEqual(self.client.get("/api/students/?search=70000002").data["count"], 1)
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(User.objects.filter(pk=self.student_user.pk).exists())

    def test_announcements_reach_the_right_people(self):
        TransportAssignment.objects.create(student=self.student, bus=self.bus, pickup_point=self.stop)
        self.as_admin()
        for title, extra in {"Everyone": {}, "Students": {"audience": "students"},
                             "Drivers": {"audience": "drivers"}, "R01 only": {"route": self.route.id},
                             "Draft": {"is_published": False}}.items():
            response = self.client.post("/api/announcements/", {"title": title, "body": "x", **extra})
            self.assertEqual(response.status_code, 201, response.data)
        expected = {self.student_user: {"Everyone", "Students", "R01 only"},
                    self.student2_user: {"Everyone", "Students"},
                    self.driver_user: {"Everyone", "Drivers", "R01 only"}}
        for user, titles in expected.items():
            self.client.force_authenticate(user)
            seen = [a["title"] for a in self.client.get("/api/announcements/").data["results"]]
            self.assertEqual(sorted(seen), sorted(titles))
        self.assertEqual(Announcement.objects.count(), 5)
        self.client.force_authenticate(None)
        public = self.client.get("/api/public/overview/").data["announcements"]
        self.assertEqual([a["title"] for a in public], ["Everyone"])

    def test_fees(self):
        TransportAssignment.objects.create(student=self.student, bus=self.bus, pickup_point=self.stop)
        self.as_admin()
        for expected in (1, 0):  # Running it twice must not bill anyone twice.
            response = self.client.post("/api/fees/generate/", {"month": "2026-12-15"})
            self.assertEqual(response.data["created"], expected)
        fee = FeeRecord.objects.get()
        self.assertEqual((fee.amount, fee.month), (7200, date(2026, 12, 1)))
        self.assertTrue(self.client.post(f"/api/fees/{fee.id}/toggle-paid/").data["is_paid"])
        self.assertEqual(self.client.get("/api/fees/?is_paid=true").data["count"], 1)
        self.assertEqual(self.client.get("/api/reports/").data["fees"][0]["collected"], 7200)
        self.as_student(self.student2_user)
        self.assertEqual(self.client.get("/api/fees/").data["count"], 0)

    def test_contact_messages(self):
        body = {"name": "Visitor", "email": "v@example.com", "subject": "Hi", "message": "Hello"}
        self.assertEqual(self.client.post("/api/contact-messages/", body).status_code, 201)
        self.assertEqual(self.client.post("/api/contact-messages/", {**body, "email": "x"}).status_code, 400)
        self.as_admin()
        item = self.client.get("/api/contact-messages/").data["results"][0]
        changed = self.client.patch(f"/api/contact-messages/{item['id']}/", {"is_read": True, "name": "No"})
        self.assertTrue(changed.data["is_read"])
        self.assertEqual(changed.data["name"], "Visitor")
