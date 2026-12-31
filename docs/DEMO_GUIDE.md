# Demonstration guide

About ten minutes. Start the backend and frontend first (see the README) and have `DEMO_PASSWORD` from `backend/.env` ready. Use a normal window for the administrator and a private window for the student so both stay signed in.

1. **Home page.** Type "Johar Town" in the search box. These are real UOL stops and fares from the database.
2. **Student registers.** In the private window choose Register. Try an existing registration number such as 99000001 first to show validation, then register properly.
3. **Student looks around.** Open Routes & pickup points, search "Thokar", and open the route to show its map, stops and times. Point out that the map is not live tracking.
4. **Student requests a seat.** Open Request transport, choose route R04 and Thokar Niaz Baig, and send. My requests shows it as Pending.
5. **Administrator approves.** Log in as `admin@uol.example`. The pending total has gone up. Open Transport requests, choose Approve, pick the bus.
6. **Student sees the bus.** Refresh the student's Overview: bus, pickup time and driver now appear.
7. **Administrator adds a bus.** Buses, then Add bus. It appears on the student's Available buses page.
8. **Announcement.** Publish one as a Delay for route R04. The student sees it; a driver on another route does not.
9. **Driver.** Log in as `driver@uol.example` to show the assigned bus, route and students per stop.
10. **Reports.** Back as administrator, open Reports and download a CSV.

## Likely questions

- **How do you stop a student opening admin pages?** Every API endpoint checks the role in the signed token. Open `/admin` as a student and you are sent back; call the API directly and it answers 403.
- **What if two administrators approve the last seat together?** The bus row is locked in a transaction, so the second approval is refused as full (`transport/services.py`).
- **Why is there no route column on a request?** The stop already belongs to a route. Storing it twice could let them disagree.
- **Why no live tracking?** The buses have no GPS source. The proposal plans it as a later version.
- **Is the data real?** Routes, stops, fares and times are from the 2025 UOL list. People, buses, number plates and announcements are fictional.

To start again with fresh demo data:

```powershell
.venv\Scripts\python manage.py flush
.venv\Scripts\python manage.py seed_demo
```

`flush` deletes everything in the database, so use it only on a demo machine.
