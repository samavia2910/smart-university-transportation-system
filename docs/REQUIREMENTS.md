# Requirements

Based on the project proposal and presentation, with the 2025 UOL "Transport - Point Timings List" as the source of routes, stops, fares and times.

## Proposal objectives and where they are met

| Objective | In the system |
|---|---|
| User-friendly website | Responsive React site with a dashboard for each role |
| Routes, schedules, pickup points | Routes and Schedules pages; stop search on the home page |
| Online registration and requests | Register page, Request transport, My requests |
| Administrators manage records | Admin dashboard: students, drivers, buses, routes, stops, schedules |
| Announcements | By audience and route, with delay and schedule-change categories |
| Secure MySQL storage | MySQL 8 through Django, hashed passwords, role permissions |
| Less manual work | Approvals assign seats and check capacity; fees and reports are generated |

## Decisions where the documents differ or are silent

| Topic | Decision |
|---|---|
| Backend | The proposal's technology table says Node.js, but its introduction, problem statement and methodology say Python Django. Django is used. **Correct the table before submitting the report.** |
| Bus tracking | The feature list mentions live location and arrival estimates; the literature review leaves tracking devices for later. The system shows a route map and timetabled stop times, labelled as such. |
| Fees | The proposal lists fee records, so amounts and payment status are kept. No online payment. |
| Fare period | The stop list says only "Fare (Rs.)". The system treats it as monthly. **Confirm with the transport office.** |
| Route names | The list numbers routes without naming them. Names were written from the areas each route serves. |
| Campus arrival | Not on the list. The demo data assumes 7:45 am. |

## Corrections made when copying the stop list

| Route | Printed | Entered | Reason |
|---|---|---|---|
| 6, stop 12 (Askari III) | 7:42 am | 6:42 am | Falls between 6:45 and 6:40 |
| Sharaqpur, stop 1 | "reh" | AlJalil Garden | Named after its printed area |
| 12, stop 3 (McDonald) | unclear | 6:59 am | Scan is faint; between 7:05 and 6:55 |
| Several | "Backery", "Caks & Backs" | Bakery, Cakes & Bakes | Spelling |

Check these against the original too: route 11 lists a stop called "Weekends" (Rs. 3,660, 6:40 am), and route 14 lists Mohafiz Town at 7:00 am and Rs. 2,360, out of step with its neighbours. Both were entered as printed. Route 15's last stop prints a 5:40 pm evening time where every other stop has 5:15 pm; 5:15 pm is used.
