/* =========================================================
   NIYD SRMS — demo data store, grading engine & shared helpers
   Data persists in localStorage so every page stays in sync.
   ========================================================= */
(function () {
  "use strict";

  const DB_KEY = "niyd_srms_db_v1";
  const SESSION_KEY = "niyd_srms_session";
  const SCALE_KEY = "niyd_srms_scale_v1";

  const INSTITUTE = {
    name: "National Institute of Youth Development",
    short: "NIYD",
    portal: "Student Result Management System",
    address: "Savar, Dhaka 1344, Bangladesh",
    email: "examcell@niyd.edu.bd",
    phone: "+880 2-7789-1200",
    term: "Fall 2026"
  };

  const DEPARTMENTS = {
    CSE: { name: "Computer Science & Engineering", short: "CSE", color: "#4f46e5" },
    EEE: { name: "Electrical & Electronic Engineering", short: "EEE", color: "#06b6d4" },
    BBA: { name: "Business Administration", short: "BBA", color: "#f59e0b" }
  };

  const DEFAULT_SCALE = [
    { grade: "A+", min: 80, point: 4.0 },
    { grade: "A", min: 75, point: 3.75 },
    { grade: "A-", min: 70, point: 3.5 },
    { grade: "B+", min: 65, point: 3.25 },
    { grade: "B", min: 60, point: 3.0 },
    { grade: "B-", min: 55, point: 2.75 },
    { grade: "C+", min: 50, point: 2.5 },
    { grade: "C", min: 45, point: 2.25 },
    { grade: "D", min: 40, point: 2.0 },
    { grade: "F", min: 0, point: 0.0 }
  ];

  const ASSESSMENT_TEMPLATES = {
    theory: [
      { title: "Midterm Exam", type: "Exam", weight: 30 },
      { title: "Final Exam", type: "Exam", weight: 50 },
      { title: "Quiz", type: "Quiz", weight: 10 },
      { title: "Assignment", type: "Assignment", weight: 10 }
    ],
    lab: [
      { title: "Lab Performance", type: "Lab", weight: 40 },
      { title: "Lab Report", type: "Assignment", weight: 30 },
      { title: "Viva", type: "Exam", weight: 20 },
      { title: "Lab Attendance", type: "Attendance", weight: 10 }
    ]
  };

  const SUBJECT_DEFS = [
    { code: "CSE-301", name: "Design & Analysis of Algorithms", department: "CSE", semester: 3, credits: 3, instructorId: "INS001", kind: "theory" },
    { code: "CSE-302", name: "Database Management Systems", department: "CSE", semester: 3, credits: 3, instructorId: "INS001", kind: "theory" },
    { code: "CSE-303", name: "Operating Systems", department: "CSE", semester: 3, credits: 3, instructorId: "INS001", kind: "theory" },
    { code: "CSE-304", name: "Database Systems Lab", department: "CSE", semester: 3, credits: 2, instructorId: "INS001", kind: "lab" },
    { code: "EEE-301", name: "Power Systems", department: "EEE", semester: 3, credits: 3, instructorId: "INS002", kind: "theory" },
    { code: "EEE-302", name: "Digital Electronics", department: "EEE", semester: 3, credits: 3, instructorId: "INS002", kind: "theory" },
    { code: "EEE-303", name: "Electronics Lab", department: "EEE", semester: 3, credits: 2, instructorId: "INS002", kind: "lab" },
    { code: "BBA-301", name: "Financial Management", department: "BBA", semester: 3, credits: 3, instructorId: "INS003", kind: "theory" },
    { code: "BBA-302", name: "Marketing Management", department: "BBA", semester: 3, credits: 3, instructorId: "INS003", kind: "theory" },
    { code: "BBA-303", name: "Human Resource Management", department: "BBA", semester: 3, credits: 3, instructorId: "INS003", kind: "theory" }
  ];

  const SEED_STUDENTS = [
    { id: "STU001", name: "Aarav Sharma", email: "aarav.sharma@niyd.edu.bd", department: "CSE", semester: 3, attendance: 94, phone: "+880 1711-000101", session: "2024-25" },
    { id: "STU002", name: "Nusrat Jahan", email: "nusrat.jahan@niyd.edu.bd", department: "CSE", semester: 3, attendance: 88, phone: "+880 1711-000102", session: "2024-25" },
    { id: "STU003", name: "Rahim Uddin", email: "rahim.uddin@niyd.edu.bd", department: "EEE", semester: 3, attendance: 82, phone: "+880 1711-000103", session: "2024-25" },
    { id: "STU004", name: "Fatima Noor", email: "fatima.noor@niyd.edu.bd", department: "BBA", semester: 3, attendance: 91, phone: "+880 1711-000104", session: "2024-25" },
    { id: "STU005", name: "Tanvir Ahmed", email: "tanvir.ahmed@niyd.edu.bd", department: "CSE", semester: 3, attendance: 76, phone: "+880 1711-000105", session: "2024-25" },
    { id: "STU006", name: "Mehedi Hasan", email: "mehedi.hasan@niyd.edu.bd", department: "BBA", semester: 3, attendance: 85, phone: "+880 1711-000106", session: "2024-25" },
    { id: "STU007", name: "Sadia Islam", email: "sadia.islam@niyd.edu.bd", department: "EEE", semester: 3, attendance: 89, phone: "+880 1711-000107", session: "2024-25" },
    { id: "STU008", name: "Rafi Chowdhury", email: "rafi.chowdhury@niyd.edu.bd", department: "CSE", semester: 3, attendance: 68, phone: "+880 1711-000108", session: "2024-25" }
  ];

  const SEED_INSTRUCTORS = [
    { id: "INS001", name: "Dr. Farhana Rahman", email: "farhana.rahman@niyd.edu.bd", department: "CSE", designation: "Associate Professor", phone: "+880 1711-200101" },
    { id: "INS002", name: "Md. Kamrul Hasan", email: "kamrul.hasan@niyd.edu.bd", department: "EEE", designation: "Assistant Professor", phone: "+880 1711-200102" },
    { id: "INS003", name: "Shahnaz Akter", email: "shahnaz.akter@niyd.edu.bd", department: "BBA", designation: "Lecturer", phone: "+880 1711-200103" }
  ];

  const SEED_EXAMS = [
    { id: "EX001", subjectCode: "CSE-301", date: "2026-12-06", time: "10:00 AM", hall: "Hall A", invigilator: "INS001" },
    { id: "EX002", subjectCode: "CSE-302", date: "2026-12-08", time: "10:00 AM", hall: "Hall A", invigilator: "INS001" },
    { id: "EX003", subjectCode: "CSE-303", date: "2026-12-10", time: "10:00 AM", hall: "Hall B", invigilator: "INS001" },
    { id: "EX004", subjectCode: "CSE-304", date: "2026-12-12", time: "10:00 AM", hall: "Lab 2", invigilator: "INS001" },
    { id: "EX005", subjectCode: "EEE-301", date: "2026-12-07", time: "10:00 AM", hall: "Hall C", invigilator: "INS002" },
    { id: "EX006", subjectCode: "EEE-302", date: "2026-12-09", time: "10:00 AM", hall: "Hall C", invigilator: "INS002" },
    { id: "EX007", subjectCode: "EEE-303", date: "2026-12-13", time: "02:00 PM", hall: "Lab 1", invigilator: "INS002" },
    { id: "EX008", subjectCode: "BBA-301", date: "2026-12-06", time: "02:00 PM", hall: "Hall D", invigilator: "INS003" },
    { id: "EX009", subjectCode: "BBA-302", date: "2026-12-08", time: "02:00 PM", hall: "Hall D", invigilator: "INS003" },
    { id: "EX010", subjectCode: "BBA-303", date: "2026-12-10", time: "02:00 PM", hall: "Hall D", invigilator: "INS003" }
  ];

  const SEED_FEEDBACK = [
    { id: "FB001", studentId: "STU001", instructorId: "INS001", subjectCode: "CSE-301", message: "Strong grasp of algorithm design. Keep practising complexity analysis before the final exam.", date: "2026-11-18" },
    { id: "FB002", studentId: "STU002", instructorId: "INS001", subjectCode: "CSE-302", message: "Excellent normalisation work in the lab. Try to participate more in class discussions.", date: "2026-11-20" },
    { id: "FB003", studentId: "STU005", instructorId: "INS001", subjectCode: "CSE-302", message: "Attendance in lab sessions needs improvement. Please meet me during office hours this week.", date: "2026-11-22" }
  ];

  /* ---------- Seed ---------- */
  function seed() {
    if (localStorage.getItem(DB_KEY)) return;

    const students = SEED_STUDENTS.map(function (s) { return Object.assign({}, s); });
    const subjects = SUBJECT_DEFS.map(function (def, si) {
      const assessments = ASSESSMENT_TEMPLATES[def.kind].map(function (a, ai) {
        return { id: def.code + "-A" + (ai + 1), title: a.title, type: a.type, weight: a.weight };
      });
      const marks = {};
      students.forEach(function (student, sti) {
        if (student.department !== def.department) return;
        const stNum = Number(student.id.replace(/\D/g, "")) || 1;
        marks[student.id] = {};
        assessments.forEach(function (assessment, ai) {
          let score = 42 + ((si * 13 + sti * 19 + ai * 23 + stNum * 7) % 54);
          if (student.id === "STU008" && def.code === "CSE-303") {
            score = [35, 30, 25, 40][ai] || score;
          }
          marks[student.id][assessment.id] = score;
        });
      });
      return {
        code: def.code,
        name: def.name,
        department: def.department,
        semester: def.semester,
        credits: def.credits,
        instructorId: def.instructorId,
        assessments: assessments,
        marks: marks
      };
    });

    localStorage.setItem(DB_KEY, JSON.stringify({
      students: students,
      instructors: SEED_INSTRUCTORS.slice(),
      subjects: subjects,
      exams: SEED_EXAMS.slice(),
      feedback: SEED_FEEDBACK.slice()
    }));
  }

  /* ---------- Storage ---------- */
  function getDB() {
    seed();
    try {
      return JSON.parse(localStorage.getItem(DB_KEY));
    } catch (err) {
      return { students: [], instructors: [], subjects: [], exams: [], feedback: [] };
    }
  }

  function saveDB(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  /* ---------- Grading scale ---------- */
  function getScale() {
    try {
      const raw = localStorage.getItem(SCALE_KEY);
      if (!raw) return DEFAULT_SCALE.map(function (g) { return Object.assign({}, g); });
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || !parsed.length) throw new Error("bad scale");
      return parsed;
    } catch (err) {
      return DEFAULT_SCALE.map(function (g) { return Object.assign({}, g); });
    }
  }

  function saveScale(scale) {
    localStorage.setItem(SCALE_KEY, JSON.stringify(scale));
  }

  function resetScale() {
    localStorage.removeItem(SCALE_KEY);
  }

  function gradeFor(percent, scale) {
    const list = (scale || getScale()).slice().sort(function (a, b) { return b.min - a.min; });
    for (let i = 0; i < list.length; i++) {
      if (percent >= Number(list[i].min)) {
        return { grade: list[i].grade, point: Number(list[i].point), min: Number(list[i].min) };
      }
    }
    return { grade: "F", point: 0, min: 0 };
  }

  function gradeClass(point) {
    if (point >= 3.75) return "grade-a";
    if (point >= 3.0) return "grade-b";
    if (point >= 2.0) return "grade-c";
    if (point > 0) return "grade-d";
    return "grade-f";
  }

  /* ---------- Result computation ---------- */
  function subjectPercent(subject, studentId) {
    if (!subject || !subject.marks) return 0;
    const marks = subject.marks[studentId] || {};
    let weighted = 0;
    let totalWeight = 0;
    subject.assessments.forEach(function (a) {
      const raw = marks[a.id];
      if (raw === undefined || raw === null || raw === "") return;
      const score = Number(raw);
      if (!Number.isFinite(score)) return;
      weighted += Math.max(0, Math.min(100, score)) * Number(a.weight);
      totalWeight += Number(a.weight);
    });
    return totalWeight ? weighted / totalWeight : 0;
  }

  function subjectResult(subject, studentId, scale) {
    const percent = subjectPercent(subject, studentId);
    const g = gradeFor(percent, scale);
    return { percent: percent, grade: g.grade, point: g.point };
  }

  function studentSummary(student, dbArg) {
    const db = dbArg || getDB();
    const scale = getScale();
    const subjects = db.subjects.filter(function (s) {
      return s.department === student.department && Number(s.semester) === Number(student.semester);
    });
    const rows = subjects.map(function (subject) {
      const r = subjectResult(subject, student.id, scale);
      return { subject: subject, percent: r.percent, grade: r.grade, point: r.point };
    });
    const credits = rows.reduce(function (sum, r) { return sum + Number(r.subject.credits); }, 0);
    const points = rows.reduce(function (sum, r) { return sum + r.point * Number(r.subject.credits); }, 0);
    const avgPercent = rows.length ? rows.reduce(function (sum, r) { return sum + r.percent; }, 0) / rows.length : 0;
    return {
      rows: rows,
      subjects: subjects,
      credits: credits,
      gpa: credits ? points / credits : 0,
      avgPercent: avgPercent,
      failed: rows.filter(function (r) { return r.point === 0; }).length
    };
  }

  function classStudents(db, department, semester) {
    return db.students.filter(function (s) {
      return s.department === department && Number(s.semester) === Number(semester);
    });
  }

  function rankClass(db, department, semester) {
    const list = classStudents(db, department, semester).map(function (student) {
      const summary = studentSummary(student, db);
      return { student: student, summary: summary, gpa: summary.gpa };
    });
    list.sort(function (a, b) {
      return b.gpa - a.gpa || b.summary.avgPercent - a.summary.avgPercent || a.student.name.localeCompare(b.student.name);
    });
    list.forEach(function (row, index) { row.rank = index + 1; });
    return list;
  }

  function getStudent(id, dbArg) {
    const db = dbArg || getDB();
    const needle = String(id || "").trim().toLowerCase();
    return db.students.find(function (s) { return s.id.toLowerCase() === needle; }) || null;
  }

  function getInstructor(id, dbArg) {
    const db = dbArg || getDB();
    const needle = String(id || "").trim().toLowerCase();
    return db.instructors.find(function (s) { return s.id.toLowerCase() === needle; }) || null;
  }

  function getSubject(code, dbArg) {
    const db = dbArg || getDB();
    return db.subjects.find(function (s) { return s.code === code; }) || null;
  }

  function examsFor(student, dbArg) {
    const db = dbArg || getDB();
    const codes = db.subjects
      .filter(function (s) { return s.department === student.department && Number(s.semester) === Number(student.semester); })
      .map(function (s) { return s.code; });
    return db.exams
      .filter(function (e) { return codes.indexOf(e.subjectCode) !== -1; })
      .sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
  }

  /* ---------- Session ---------- */
  function setSession(session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY));
    } catch (err) {
      return null;
    }
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  function requireRole(role) {
    const session = getSession();
    if (!session || session.role !== role) {
      location.replace("login.html");
      return null;
    }
    return session;
  }

  /* ---------- Small utilities ---------- */
  function esc(value) {
    return String(value === undefined || value === null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function initials(name) {
    const parts = String(name || "?").trim().split(/\s+/).slice(0, 2);
    return parts.map(function (p) { return p.charAt(0); }).join("").toUpperCase() || "?";
  }

  function fmt(number, digits) {
    return Number(number || 0).toFixed(digits === undefined ? 2 : digits);
  }

  function formatDate(iso) {
    const date = new Date(String(iso) + "T00:00:00");
    if (isNaN(date.getTime())) return iso;
    return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }

  function uid(prefix) {
    return prefix + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 90 + 10);
  }

  function nextId(list, prefix, pad) {
    const max = list.reduce(function (m, item) {
      const n = parseInt(String(item.id).replace(/\D/g, ""), 10);
      return Number.isFinite(n) ? Math.max(m, n) : m;
    }, 0);
    return prefix + String(max + 1).padStart(pad || 3, "0");
  }

  function resetDemo() {
    localStorage.removeItem(DB_KEY);
    seed();
  }

  window.SRMS = {
    INSTITUTE: INSTITUTE,
    DEPARTMENTS: DEPARTMENTS,
    ASSESSMENT_TEMPLATES: ASSESSMENT_TEMPLATES,
    DEFAULT_SCALE: DEFAULT_SCALE,
    getDB: getDB,
    saveDB: saveDB,
    getScale: getScale,
    saveScale: saveScale,
    resetScale: resetScale,
    gradeFor: gradeFor,
    gradeClass: gradeClass,
    subjectPercent: subjectPercent,
    subjectResult: subjectResult,
    studentSummary: studentSummary,
    classStudents: classStudents,
    rankClass: rankClass,
    getStudent: getStudent,
    getInstructor: getInstructor,
    getSubject: getSubject,
    examsFor: examsFor,
    setSession: setSession,
    getSession: getSession,
    clearSession: clearSession,
    requireRole: requireRole,
    esc: esc,
    initials: initials,
    fmt: fmt,
    formatDate: formatDate,
    uid: uid,
    nextId: nextId,
    resetDemo: resetDemo
  };

  seed();
})();
