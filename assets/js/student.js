/* =========================================================
   NIYD SRMS — student dashboard
   ========================================================= */
(function () {
  "use strict";

  const session = window.SRMS.requireRole("student");
  if (!session) return;

  const db = window.SRMS.getDB();
  const student = window.SRMS.getStudent(session.id, db);
  if (!student) {
    window.SRMS.clearSession();
    location.replace("login.html");
    return;
  }

  const esc = window.SRMS.esc;
  const fmt = window.SRMS.fmt;
  const gradeClass = window.SRMS.gradeClass;
  const summary = window.SRMS.studentSummary(student, db);
  const rankList = window.SRMS.rankClass(db, student.department, student.semester);
  const myRank = rankList.find(function (r) { return r.student.id === student.id; });
  const department = window.SRMS.DEPARTMENTS[student.department] || { name: student.department, short: student.department };

  let classChartRendered = false;
  let layout;

  /* ---------- Header & profile ---------- */
  document.getElementById("welcomeName").textContent = student.name.split(" ")[0];
  document.getElementById("chipId").textContent = student.id;
  document.getElementById("chipDept").textContent = student.department;
  document.getElementById("chipSemester").textContent = student.semester;
  document.getElementById("chipSession").textContent = student.session;
  document.getElementById("jsUserId").textContent = student.id;

  document.querySelectorAll(".js-avatar").forEach(function (el) { el.textContent = window.SRMS.initials(student.name); });
  document.querySelectorAll(".js-user-name").forEach(function (el) { el.textContent = student.name; });

  document.getElementById("profileAvatar").textContent = window.SRMS.initials(student.name);
  document.getElementById("profileName").textContent = student.name;
  document.getElementById("profileDept").textContent = department.name;
  document.getElementById("profileId").textContent = student.id;
  document.getElementById("profileEmail").textContent = student.email;
  document.getElementById("profilePhone").textContent = student.phone || "—";
  document.getElementById("profileSession").textContent = student.session;
  document.getElementById("profileSemester").textContent = "Semester " + student.semester;
  document.getElementById("profileAttendance").textContent = student.attendance + "%";

  /* ---------- Overview stats ---------- */
  document.getElementById("cgpaValue").textContent = fmt(summary.gpa);
  document.getElementById("statSubjects").textContent = summary.rows.length;
  document.getElementById("statCredits").textContent = summary.credits;
  document.getElementById("statAttendance").textContent = student.attendance + "%";
  document.getElementById("statRank").textContent = myRank ? "#" + myRank.rank : "—";

  const eligible = Number(student.attendance) >= 75;
  const ring = document.getElementById("attendanceRing");
  ring.style.setProperty("--p", Math.max(0, Math.min(100, Number(student.attendance))));
  document.getElementById("attendanceValue").textContent = student.attendance;
  const attendancePill = document.getElementById("attendancePill");
  attendancePill.className = "pill " + (eligible ? "pill-success" : "pill-danger");
  attendancePill.innerHTML = eligible
    ? '<i class="bi bi-check-circle"></i> Eligible for exams'
    : '<i class="bi bi-exclamation-circle"></i> Below 75% requirement';
  const statusHeading = ring.parentElement.querySelector(".fw-bold");
  if (statusHeading) statusHeading.textContent = eligible ? "Good standing" : "Attendance warning";

  /* ---------- Upcoming exams (overview) ---------- */
  const exams = window.SRMS.examsFor(student, db);
  const upcomingBox = document.getElementById("upcomingExams");
  const upcoming = exams.slice(0, 3);
  upcomingBox.innerHTML = upcoming.length
    ? upcoming.map(function (exam) {
        const subject = window.SRMS.getSubject(exam.subjectCode, db);
        return (
          '<div class="d-flex align-items-center justify-content-between gap-2 py-2" style="border-bottom:1px dashed #eef2f7">' +
            "<div>" +
              '<div class="fw-semibold" style="color:var(--srms-ink);font-size:.8rem">' + esc(exam.subjectCode) + " · " + esc(subject ? subject.name : "") + "</div>" +
              '<div style="color:var(--srms-muted);font-size:.7rem">' + window.SRMS.formatDate(exam.date) + " · " + esc(exam.time) + " · " + esc(exam.hall) + "</div>" +
            "</div>" +
            '<span class="pill pill-info">Exam</span>' +
          "</div>"
        );
      }).join("")
    : '<div class="empty-state py-3"><i class="bi bi-calendar-x"></i><p>No exams scheduled yet.</p></div>';

  /* ---------- Subject performance chart ---------- */
  window.SRMSUI.makeChart("studentSubjectChart", {
    type: "bar",
    data: {
      labels: summary.rows.map(function (r) { return r.subject.code; }),
      datasets: [{
        label: "Weighted %",
        data: summary.rows.map(function (r) { return Number(r.percent.toFixed(1)); }),
        backgroundColor: summary.rows.map(function (r) {
          if (r.point === 0) return "#f43f5e";
          if (r.point >= 3.75) return "#10b981";
          if (r.point >= 3) return "#4f46e5";
          return "#f59e0b";
        }),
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
              const row = summary.rows[items[0].dataIndex];
              return row ? row.subject.name : items[0].label;
            },
            label: function (item) { return " Weighted score: " + item.parsed.y + "%"; }
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          max: 100,
          ticks: { callback: function (value) { return value + "%"; }, stepSize: 25 },
          grid: { color: "#eef2f7" }
        },
        x: { grid: { display: false }, ticks: { font: { size: 10 } } }
      }
    }
  });

  /* ---------- Results table ---------- */
  const resultsBody = document.getElementById("resultsBody");
  const resultSummaryText = document.getElementById("resultSummaryText");

  resultsBody.innerHTML = summary.rows.map(function (row) {
    return (
      '<tr class="' + (row.point === 0 ? "fail-row" : "") + '">' +
        '<td><span class="fw-semibold">' + esc(row.subject.code) + "</span></td>" +
        "<td>" + esc(row.subject.name) + "</td>" +
        "<td>" + row.subject.credits + "</td>" +
        '<td><span class="pill pill-muted">' + row.subject.assessments.length + " items</span></td>" +
        '<td class="fw-semibold">' + row.percent.toFixed(1) + "%</td>" +
        '<td><span class="grade-badge ' + gradeClass(row.point) + '">' + esc(row.grade) + "</span></td>" +
        "<td>" + row.point.toFixed(2) + "</td>" +
        '<td class="text-end no-print"><button class="btn btn-soft btn-sm" data-breakdown="' + esc(row.subject.code) + '">View</button></td>' +
      "</tr>"
    );
  }).join("");

  resultSummaryText.textContent = summary.rows.length + " subjects · " + summary.credits + " credits · weighted average " + summary.avgPercent.toFixed(1) + "%";
  document.getElementById("resultGpa").textContent = fmt(summary.gpa);
  document.getElementById("resultCredits").textContent = summary.credits;
  document.getElementById("resultRank").textContent = myRank ? "#" + myRank.rank + " of " + rankList.length : "—";
  document.getElementById("resultFailed").textContent = summary.failed;

  /* ---------- Assessment breakdown modal ---------- */
  const breakdownModalEl = document.getElementById("breakdownModal");
  const breakdownModal = breakdownModalEl ? new bootstrap.Modal(breakdownModalEl) : null;

  function openBreakdown(code) {
    const subject = window.SRMS.getSubject(code, db);
    if (!subject) return;
    const marks = subject.marks[student.id] || {};
    const instructor = db.instructors.find(function (i) { return i.id === subject.instructorId; });

    document.getElementById("breakdownTitle").textContent = subject.name;
    document.getElementById("breakdownMeta").textContent =
      subject.code + " · " + subject.credits + " credits · " + (instructor ? instructor.name : "Instructor") +
      " · " + subject.assessments.length + " assessments";

    document.getElementById("breakdownBody").innerHTML = subject.assessments.map(function (assessment) {
      const raw = marks[assessment.id];
      const hasScore = raw !== undefined && raw !== null && raw !== "";
      const score = hasScore ? Number(raw) : null;
      const weighted = hasScore ? (score * Number(assessment.weight)) / 100 : null;
      return (
        "<tr>" +
          "<td>" + esc(assessment.title) + "</td>" +
          '<td><span class="pill pill-muted">' + esc(assessment.type) + "</span></td>" +
          "<td>" + assessment.weight + "%</td>" +
          "<td>" + (hasScore ? score : "—") + "</td>" +
          "<td>" + (weighted === null ? "—" : weighted.toFixed(1)) + "</td>" +
        "</tr>"
      );
    }).join("");

    const percent = window.SRMS.subjectPercent(subject, student.id);
    const grade = window.SRMS.gradeFor(percent);
    document.getElementById("breakdownTotal").textContent = percent.toFixed(1) + "% · " + grade.grade;
    if (breakdownModal) breakdownModal.show();
  }

  resultsBody.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-breakdown]");
    if (btn) openBreakdown(btn.getAttribute("data-breakdown"));
  });

  /* ---------- Class report ---------- */
  function gradeCounts() {
    const counts = {};
    rankList.forEach(function (row) {
      row.summary.rows.forEach(function (r) {
        counts[r.grade] = (counts[r.grade] || 0) + 1;
      });
    });
    return counts;
  }

  function renderClassReport() {
    document.getElementById("classMeta").textContent = "Semester " + student.semester + " · " + department.name;
    document.getElementById("classSize").textContent = rankList.length + " students";
    document.getElementById("classRankBody").innerHTML = rankList.map(function (row) {
      const own = row.student.id === student.id;
      const rankClass = row.rank === 1 ? "top1" : row.rank === 2 ? "top2" : row.rank === 3 ? "top3" : "";
      const grade = window.SRMS.gradeFor(row.summary.avgPercent);
      return (
        '<tr class="' + (own ? "highlight-row" : "") + '">' +
          '<td><span class="rank-badge ' + rankClass + '">' + row.rank + "</span></td>" +
          "<td>" +
            '<div class="d-flex align-items-center gap-2">' +
              '<span class="avatar-initials avatar-sm">' + esc(window.SRMS.initials(row.student.name)) + "</span>" +
              "<div>" +
                '<div class="fw-semibold" style="color:var(--srms-ink);font-size:.82rem">' + esc(row.student.name) + (own ? ' <span class="pill pill-info ms-1">You</span>' : "") + "</div>" +
                '<div style="font-size:.68rem;color:var(--srms-muted)">' + esc(row.student.id) + "</div>" +
              "</div>" +
            "</div>" +
          "</td>" +
          '<td class="fw-semibold">' + fmt(row.gpa) + "</td>" +
          "<td>" + row.summary.avgPercent.toFixed(1) + "%</td>" +
          '<td><span class="grade-badge ' + gradeClass(grade.point) + '">' + esc(grade.grade) + "</span></td>" +
        "</tr>"
      );
    }).join("");
  }

  function renderClassChart() {
    const counts = gradeCounts();
    const order = window.SRMS.getScale().slice().sort(function (a, b) { return b.min - a.min; }).map(function (g) { return g.grade; });
    const labels = order.filter(function (g) { return counts[g]; });
    const palette = {
      "A+": "#10b981", "A": "#34d399", "A-": "#4f46e5",
      "B+": "#6366f1", "B": "#818cf8", "B-": "#f59e0b",
      "C+": "#fbbf24", "C": "#f97316", "D": "#fb7185", "F": "#e11d48"
    };
    window.SRMSUI.makeChart("classGradeChart", {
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
          tooltip: {
            callbacks: {
              label: function (item) { return " " + item.label + ": " + item.parsed + " results"; }
            }
          }
        }
      }
    });
  }

  /* ---------- Exam schedule ---------- */
  function examStatus(date) {
    const examDate = new Date(date + "T00:00:00");
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.round((examDate - today) / 86400000);
    if (diff < 0) return '<span class="pill pill-muted">Completed</span>';
    if (diff === 0) return '<span class="pill pill-warn">Today</span>';
    return '<span class="pill pill-info">In ' + diff + " day" + (diff === 1 ? "" : "s") + "</span>";
  }

  function renderSchedule() {
    document.getElementById("scheduleMeta").textContent = window.SRMS.INSTITUTE.term + " · " + exams.length + " scheduled exams";
    document.getElementById("scheduleBody").innerHTML = exams.length
      ? exams.map(function (exam) {
          const subject = window.SRMS.getSubject(exam.subjectCode, db);
          const invigilator = db.instructors.find(function (i) { return i.id === exam.invigilator; });
          return (
            "<tr>" +
              '<td class="fw-semibold" style="color:var(--srms-ink);white-space:nowrap">' + window.SRMS.formatDate(exam.date) + "</td>" +
              "<td>" + esc(exam.time) + "</td>" +
              "<td>" + esc(exam.subjectCode) + (subject ? " · " + esc(subject.name) : "") + "</td>" +
              "<td>" + esc(exam.hall) + "</td>" +
              "<td>" + esc(invigilator ? invigilator.name : "TBA") + "</td>" +
              "<td>" + examStatus(exam.date) + "</td>" +
            "</tr>"
          );
        }).join("")
      : '<tr><td colspan="6"><div class="empty-state"><i class="bi bi-calendar-x"></i><p>No exams have been scheduled.</p></div></td></tr>';
  }

  /* ---------- Feedback ---------- */
  function renderFeedback() {
    const list = db.feedback
      .filter(function (f) { return f.studentId === student.id; })
      .sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
    document.getElementById("feedbackCount").textContent = list.length;
    const box = document.getElementById("feedbackList");
    box.innerHTML = list.length
      ? list.map(function (f) {
          const instructor = db.instructors.find(function (i) { return i.id === f.instructorId; });
          const subject = window.SRMS.getSubject(f.subjectCode, db);
          return (
            '<div class="feedback-item">' +
              '<span class="avatar-initials avatar-sm">' + esc(window.SRMS.initials(instructor ? instructor.name : "NIYD")) + "</span>" +
              '<div class="fb-body">' +
                '<div class="d-flex flex-wrap justify-content-between gap-1">' +
                  '<strong style="font-size:.82rem;color:var(--srms-ink)">' + esc(instructor ? instructor.name : "Instructor") + "</strong>" +
                  '<span class="fb-meta">' + window.SRMS.formatDate(f.date) + "</span>" +
                "</div>" +
                '<div class="fb-meta">' + esc(f.subjectCode) + (subject ? " · " + esc(subject.name) : "") + "</div>" +
                '<p class="fb-text">' + esc(f.message) + "</p>" +
              "</div>" +
            "</div>"
          );
        }).join("")
      : '<div class="empty-state"><i class="bi bi-chat-square"></i><p>No feedback has been shared yet.</p></div>';
  }

  /* ---------- Layout & events ---------- */
  layout = window.SRMSUI.initLayout({
    onPane: function (paneId) {
      if (paneId === "pane-class" && !classChartRendered) {
        renderClassChart();
        classChartRendered = true;
      }
    }
  });

  document.getElementById("printResults").addEventListener("click", function () {
    layout.showPane("pane-results");
    setTimeout(function () { window.print(); }, 180);
  });

  document.getElementById("exportResults").addEventListener("click", function () {
    const rows = [["Code", "Subject", "Credits", "Assessments", "Weighted %", "Grade", "Grade point"]];
    summary.rows.forEach(function (r) {
      rows.push([r.subject.code, r.subject.name, r.subject.credits, r.subject.assessments.length, r.percent.toFixed(1), r.grade, r.point.toFixed(2)]);
    });
    rows.push([]);
    rows.push(["Semester GPA", fmt(summary.gpa)]);
    rows.push(["Class rank", myRank ? myRank.rank + " of " + rankList.length : "-"]);
    rows.push(["Attendance", student.attendance + "%"]);
    window.SRMSUI.downloadCSV("NIYD_" + student.id + "_marksheet.csv", rows);
    window.SRMSUI.toast("Marksheet exported as CSV.");
  });

  document.getElementById("exportClass").addEventListener("click", function () {
    const rows = [["Rank", "Student ID", "Student", "GPA", "Average %", "Grade"]];
    rankList.forEach(function (r) {
      rows.push([r.rank, r.student.id, r.student.name, fmt(r.gpa), r.summary.avgPercent.toFixed(1), window.SRMS.gradeFor(r.summary.avgPercent).grade]);
    });
    window.SRMSUI.downloadCSV("NIYD_" + student.department + "_sem" + student.semester + "_class_report.csv", rows);
    window.SRMSUI.toast("Class report exported as CSV.");
  });

  renderClassReport();
  renderSchedule();
  renderFeedback();
})();
