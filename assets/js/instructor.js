/* =========================================================
   NIYD SRMS — instructor dashboard
   ========================================================= */
(function () {
  "use strict";

  const session = window.SRMS.requireRole("instructor");
  if (!session) return;

  const db = window.SRMS.getDB();
  const instructor = window.SRMS.getInstructor(session.id, db);
  if (!instructor) {
    window.SRMS.clearSession();
    location.replace("login.html");
    return;
  }

  const esc = window.SRMS.esc;
  const fmt = window.SRMS.fmt;
  const gradeClass = window.SRMS.gradeClass;
  const department = window.SRMS.DEPARTMENTS[instructor.department] || { name: instructor.department, short: instructor.department };
  const mySubjects = db.subjects.filter(function (s) { return s.instructorId === instructor.id; });

  let overviewDirty = false;
  let layout;

  function studentsFor(subject) {
    return db.students.filter(function (s) {
      return s.department === subject.department && Number(s.semester) === Number(subject.semester);
    });
  }

  function uniqueStudents() {
    const map = {};
    mySubjects.forEach(function (subject) {
      studentsFor(subject).forEach(function (student) { map[student.id] = student; });
    });
    return Object.keys(map).map(function (id) { return map[id]; });
  }

  function subjectAverage(subject) {
    const students = studentsFor(subject);
    if (!students.length) return 0;
    const total = students.reduce(function (sum, student) {
      return sum + window.SRMS.subjectPercent(subject, student.id);
    }, 0);
    return total / students.length;
  }

  function marksRecorded() {
    let count = 0;
    mySubjects.forEach(function (subject) {
      studentsFor(subject).forEach(function (student) {
        const marks = subject.marks[student.id] || {};
        subject.assessments.forEach(function (a) {
          if (marks[a.id] !== undefined && marks[a.id] !== null && marks[a.id] !== "") count++;
        });
      });
    });
    return count;
  }

  /* ---------- Header ---------- */
  document.getElementById("welcomeName").textContent = instructor.name;
  document.getElementById("chipId").textContent = instructor.id;
  document.getElementById("chipDept").textContent = instructor.department;
  document.getElementById("chipDesignation").textContent = instructor.designation;
  document.getElementById("jsUserId").textContent = instructor.id;
  document.querySelectorAll(".js-avatar").forEach(function (el) { el.textContent = window.SRMS.initials(instructor.name); });
  document.querySelectorAll(".js-user-name").forEach(function (el) { el.textContent = instructor.name; });
  document.getElementById("classCountOrb").textContent = mySubjects.length;

  /* ---------- Overview ---------- */
  function renderOverviewStats() {
    const students = uniqueStudents();
    const averages = mySubjects.map(subjectAverage);
    const overall = averages.length ? averages.reduce(function (a, b) { return a + b; }, 0) / averages.length : 0;

    document.getElementById("statSubjects").textContent = mySubjects.length;
    document.getElementById("statStudents").textContent = students.length;
    document.getElementById("statAverage").textContent = overall.toFixed(1) + "%";
    document.getElementById("statMarks").textContent = marksRecorded();
  }

  function gradeDistribution() {
    const counts = {};
    mySubjects.forEach(function (subject) {
      studentsFor(subject).forEach(function (student) {
        const percent = window.SRMS.subjectPercent(subject, student.id);
        const grade = window.SRMS.gradeFor(percent).grade;
        counts[grade] = (counts[grade] || 0) + 1;
      });
    });
    return counts;
  }

  function renderOverviewCharts() {
    const palette = {
      "A+": "#10b981", "A": "#34d399", "A-": "#4f46e5",
      "B+": "#6366f1", "B": "#818cf8", "B-": "#f59e0b",
      "C+": "#fbbf24", "C": "#f97316", "D": "#fb7185", "F": "#e11d48"
    };

    window.SRMSUI.makeChart("instructorSubjectChart", {
      type: "bar",
      data: {
        labels: mySubjects.map(function (s) { return s.code; }),
        datasets: [{
          label: "Class average",
          data: mySubjects.map(function (s) { return Number(subjectAverage(s).toFixed(1)); }),
          backgroundColor: "#4f46e5",
          borderRadius: 7,
          maxBarThickness: 44
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: function (items) {
                const subject = mySubjects[items[0].dataIndex];
                return subject ? subject.name : items[0].label;
              },
              label: function (item) { return " Class average: " + item.parsed.y + "%"; }
            }
          }
        },
        scales: {
          y: { beginAtZero: true, max: 100, ticks: { callback: function (v) { return v + "%"; }, stepSize: 25 }, grid: { color: "#eef2f7" } },
          x: { grid: { display: false }, ticks: { font: { size: 10 } } }
        }
      }
    });

    const counts = gradeDistribution();
    const order = window.SRMS.getScale().slice().sort(function (a, b) { return b.min - a.min; }).map(function (g) { return g.grade; });
    const labels = order.filter(function (g) { return counts[g]; });

    window.SRMSUI.makeChart("instructorGradeChart", {
      type: "doughnut",
      data: {
        labels: labels,
        datasets: [{
          data: labels.map(function (g) { return counts[g]; }),
          backgroundColor: labels.map(function (g) { return palette[g] || "#94a3b8"; }),
          borderWidth: 2,
          borderColor: "#fff",
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "62%",
        plugins: {
          legend: { position: "bottom" },
          tooltip: { callbacks: { label: function (item) { return " " + item.label + ": " + item.parsed + " results"; } } }
        }
      }
    });
  }

  function renderRecentFeedback() {
    const list = db.feedback
      .filter(function (f) { return f.instructorId === instructor.id; })
      .sort(function (a, b) { return new Date(b.date) - new Date(a.date); })
      .slice(0, 3);
    const box = document.getElementById("recentFeedback");
    box.innerHTML = list.length
      ? list.map(function (f) {
          const student = window.SRMS.getStudent(f.studentId, db);
          return (
            '<div class="feedback-item">' +
              '<span class="avatar-initials avatar-sm">' + esc(window.SRMS.initials(student ? student.name : "ST")) + "</span>" +
              '<div class="fb-body">' +
                '<div class="d-flex flex-wrap justify-content-between gap-1">' +
                  '<strong style="font-size:.82rem;color:var(--srms-ink)">' + esc(student ? student.name : "Student") + "</strong>" +
                  '<span class="fb-meta">' + window.SRMS.formatDate(f.date) + "</span>" +
                "</div>" +
                '<div class="fb-meta">' + esc(f.subjectCode) + "</div>" +
                '<p class="fb-text">' + esc(f.message) + "</p>" +
              "</div>" +
            "</div>"
          );
        }).join("")
      : '<div class="empty-state py-4"><i class="bi bi-chat-square"></i><p>You have not shared any feedback yet.</p></div>';
  }

  function updateOverview() {
    renderOverviewStats();
    renderRecentFeedback();
    if (!document.getElementById("pane-overview").hidden) {
      renderOverviewCharts();
      overviewDirty = false;
    } else {
      overviewDirty = true;
    }
  }

  /* ---------- Marks entry ---------- */
  const marksSubject = document.getElementById("marksSubject");
  const marksAssessment = document.getElementById("marksAssessment");
  const marksBody = document.getElementById("marksBody");
  const marksMeta = document.getElementById("marksMeta");
  const marksCount = document.getElementById("marksCount");
  const marksWeightBadge = document.getElementById("marksWeightBadge");

  marksSubject.innerHTML = mySubjects.map(function (s) {
    return '<option value="' + esc(s.code) + '">' + esc(s.code) + " · " + esc(s.name) + "</option>";
  }).join("");

  function currentSubject() {
    return window.SRMS.getSubject(marksSubject.value, db);
  }

  function currentAssessment(subject) {
    return subject ? subject.assessments.find(function (a) { return a.id === marksAssessment.value; }) : null;
  }

  function populateAssessments() {
    const subject = currentSubject();
    if (!subject) return;
    marksAssessment.innerHTML = subject.assessments.map(function (a) {
      return '<option value="' + esc(a.id) + '">' + esc(a.title) + " (" + a.weight + "%)</option>";
    }).join("");
    syncMarksMeta();
    renderMarksTable();
  }

  function syncMarksMeta() {
    const subject = currentSubject();
    const assessment = currentAssessment(subject);
    if (!subject) return;
    marksMeta.textContent = subject.name + " · " + subject.department + " semester " + subject.semester + " · " + subject.credits + " credits";
    marksCount.textContent = studentsFor(subject).length + " students";
    marksWeightBadge.innerHTML = '<i class="bi bi-percent"></i> ' + (assessment ? assessment.title + " · " + assessment.weight + "%" : "Weight");
  }

  function previewPercent(subject, studentId, assessmentId, rawValue) {
    const marks = Object.assign({}, subject.marks[studentId] || {});
    if (rawValue === "" || rawValue === null) {
      delete marks[assessmentId];
    } else {
      marks[assessmentId] = Number(rawValue);
    }
    const temp = Object.assign({}, subject, {
      marks: Object.assign({}, subject.marks, { [studentId]: marks })
    });
    return window.SRMS.subjectPercent(temp, studentId);
  }

  function updateRowPreview(studentId, assessmentId, rawValue) {
    const subject = currentSubject();
    if (!subject) return;
    const totalCell = marksBody.querySelector('[data-total="' + studentId + '"]');
    const gradeCell = marksBody.querySelector('[data-grade="' + studentId + '"]');
    if (!totalCell || !gradeCell) return;
    const percent = previewPercent(subject, studentId, assessmentId, rawValue);
    const grade = window.SRMS.gradeFor(percent);
    totalCell.textContent = percent.toFixed(1) + "%";
    gradeCell.innerHTML = '<span class="grade-badge ' + gradeClass(grade.point) + '">' + esc(grade.grade) + "</span>";
  }

  function renderMarksTable() {
    const subject = currentSubject();
    const assessment = currentAssessment(subject);
    if (!subject || !assessment) return;
    const students = studentsFor(subject);
    marksBody.innerHTML = students.map(function (student) {
      const marks = subject.marks[student.id] || {};
      const raw = marks[assessment.id];
      const has = raw !== undefined && raw !== null && raw !== "";
      const percent = window.SRMS.subjectPercent(subject, student.id);
      const grade = window.SRMS.gradeFor(percent);
      const lowAttendance = Number(student.attendance) < 75;
      return (
        "<tr>" +
          '<td><div class="d-flex align-items-center gap-2">' +
            '<span class="avatar-initials avatar-sm">' + esc(window.SRMS.initials(student.name)) + "</span>" +
            "<div>" +
              '<div class="fw-semibold" style="color:var(--srms-ink);font-size:.82rem">' + esc(student.name) + "</div>" +
              '<div style="font-size:.68rem;color:var(--srms-muted)">' + esc(student.id) + "</div>" +
            "</div>" +
          "</div></td>" +
          "<td>" + (lowAttendance ? '<span class="pill pill-warn">' : '<span class="pill pill-success">') + student.attendance + "%</span></td>" +
          '<td><input type="number" class="form-control form-control-sm score-input" min="0" max="100" step="0.5" value="' + (has ? raw : "") + '" data-student="' + esc(student.id) + '" aria-label="Score for ' + esc(student.name) + '"></td>' +
          '<td class="fw-semibold" data-total="' + esc(student.id) + '">' + percent.toFixed(1) + "%</td>" +
          '<td data-grade="' + esc(student.id) + '"><span class="grade-badge ' + gradeClass(grade.point) + '">' + esc(grade.grade) + "</span></td>" +
        "</tr>"
      );
    }).join("");
  }

  marksSubject.addEventListener("change", populateAssessments);
  marksAssessment.addEventListener("change", function () {
    syncMarksMeta();
    renderMarksTable();
  });

  marksBody.addEventListener("input", function (e) {
    const input = e.target.closest(".score-input");
    if (!input) return;
    const value = input.value;
    const numeric = Number(value);
    const invalid = value !== "" && (!Number.isFinite(numeric) || numeric < 0 || numeric > 100);
    input.classList.toggle("is-invalid", invalid);
    const subject = currentSubject();
    const assessment = currentAssessment(subject);
    if (!subject || !assessment) return;
    updateRowPreview(input.getAttribute("data-student"), assessment.id, invalid ? "" : value);
  });

  document.getElementById("saveMarks").addEventListener("click", function () {
    const subject = currentSubject();
    const assessment = currentAssessment(subject);
    if (!subject || !assessment) return;

    const inputs = Array.prototype.slice.call(marksBody.querySelectorAll(".score-input"));
    let invalid = false;
    inputs.forEach(function (input) {
      const value = input.value.trim();
      const numeric = Number(value);
      if (value !== "" && (!Number.isFinite(numeric) || numeric < 0 || numeric > 100)) {
        invalid = true;
        input.classList.add("is-invalid");
      }
    });
    if (invalid) {
      window.SRMSUI.toast("Scores must be between 0 and 100.", "danger");
      return;
    }

    subject.marks = subject.marks || {};
    inputs.forEach(function (input) {
      const studentId = input.getAttribute("data-student");
      subject.marks[studentId] = subject.marks[studentId] || {};
      const value = input.value.trim();
      if (value === "") {
        delete subject.marks[studentId][assessment.id];
      } else {
        subject.marks[studentId][assessment.id] = Number(value);
      }
    });

    window.SRMS.saveDB(db);
    window.SRMSUI.toast("Marks saved for " + assessment.title + ".");
    renderMarksTable();
    updateOverview();
  });

  /* ---------- My classes ---------- */
  const classesBody = document.getElementById("classesBody");

  function renderClasses() {
    document.getElementById("classesMeta").textContent = mySubjects.length + " subjects · " + uniqueStudents().length + " students this semester";
    document.getElementById("classesCount").innerHTML = '<i class="bi bi-journal-bookmark"></i> ' + mySubjects.length + " subjects";

    classesBody.innerHTML = mySubjects.map(function (subject) {
      const students = studentsFor(subject);
      const average = subjectAverage(subject);
      const passed = students.filter(function (student) {
        return window.SRMS.gradeFor(window.SRMS.subjectPercent(subject, student.id)).point > 0;
      }).length;
      const passRate = students.length ? (passed / students.length) * 100 : 0;
      return (
        "<tr>" +
          '<td><span class="fw-semibold">' + esc(subject.code) + "</span></td>" +
          "<td>" + esc(subject.name) + '<div class="form-hint">' + subject.credits + " credits · " + subject.assessments.length + " assessments</div></td>" +
          '<td><span class="dept-badge">' + esc(subject.department) + " · Sem " + subject.semester + "</span></td>" +
          "<td>" + students.length + "</td>" +
          '<td class="fw-semibold">' + average.toFixed(1) + "%</td>" +
          '<td><span class="pill ' + (passRate >= 75 ? "pill-success" : "pill-warn") + '">' + passRate.toFixed(0) + "%</span></td>" +
          '<td class="text-end no-print" style="white-space:nowrap">' +
            '<button class="btn btn-soft btn-sm" data-class-action="marks" data-subject="' + esc(subject.code) + '">Marks</button> ' +
            '<button class="btn btn-outline-srms btn-sm" data-class-action="report" data-subject="' + esc(subject.code) + '">Report</button>' +
          "</td>" +
        "</tr>"
      );
    }).join("");
  }

  classesBody.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-class-action]");
    if (!btn) return;
    const code = btn.getAttribute("data-subject");
    if (btn.getAttribute("data-class-action") === "marks") {
      layout.showPane("pane-marks");
      marksSubject.value = code;
      populateAssessments();
    } else {
      layout.showPane("pane-reports");
      reportSubject.value = code;
      populateReportStudents();
      renderReport();
    }
  });

  /* ---------- Student reports ---------- */
  const reportSubject = document.getElementById("reportSubject");
  const reportStudent = document.getElementById("reportStudent");
  const reportArea = document.getElementById("reportArea");
  const printReport = document.getElementById("printReport");
  const exportReport = document.getElementById("exportReport");
  let currentReport = null;

  reportSubject.innerHTML = mySubjects.map(function (s) {
    return '<option value="' + esc(s.code) + '">' + esc(s.code) + " · " + esc(s.name) + "</option>";
  }).join("");

  function populateReportStudents() {
    const subject = window.SRMS.getSubject(reportSubject.value, db);
    if (!subject) return;
    reportStudent.innerHTML = studentsFor(subject).map(function (student) {
      return '<option value="' + esc(student.id) + '">' + esc(student.name) + " (" + esc(student.id) + ")</option>";
    }).join("");
  }

  function renderReport() {
    const subject = window.SRMS.getSubject(reportSubject.value, db);
    const student = window.SRMS.getStudent(reportStudent.value, db);
    if (!subject || !student) {
      currentReport = null;
      printReport.disabled = true;
      exportReport.disabled = true;
      reportArea.innerHTML = '<div class="panel"><div class="empty-state"><i class="bi bi-file-earmark-text"></i><p>Choose a subject and student to build the report.</p></div></div>';
      return;
    }

    const marks = subject.marks[student.id] || {};
    const percent = window.SRMS.subjectPercent(subject, student.id);
    const grade = window.SRMS.gradeFor(percent);
    const feedback = db.feedback.filter(function (f) {
      return f.studentId === student.id && f.subjectCode === subject.code;
    });

    const rows = subject.assessments.map(function (assessment) {
      const raw = marks[assessment.id];
      const has = raw !== undefined && raw !== null && raw !== "";
      const score = has ? Number(raw) : null;
      return (
        "<tr>" +
          "<td>" + esc(assessment.title) + "</td>" +
          '<td><span class="pill pill-muted">' + esc(assessment.type) + "</span></td>" +
          "<td>" + assessment.weight + "%</td>" +
          "<td>" + (has ? score : "—") + "</td>" +
          "<td>" + (has ? ((score * assessment.weight) / 100).toFixed(1) : "—") + "</td>" +
        "</tr>"
      );
    }).join("");

    reportArea.innerHTML =
      '<div class="panel">' +
        '<div class="panel-head">' +
          '<div class="d-flex align-items-center gap-3">' +
            '<span class="avatar-initials avatar-lg">' + esc(window.SRMS.initials(student.name)) + "</span>" +
            "<div>" +
              '<h3 style="font-size:1.05rem">' + esc(student.name) + "</h3>" +
              '<p>' + esc(student.id) + " · " + esc(student.department) + " · Semester " + student.semester + " · Session " + esc(student.session) + "</p>" +
            "</div>" +
          "</div>" +
          '<span class="pill pill-success"><i class="bi bi-check-circle-fill"></i> Published</span>' +
        "</div>" +
        '<div class="panel-body">' +
          '<div class="row g-3 mb-3">' +
            '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Subject</div><div class="v">' + esc(subject.code) + "</div></div></div>" +
            '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Credits</div><div class="v">' + subject.credits + "</div></div></div>" +
            '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Attendance</div><div class="v">' + student.attendance + "%</div></div></div>" +
            '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Instructor</div><div class="v">' + esc(instructor.name) + "</div></div></div>" +
          "</div>" +
          '<div class="table-responsive">' +
            '<table class="table table-srms align-middle">' +
              "<thead><tr><th>Assessment</th><th>Type</th><th>Weight</th><th>Score</th><th>Weighted</th></tr></thead>" +
              "<tbody>" + rows + "</tbody>" +
            "</table>" +
          "</div>" +
          '<div class="row g-3 mt-1">' +
            '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Weighted total</div><div class="v">' + percent.toFixed(1) + "%</div></div></div>" +
            '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Letter grade</div><div class="v"><span class="grade-badge ' + gradeClass(grade.point) + '">' + esc(grade.grade) + "</span></div></div></div>" +
            '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Grade point</div><div class="v">' + grade.point.toFixed(2) + "</div></div></div>" +
            '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Result</div><div class="v">' + (grade.point > 0 ? "Passed" : "Failed") + "</div></div></div>" +
          "</div>" +
          (feedback.length
            ? '<div class="mt-3 p-3" style="background:#f8faff;border:1px solid #eef2f7;border-radius:12px">' +
                '<div style="font-size:.68rem;color:var(--srms-muted);text-transform:uppercase;letter-spacing:.06em;font-weight:600;margin-bottom:.4rem">Instructor feedback</div>' +
                feedback.map(function (f) { return '<p class="mb-1" style="font-size:.82rem;color:#475569">' + esc(f.message) + "</p>"; }).join("") +
              "</div>"
            : "") +
          '<p class="form-hint mt-3 mb-0">Generated on ' + new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) + " · NIYD Examination Cell</p>" +
        "</div>" +
      "</div>";

    currentReport = { subject: subject, student: student, percent: percent, grade: grade, marks: marks };
    printReport.disabled = false;
    exportReport.disabled = false;
  }

  reportSubject.addEventListener("change", function () {
    populateReportStudents();
    renderReport();
  });
  reportStudent.addEventListener("change", renderReport);

  printReport.addEventListener("click", function () { window.print(); });

  exportReport.addEventListener("click", function () {
    if (!currentReport) return;
    const rows = [
      ["Student", currentReport.student.name],
      ["Student ID", currentReport.student.id],
      ["Subject", currentReport.subject.code + " - " + currentReport.subject.name],
      ["Semester", currentReport.student.semester],
      [],
      ["Assessment", "Type", "Weight", "Score", "Weighted"]
    ];
    currentReport.subject.assessments.forEach(function (a) {
      const raw = currentReport.marks[a.id];
      const has = raw !== undefined && raw !== null && raw !== "";
      rows.push([a.title, a.type, a.weight + "%", has ? raw : "-", has ? ((Number(raw) * a.weight) / 100).toFixed(1) : "-"]);
    });
    rows.push([]);
    rows.push(["Weighted total", currentReport.percent.toFixed(1) + "%"]);
    rows.push(["Grade", currentReport.grade.grade]);
    rows.push(["Grade point", currentReport.grade.point.toFixed(2)]);
    window.SRMSUI.downloadCSV("NIYD_" + currentReport.student.id + "_" + currentReport.subject.code + "_report.csv", rows);
    window.SRMSUI.toast("Student report exported as CSV.");
  });

  /* ---------- Feedback ---------- */
  const feedbackSubject = document.getElementById("feedbackSubject");
  const feedbackStudent = document.getElementById("feedbackStudent");
  const feedbackMessage = document.getElementById("feedbackMessage");
  const feedbackList = document.getElementById("feedbackList");

  feedbackSubject.innerHTML = mySubjects.map(function (s) {
    return '<option value="' + esc(s.code) + '">' + esc(s.code) + " · " + esc(s.name) + "</option>";
  }).join("");

  function populateFeedbackStudents() {
    const subject = window.SRMS.getSubject(feedbackSubject.value, db);
    if (!subject) return;
    feedbackStudent.innerHTML = studentsFor(subject).map(function (student) {
      return '<option value="' + esc(student.id) + '">' + esc(student.name) + " (" + esc(student.id) + ")</option>";
    }).join("");
  }

  function renderFeedback() {
    const list = db.feedback
      .filter(function (f) { return f.instructorId === instructor.id; })
      .sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
    document.getElementById("feedbackCount").textContent = list.length;
    feedbackList.innerHTML = list.length
      ? list.map(function (f) {
          const student = window.SRMS.getStudent(f.studentId, db);
          return (
            '<div class="feedback-item">' +
              '<span class="avatar-initials avatar-sm">' + esc(window.SRMS.initials(student ? student.name : "ST")) + "</span>" +
              '<div class="fb-body">' +
                '<div class="d-flex flex-wrap justify-content-between gap-1">' +
                  '<strong style="font-size:.82rem;color:var(--srms-ink)">' + esc(student ? student.name : "Student") + "</strong>" +
                  '<span class="fb-meta">' + window.SRMS.formatDate(f.date) + "</span>" +
                "</div>" +
                '<div class="fb-meta">' + esc(f.subjectCode) + " · " + esc(student ? student.id : "") + "</div>" +
                '<p class="fb-text">' + esc(f.message) + "</p>" +
              "</div>" +
              '<button class="icon-btn no-print" style="width:32px;height:32px;border-radius:8px;flex-shrink:0" data-delete-feedback="' + esc(f.id) + '" title="Delete feedback" aria-label="Delete feedback"><i class="bi bi-trash" style="font-size:.8rem"></i></button>' +
            "</div>"
          );
        }).join("")
      : '<div class="empty-state"><i class="bi bi-chat-square"></i><p>No feedback shared yet. Your messages will appear here.</p></div>';
  }

  feedbackSubject.addEventListener("change", populateFeedbackStudents);

  feedbackMessage.addEventListener("input", function () {
    document.getElementById("feedbackChars").textContent = feedbackMessage.value.length;
  });

  document.getElementById("feedbackForm").addEventListener("submit", function (e) {
    e.preventDefault();
    const message = feedbackMessage.value.trim();
    if (!message) {
      window.SRMSUI.toast("Please write a message before sending.", "warning");
      feedbackMessage.focus();
      return;
    }
    db.feedback.push({
      id: window.SRMS.uid("FB"),
      studentId: feedbackStudent.value,
      instructorId: instructor.id,
      subjectCode: feedbackSubject.value,
      message: message,
      date: new Date().toISOString().slice(0, 10)
    });
    window.SRMS.saveDB(db);
    feedbackMessage.value = "";
    document.getElementById("feedbackChars").textContent = "0";
    renderFeedback();
    renderRecentFeedback();
    window.SRMSUI.toast("Feedback shared with the student.");
  });

  feedbackList.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-delete-feedback]");
    if (!btn) return;
    const id = btn.getAttribute("data-delete-feedback");
    if (!confirm("Delete this feedback message? The student will no longer see it.")) return;
    db.feedback = db.feedback.filter(function (f) { return f.id !== id; });
    window.SRMS.saveDB(db);
    renderFeedback();
    renderRecentFeedback();
    window.SRMSUI.toast("Feedback deleted.", "info");
  });

  /* ---------- Boot ---------- */
  layout = window.SRMSUI.initLayout({
    onPane: function (paneId) {
      if (paneId === "pane-overview" && overviewDirty) {
        renderOverviewCharts();
        overviewDirty = false;
      }
    }
  });

  populateAssessments();
  renderClasses();
  populateReportStudents();
  renderReport();
  populateFeedbackStudents();
  renderFeedback();
  updateOverview();
})();
