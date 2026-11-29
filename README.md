# NIYD Student Result Management System

A complete, responsive front-end for the **Student Result Management System** of the
**National Institute of Youth Development (NIYD)**. It covers the full result cycle —
marks entry, weighted grading, GPA/ranking, report generation, exam scheduling and
performance analytics — across three role-based portals.

Built with **HTML5, CSS3, Bootstrap 5, vanilla JavaScript and Chart.js**. No build step,
no backend: demo data is seeded into `localStorage` so every page stays in sync.

---

## Demo credentials

| Role | ID / username | Password |
| --- | --- | --- |
| Student | `STU001` | `student123` |
| Instructor | `INS001` | `teacher123` |
| Administrator | `admin` | `admin123` |

Other seeded students: `STU002`–`STU008`. Other instructors: `INS002`, `INS003`.

---

## Running the site

The pages use relative paths and CDN assets, so either of these works:

```bash
# 1. Simplest — open the landing page directly
start index.html

# 2. Or serve the folder locally (recommended)
npx serve .
# then visit http://localhost:3000
```

Sign in from `login.html`, or use a direct portal link:

- `login.html` — student
- `login.html?role=instructor` — instructor
- `login.html?role=admin` — administrator

---

## Portals

### Administrator (`admin-dashboard.html`)
- **Overview** — enrolment counts, overall pass rate, department performance bar chart,
  grade-distribution doughnut, recent students.
- **User accounts** — student/instructor tabs, search and department filter, add account
  modal with auto-generated IDs, view full academic record, delete accounts.
- **Report centre** — student-wise, class-wise, subject-wise and overall reports, each
  with summary KPIs, tables, a chart, CSV export and print.
- **Grading scale** — editable minimum marks and grade points, validation, reset to default;
  changes immediately affect GPA, marksheets and reports.
- **Assessments** — per-subject assessment weightage editor with live share bars, a
  total-100% check, one-click normalise and save; recalculates GPA and all reports.
- **Exam schedule** — add/remove exams with date, time, hall and invigilator.

### Instructor (`instructor-dashboard.html`)
- **Overview** — subjects, student count, class average, marks recorded, charts,
  recent feedback, quick actions.
- **Enter marks** — pick a subject and assessment, enter scores out of 100 with live
  weighted-total and grade preview, then save (persisted to `localStorage`).
- **My classes** — per-subject class average, pass rate and shortcuts to marks/reports.
- **Student reports** — individual printable marksheet with assessment breakdown,
  totals, grade, feedback and CSV export.
- **Feedback** — send and delete feedback visible to the selected student.

### Student (`student-dashboard.html`)
- **Overview** — semester GPA, credits, attendance ring, class rank, subject bar chart,
  upcoming exams.
- **My results** — full marksheet with weighted percentages, letter grades, grade points,
  assessment-breakdown modal, CSV export and print.
- **Class report** — class ranking with your row highlighted and a grade-distribution
  doughnut; export the class report.
- **Exam schedule** — dates, times, halls, invigilators and countdown status.
- **Profile** — account details plus instructor feedback.

---

## Grading model

Each assessment score is weighted, then mapped to a letter grade and grade point.
Semester GPA is the credit-weighted average of subject grade points.

| Grade | Minimum marks | Grade point |
| --- | --- | --- |
| A+ | 80 | 4.00 |
| A | 75 | 3.75 |
| A- | 70 | 3.50 |
| B+ | 65 | 3.25 |
| B | 60 | 3.00 |
| B- | 55 | 2.75 |
| C+ | 50 | 2.50 |
| C | 45 | 2.25 |
| D | 40 | 2.00 |
| F | below 40 | 0.00 |

Assessment templates:

- **Theory** — Midterm 30%, Final 50%, Quiz 10%, Assignment 10%
- **Lab** — Lab Performance 40%, Lab Report 30%, Viva 20%, Lab Attendance 10%

The grading scale is editable in the admin console; weightages are defined per subject
in `assets/js/data.js`.

---

## Project structure

```
srms/
├── index.html                    # landing page
├── login.html                    # role-based login
├── student-dashboard.html
├── instructor-dashboard.html
├── admin-dashboard.html
└── assets/
    ├── css/style.css             # theme, layout, components, responsive & print styles
    └── js/
        ├── data.js               # seed data, storage, grading engine, helpers
        ├── ui.js                 # toasts, CSV export, Chart.js wrapper, layout/pane logic
        ├── site.js               # landing page interactions
        ├── login.js              # authentication + role redirects
        ├── student.js
        ├── instructor.js
        └── admin.js
```

---

## Data & persistence

- `niyd_srms_db_v1` — students, instructors, subjects/assessments/marks, exams, feedback
- `niyd_srms_scale_v1` — custom grading scale (absent = default scale)
- `niyd_srms_session` — signed-in role and user

Data is seeded automatically on first load. To restore the original sample records,
use **Admin → Overview → Reset demo data**, or clear the site's `localStorage`.

Because this is a static demo, authentication is client-side only and passwords are
fixed demo values — it is **not** intended for production use without a real backend.

---

## Accessibility & responsiveness

- Mobile-first breakpoints; collapsible sidebar with backdrop below 992px.
- Keyboard-dismissible sidebar, focus styles on form controls, ARIA labels on icon buttons.
- Respects `prefers-reduced-motion`; print stylesheet hides navigation and charts and
  optimises marksheets for A4 printing.
