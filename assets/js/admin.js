/* =========================================================
   NIYD SRMS — administrator console
   ========================================================= */
(function () {
  "use strict";

  const session = window.SRMS.requireRole("admin");
  if (!session) return;

  let db = window.SRMS.getDB();
  let overviewDirty = false;
  let reportRendered = false;
  let currentUserRole = "student";
  let currentReport = null;
  let layout;

  const esc = window.SRMS.esc;
  const fmt = window.SRMS.fmt;
  const gradeClass = window.SRMS.gradeClass;
  const DEPARTMENTS = window.SRMS.DEPARTMENTS;

  function studentsForSubject(subject) {
    return db.students.filter(function (s) {
      return s.department === subject.department && Number(s.semester) === Number(subject.semester);
    });
  }

  function hasMarks(student) {
    return db.subjects.some(function (subject) {
      const marks = subject.marks[student.id] || {};
      return Object.keys(marks).length > 0;
    });
  }

  function allGradeCounts() {
    const counts = {};
    db.subjects.forEach(function (subject) {
      studentsForSubject(subject).forEach(function (student) {
        const percent = window.SRMS.subjectPercent(subject, student.id);
        const grade = window.SRMS.gradeFor(percent).grade;
        counts[grade] = (counts[grade] || 0) + 1;
      });
    });
    return counts;
  }

  function passRate() {
    let total = 0;
    let passed = 0;
    db.subjects.forEach(function (subject) {
      studentsForSubject(subject).forEach(function (student) {
        total++;
        if (window.SRMS.gradeFor(window.SRMS.subjectPercent(subject, student.id)).point > 0) passed++;
      });
    });
    return total ? (passed / total) * 100 : 0;
  }

  function departmentAverage(dept) {
    let sum = 0;
    let count = 0;
    db.subjects.filter(function (s) { return s.department === dept; }).forEach(function (subject) {
      studentsForSubject(subject).forEach(function (student) {
        sum += window.SRMS.subjectPercent(subject, student.id);
        count++;
      });
    });
    return count ? sum / count : 0;
  }

  /* ---------- Overview ---------- */
  function renderRecentStudents() {
    const recent = db.students.slice().sort(function (a, b) {
      return parseInt(b.id.replace(/\D/g, ""), 10) - parseInt(a.id.replace(/\D/g, ""), 10);
    }).slice(0, 5);

    document.getElementById("recentStudentsBody").innerHTML = recent.map(function (student) {
      const summary = window.SRMS.studentSummary(student, db);
      return (
        "<tr>" +
          '<td><div class="d-flex align-items-center gap-2">' +
            '<span class="avatar-initials avatar-sm">' + esc(window.SRMS.initials(student.name)) + "</span>" +
            "<div>" +
              '<div class="fw-semibold" style="color:var(--srms-ink);font-size:.82rem">' + esc(student.name) + "</div>" +
              '<div style="font-size:.68rem;color:var(--srms-muted)">' + esc(student.email) + "</div>" +
            "</div>" +
          "</div></td>" +
          '<td><span class="dept-badge">' + esc(student.department) + "</span></td>" +
          "<td>" + student.semester + "</td>" +
          '<td class="fw-semibold">' + (hasMarks(student) ? fmt(summary.gpa) : "—") + "</td>" +
          '<td class="text-end"><button class="btn btn-soft btn-sm" data-view-student="' + esc(student.id) + '">View</button></td>' +
        "</tr>"
      );
    }).join("");
  }

  function renderOverviewCharts() {
    const palette = {
      "A+": "#10b981", "A": "#34d399", "A-": "#4f46e5",
      "B+": "#6366f1", "B": "#818cf8", "B-": "#f59e0b",
      "C+": "#fbbf24", "C": "#f97316", "D": "#fb7185", "F": "#e11d48"
    };
    const depts = Object.keys(DEPARTMENTS).filter(function (dept) {
      return db.subjects.some(function (s) { return s.department === dept; });
    });

    window.SRMSUI.makeChart("adminDeptChart", {
      type: "bar",
      data: {
        labels: depts,
        datasets: [{
          label: "Average score",
          data: depts.map(function (dept) { return Number(departmentAverage(dept).toFixed(1)); }),
          backgroundColor: depts.map(function (dept) { return DEPARTMENTS[dept].color; }),
          borderRadius: 7,
          maxBarThickness: 52
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: function (items) { return DEPARTMENTS[items[0].label].name; },
              label: function (item) { return " Average score: " + item.parsed.y + "%"; }
            }
          }
        },
        scales: {
          y: { beginAtZero: true, max: 100, ticks: { callback: function (v) { return v + "%"; }, stepSize: 25 }, grid: { color: "#eef2f7" } },
          x: { grid: { display: false } }
        }
      }
    });

    const counts = allGradeCounts();
    const order = window.SRMS.getScale().slice().sort(function (a, b) { return b.min - a.min; }).map(function (g) { return g.grade; });
    const labels = order.filter(function (g) { return counts[g]; });

    window.SRMSUI.makeChart("adminGradeChart", {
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

  function updateOverview() {
    document.getElementById("statStudents").textContent = db.students.length;
    document.getElementById("statInstructors").textContent = db.instructors.length;
    document.getElementById("statSubjects").textContent = db.subjects.length;
    document.getElementById("statPassRate").textContent = passRate().toFixed(1) + "%";
    document.getElementById("orbStudents").textContent = db.students.length;
    renderRecentStudents();
    if (!document.getElementById("pane-overview").hidden) {
      renderOverviewCharts();
      overviewDirty = false;
    } else {
      overviewDirty = true;
    }
  }

  document.getElementById("recentStudentsBody").addEventListener("click", function (e) {
    const btn = e.target.closest("[data-view-student]");
    if (btn) openStudentView(btn.getAttribute("data-view-student"));
  });

  /* ---------- View account modal ---------- */
  const viewModalEl = document.getElementById("viewUserModal");
  const viewModal = new bootstrap.Modal(viewModalEl);

  function openStudentView(id) {
    const student = window.SRMS.getStudent(id, db);
    if (!student) return;
    const summary = window.SRMS.studentSummary(student, db);
    const rank = window.SRMS.rankClass(db, student.department, student.semester)
      .find(function (r) { return r.student.id === student.id; });

    document.getElementById("viewUserTitle").textContent = "Student record";
    document.getElementById("viewUserBody").innerHTML =
      '<div class="d-flex align-items-center gap-3 mb-3">' +
        '<span class="avatar-initials avatar-lg">' + esc(window.SRMS.initials(student.name)) + "</span>" +
        "<div>" +
          '<h3 class="h6 fw-bold mb-1">' + esc(student.name) + "</h3>" +
          '<div class="form-hint mb-0">' + esc(student.id) + " · " + esc(student.email) + "</div>" +
        "</div>" +
        '<span class="pill pill-success ms-auto"><i class="bi bi-check-circle"></i> Active</span>' +
      "</div>" +
      '<div class="row g-3 mb-3">' +
        '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Department</div><div class="v">' + esc(DEPARTMENTS[student.department].short) + "</div></div></div>" +
        '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Semester</div><div class="v">' + student.semester + "</div></div></div>" +
        '<div class="col-6 col-md-3"><div class="info-item"><div class="k">GPA</div><div class="v">' + (hasMarks(student) ? fmt(summary.gpa) : "—") + "</div></div></div>" +
        '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Rank</div><div class="v">' + (rank ? "#" + rank.rank : "—") + "</div></div></div>" +
        '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Attendance</div><div class="v">' + student.attendance + "%</div></div></div>" +
        '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Session</div><div class="v">' + esc(student.session) + "</div></div></div>" +
        '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Phone</div><div class="v">' + esc(student.phone || "—") + "</div></div></div>" +
        '<div class="col-6 col-md-3"><div class="info-item"><div class="k">Failed subjects</div><div class="v">' + summary.failed + "</div></div></div>" +
      "</div>" +
      '<div class="table-responsive">' +
        '<table class="table table-srms align-middle">' +
          "<thead><tr><th>Code</th><th>Subject</th><th>Credits</th><th>Weighted %</th><th>Grade</th></tr></thead>" +
          "<tbody>" + summary.rows.map(function (row) {
            return "<tr>" +
              '<td class="fw-semibold">' + esc(row.subject.code) + "</td>" +
              "<td>" + esc(row.subject.name) + "</td>" +
              "<td>" + row.subject.credits + "</td>" +
              "<td>" + row.percent.toFixed(1) + "%</td>" +
              '<td><span class="grade-badge ' + gradeClass(row.point) + '">' + esc(row.grade) + "</span></td>" +
            "</tr>";
          }).join("") + "</tbody>" +
        "</table>" +
      "</div>";
    viewModal.show();
  }

  function openInstructorView(id) {
    const instructor = window.SRMS.getInstructor(id, db);
    if (!instructor) return;
    const subjects = db.subjects.filter(function (s) { return s.instructorId === instructor.id; });
    document.getElementById("viewUserTitle").textContent = "Instructor record";
    document.getElementById("viewUserBody").innerHTML =
      '<div class="d-flex align-items-center gap-3 mb-3">' +
        '<span class="avatar-initials avatar-lg">' + esc(window.SRMS.initials(instructor.name)) + "</span>" +
        "<div>" +
          '<h3 class="h6 fw-bold mb-1">' + esc(instructor.name) + "</h3>" +
          '<div class="form-hint mb-0">' + esc(instructor.id) + " · " + esc(instructor.email) + "</div>" +
        "</div>" +
      "</div>" +
      '<div class="row g-3 mb-3">' +
        '<div class="col-6 col-md-4"><div class="info-item"><div class="k">Department</div><div class="v">' + esc(DEPARTMENTS[instructor.department].short) + "</div></div></div>" +
        '<div class="col-6 col-md-4"><div class="info-item"><div class="k">Designation</div><div class="v">' + esc(instructor.designation) + "</div></div></div>" +
        '<div class="col-6 col-md-4"><div class="info-item"><div class="k">Subjects</div><div class="v">' + subjects.length + "</div></div></div>" +
        '<div class="col-6 col-md-4"><div class="info-item"><div class="k">Phone</div><div class="v">' + esc(instructor.phone || "—") + "</div></div></div>" +
      "</div>" +
      (subjects.length
        ? '<div class="table-responsive"><table class="table table-srms align-middle">' +
            "<thead><tr><th>Code</th><th>Subject</th><th>Class</th><th>Credits</th></tr></thead><tbody>" +
            subjects.map(function (s) {
              return "<tr><td class=\"fw-semibold\">" + esc(s.code) + "</td><td>" + esc(s.name) + "</td><td>" + esc(s.department) + " · Sem " + s.semester + "</td><td>" + s.credits + "</td></tr>";
            }).join("") +
          "</tbody></table></div>"
        : '<div class="empty-state"><i class="bi bi-journal-x"></i><p>No subjects assigned.</p></div>');
    viewModal.show();
  }

  /* ---------- Users ---------- */
  const usersBody = document.getElementById("usersBody");
  const userSearch = document.getElementById("userSearch");
  const userDeptFilter = document.getElementById("userDeptFilter");

  function renderUsers() {
    const query = userSearch.value.trim().toLowerCase();
    const dept = userDeptFilter.value;
    const source = currentUserRole === "student" ? db.students : db.instructors;
    const list = source.filter(function (user) {
      const matchQuery = !query || (user.name + " " + user.id + " " + user.email).toLowerCase().indexOf(query) !== -1;
      const matchDept = dept === "all" || user.department === dept;
      return matchQuery && matchDept;
    });

    document.getElementById("studentTabCount").textContent = db.students.length;
    document.getElementById("instructorTabCount").textContent = db.instructors.length;

    usersBody.innerHTML = list.length ? list.map(function (user) {
      let details;
      let performance;
      if (currentUserRole === "student") {
        const summary = window.SRMS.studentSummary(user, db);
        details = "Semester " + user.semester + " · " + esc(user.session);
        performance = hasMarks(user)
          ? '<span class="fw-semibold" style="color:var(--srms-ink)">' + fmt(summary.gpa) + '</span> <span class="form-hint">GPA</span>'
          : '<span class="pill pill-muted">No results</span>';
      } else {
        const count = db.subjects.filter(function (s) { return s.instructorId === user.id; }).length;
        details = esc(user.designation);
        performance = '<span class="fw-semibold" style="color:var(--srms-ink)">' + count + '</span> <span class="form-hint">subjects</span>';
      }
      return (
        "<tr>" +
          '<td><div class="d-flex align-items-center gap-2">' +
            '<span class="avatar-initials avatar-sm">' + esc(window.SRMS.initials(user.name)) + "</span>" +
            "<div>" +
              '<div class="fw-semibold" style="color:var(--srms-ink);font-size:.82rem">' + esc(user.name) + "</div>" +
              '<div style="font-size:.68rem;color:var(--srms-muted)">' + esc(user.email) + "</div>" +
            "</div>" +
          "</div></td>" +
          '<td><span class="fw-semibold" style="font-size:.8rem">' + esc(user.id) + "</span></td>" +
          '<td><span class="dept-badge">' + esc(user.department) + "</span></td>" +
          "<td>" + details + "</td>" +
          "<td>" + performance + "</td>" +
          '<td class="text-end no-print" style="white-space:nowrap">' +
            '<button class="btn btn-soft btn-sm" data-user-action="view" data-id="' + esc(user.id) + '">View</button> ' +
            '<button class="btn btn-outline-srms btn-sm" data-user-action="delete" data-id="' + esc(user.id) + '"><i class="bi bi-trash"></i></button>' +
          "</td>" +
        "</tr>"
      );
    }).join("") : '<tr><td colspan="6"><div class="empty-state"><i class="bi bi-people"></i><p>No accounts match your filters.</p></div></td></tr>';

    document.getElementById("usersMeta").textContent = list.length + " of " + source.length + " " + currentUserRole + " accounts";
  }

  document.getElementById("userTabs").addEventListener("click", function (e) {
    const btn = e.target.closest("[data-user-role]");
    if (!btn) return;
    currentUserRole = btn.getAttribute("data-user-role");
    document.querySelectorAll("[data-user-role]").forEach(function (tab) {
      tab.classList.toggle("active", tab === btn);
    });
    renderUsers();
  });

  userSearch.addEventListener("input", renderUsers);
  userDeptFilter.addEventListener("change", renderUsers);

  usersBody.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-user-action]");
    if (!btn) return;
    const id = btn.getAttribute("data-id");
    if (btn.getAttribute("data-user-action") === "view") {
      if (currentUserRole === "student") openStudentView(id);
      else openInstructorView(id);
      return;
    }
    deleteUser(id);
  });

  function deleteUser(id) {
    if (currentUserRole === "student") {
      const student = window.SRMS.getStudent(id, db);
      if (!student) return;
      if (!confirm("Delete " + student.name + " (" + student.id + ")? Their marks and feedback will also be removed.")) return;
      db.students = db.students.filter(function (s) { return s.id !== id; });
      db.subjects.forEach(function (subject) { delete subject.marks[id]; });
      db.feedback = db.feedback.filter(function (f) { return f.studentId !== id; });
      window.SRMS.saveDB(db);
      renderUsers();
      updateOverview();
      configureReportFilters();
      window.SRMSUI.toast("Student account deleted.", "info");
      return;
    }

    const instructor = window.SRMS.getInstructor(id, db);
    if (!instructor) return;
    const assigned = db.subjects.filter(function (s) { return s.instructorId === id; });
    if (assigned.length) {
      window.SRMSUI.toast("Reassign this instructor's subjects before deleting the account.", "warning");
      return;
    }
    if (!confirm("Delete instructor " + instructor.name + " (" + instructor.id + ")?")) return;
    db.instructors = db.instructors.filter(function (i) { return i.id !== id; });
    window.SRMS.saveDB(db);
    renderUsers();
    updateOverview();
    window.SRMSUI.toast("Instructor account deleted.", "info");
  }

  /* ---------- Add account modal ---------- */
  const userModalEl = document.getElementById("userModal");
  const userModal = new bootstrap.Modal(userModalEl);
  const userForm = document.getElementById("userForm");
  const userRole = document.getElementById("userRole");

  function updateUserIdPreview() {
    const isStudent = userRole.value === "student";
    document.getElementById("userIdPreview").value = isStudent
      ? window.SRMS.nextId(db.students, "STU", 3)
      : window.SRMS.nextId(db.instructors, "INS", 3);
    document.getElementById("userModalTitle").textContent = isStudent ? "Add student account" : "Add instructor account";
    document.getElementById("userModalHint").textContent = isStudent
      ? "The student will sign in with this ID and the demo password student123."
      : "The instructor will sign in with this ID and the demo password teacher123.";
    document.querySelectorAll(".student-field").forEach(function (el) { el.hidden = !isStudent; });
    document.querySelectorAll(".instructor-field").forEach(function (el) { el.hidden = isStudent; });
  }

  function openUserModal(role) {
    userForm.reset();
    userForm.classList.remove("was-validated");
    userRole.value = role || "student";
    document.getElementById("userDept").value = "CSE";
    document.getElementById("userSemester").value = "3";
    document.getElementById("userSession").value = "2024-25";
    document.getElementById("userDesignation").value = "Lecturer";
    updateUserIdPreview();
    userModal.show();
  }

  document.getElementById("addUserBtn").addEventListener("click", function () { openUserModal("student"); });
  document.getElementById("quickAddUser").addEventListener("click", function () { openUserModal("student"); });
  userRole.addEventListener("change", updateUserIdPreview);

  userForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!userForm.checkValidity()) {
      userForm.classList.add("was-validated");
      return;
    }
    const isStudent = userRole.value === "student";
    const name = document.getElementById("userName").value.trim();
    const email = document.getElementById("userEmail").value.trim();
    const phone = document.getElementById("userPhone").value.trim();
    const department = document.getElementById("userDept").value;

    if (isStudent) {
      db.students.push({
        id: window.SRMS.nextId(db.students, "STU", 3),
        name: name,
        email: email,
        department: department,
        semester: Number(document.getElementById("userSemester").value),
        attendance: 90,
        phone: phone || "—",
        session: document.getElementById("userSession").value.trim() || "2024-25"
      });
    } else {
      db.instructors.push({
        id: window.SRMS.nextId(db.instructors, "INS", 3),
        name: name,
        email: email,
        department: department,
        designation: document.getElementById("userDesignation").value,
        phone: phone || "—"
      });
    }
    window.SRMS.saveDB(db);
    userModal.hide();
    renderUsers();
    updateOverview();
    configureReportFilters();
    window.SRMSUI.toast((isStudent ? "Student" : "Instructor") + " account created.");
  });

  document.getElementById("resetDemo").addEventListener("click", function () {
    if (!confirm("Reset all demo data? Accounts, marks, feedback and schedules will be restored to their original state.")) return;
    window.SRMS.resetDemo();
    location.reload();
  });

  /* ---------- Report centre ---------- */
  const reportType = document.getElementById("reportType");
  const filterAWrap = document.getElementById("filterAWrap");
  const filterALabel = document.getElementById("filterALabel");
  const reportFilterA = document.getElementById("reportFilterA");
  const filterBWrap = document.getElementById("filterBWrap");
  const reportFilterB = document.getElementById("reportFilterB");
  const reportOutput = document.getElementById("reportOutput");

  function mean(values) {
    return values.length ? values.reduce(function (a, b) { return a + b; }, 0) / values.length : 0;
  }

  function configureReportFilters() {
    const type = reportType.value;
    filterAWrap.hidden = type === "overall";
    filterBWrap.hidden = type !== "class";
    currentReport = null;

    if (type === "student") {
      filterALabel.textContent = "Student";
      reportFilterA.innerHTML = db.students.map(function (s) {
        return '<option value="' + esc(s.id) + '">' + esc(s.name) + " (" + esc(s.id) + ")</option>";
      }).join("");
    } else if (type === "subject") {
      filterALabel.textContent = "Subject";
      reportFilterA.innerHTML = db.subjects.map(function (s) {
        return '<option value="' + esc(s.code) + '">' + esc(s.code) + " · " + esc(s.name) + "</option>";
      }).join("");
    } else if (type === "class") {
      filterALabel.textContent = "Department";
      reportFilterA.innerHTML = Object.keys(DEPARTMENTS).map(function (dept) {
        return '<option value="' + esc(dept) + '">' + esc(DEPARTMENTS[dept].name) + "</option>";
      }).join("");
      const semesters = {};
      db.students.forEach(function (s) { semesters[s.semester] = true; });
      reportFilterB.innerHTML = Object.keys(semesters).sort().map(function (sem) {
        return '<option value="' + esc(sem) + '">Semester ' + esc(sem) + "</option>";
      }).join("");
    }
  }

  function reportShell(title, subtitle, badge, body) {
    return (
      '<div class="panel">' +
        '<div class="panel-head">' +
          "<div><h3>" + title + "</h3><p>" + subtitle + "</p></div>" +
          '<span class="pill pill-info">' + badge + "</span>" +
        "</div>" +
        '<div class="panel-body">' + body + "</div>" +
      "</div>"
    );
  }

  function infoBlocks(items) {
    return '<div class="row g-3 mb-3">' + items.map(function (item) {
      return '<div class="col-6 col-md-3"><div class="info-item"><div class="k">' + esc(item.label) + '</div><div class="v">' + item.value + "</div></div></div>";
    }).join("") + "</div>";
  }

  function generateStudentReport() {
    const student = window.SRMS.getStudent(reportFilterA.value, db);
    if (!student) return;
    const summary = window.SRMS.studentSummary(student, db);
    const rank = window.SRMS.rankClass(db, student.department, student.semester)
      .find(function (r) { return r.student.id === student.id; });

    const tableRows = summary.rows.map(function (row) {
      return "<tr>" +
        '<td class="fw-semibold">' + esc(row.subject.code) + "</td>" +
        "<td>" + esc(row.subject.name) + "</td>" +
        "<td>" + row.subject.credits + "</td>" +
        "<td>" + row.percent.toFixed(1) + "%</td>" +
        '<td><span class="grade-badge ' + gradeClass(row.point) + '">' + esc(row.grade) + "</span></td>" +
        "<td>" + row.point.toFixed(2) + "</td>" +
      "</tr>";
    }).join("");

    reportOutput.innerHTML = reportShell(
      esc(student.name),
      esc(student.id) + " · " + esc(DEPARTMENTS[student.department].name) + " · Semester " + student.semester,
      "Student-wise report",
      '<div class="d-flex flex-wrap align-items-center gap-2 mb-3">' +
        '<span class="pill pill-success"><i class="bi bi-check-circle"></i> Published</span>' +
        '<span class="pill pill-muted">Session ' + esc(student.session) + "</span>" +
        '<span class="pill pill-muted">Attendance ' + student.attendance + "%</span>" +
      "</div>" +
      infoBlocks([
        { label: "Semester GPA", value: fmt(summary.gpa) },
        { label: "Credits", value: summary.credits },
        { label: "Class rank", value: rank ? "#" + rank.rank + " of " + window.SRMS.rankClass(db, student.department, student.semester).length : "—" },
        { label: "Failed subjects", value: summary.failed }
      ]) +
      '<div class="table-responsive"><table class="table table-srms align-middle">' +
        "<thead><tr><th>Code</th><th>Subject</th><th>Credits</th><th>Weighted %</th><th>Grade</th><th>Points</th></tr></thead>" +
        "<tbody>" + tableRows + "</tbody></table></div>" +
      '<div class="chart-wrap mt-4"><canvas id="adminReportChart"></canvas></div>'
    );

    window.SRMSUI.makeChart("adminReportChart", {
      type: "bar",
      data: {
        labels: summary.rows.map(function (r) { return r.subject.code; }),
        datasets: [{
          label: "Weighted %",
          data: summary.rows.map(function (r) { return Number(r.percent.toFixed(1)); }),
          backgroundColor: summary.rows.map(function (r) { return r.point === 0 ? "#f43f5e" : r.point >= 3.75 ? "#10b981" : r.point >= 3 ? "#4f46e5" : "#f59e0b"; }),
          borderRadius: 7,
          maxBarThickness: 46
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, max: 100, ticks: { callback: function (v) { return v + "%"; }, stepSize: 25 }, grid: { color: "#eef2f7" } },
          x: { grid: { display: false }, ticks: { font: { size: 10 } } }
        }
      }
    });

    const rows = [["Student", student.name], ["Student ID", student.id], ["Department", student.department], ["Semester", student.semester], [], ["Code", "Subject", "Credits", "Weighted %", "Grade", "Points"]];
    summary.rows.forEach(function (r) {
      rows.push([r.subject.code, r.subject.name, r.subject.credits, r.percent.toFixed(1), r.grade, r.point.toFixed(2)]);
    });
    rows.push([]);
    rows.push(["Semester GPA", fmt(summary.gpa)]);
    rows.push(["Attendance", student.attendance + "%"]);
    currentReport = { rows: rows, filename: "NIYD_" + student.id + "_report.csv" };
  }

  function generateClassReport() {
    const dept = reportFilterA.value;
    const semester = Number(reportFilterB.value);
    const ranked = window.SRMS.rankClass(db, dept, semester);
    const gpaAvg = mean(ranked.map(function (r) { return r.gpa; }));
    const avgPercent = mean(ranked.map(function (r) { return r.summary.avgPercent; }));
    const passed = ranked.filter(function (r) { return r.summary.failed === 0; }).length;
    const passRateValue = ranked.length ? (passed / ranked.length) * 100 : 0;
    const top = ranked[0];

    const counts = {};
    ranked.forEach(function (r) {
      r.summary.rows.forEach(function (row) { counts[row.grade] = (counts[row.grade] || 0) + 1; });
    });
    const order = window.SRMS.getScale().slice().sort(function (a, b) { return b.min - a.min; }).map(function (g) { return g.grade; });
    const labels = order.filter(function (g) { return counts[g]; });
    const palette = {
      "A+": "#10b981", "A": "#34d399", "A-": "#4f46e5",
      "B+": "#6366f1", "B": "#818cf8", "B-": "#f59e0b",
      "C+": "#fbbf24", "C": "#f97316", "D": "#fb7185", "F": "#e11d48"
    };

    const tableRows = ranked.map(function (r) {
      const grade = window.SRMS.gradeFor(r.summary.avgPercent);
      return "<tr>" +
        "<td>" + r.rank + "</td>" +
        '<td><div class="fw-semibold" style="font-size:.82rem;color:var(--srms-ink)">' + esc(r.student.name) + '</div><div style="font-size:.68rem;color:var(--srms-muted)">' + esc(r.student.id) + "</div></td>" +
        '<td class="fw-semibold">' + fmt(r.gpa) + "</td>" +
        "<td>" + r.summary.avgPercent.toFixed(1) + "%</td>" +
        '<td><span class="grade-badge ' + gradeClass(grade.point) + '">' + esc(grade.grade) + "</span></td>" +
        "<td>" + (r.summary.failed ? '<span class="pill pill-danger">' + r.summary.failed + " failed</span>" : '<span class="pill pill-success">Passed</span>') + "</td>" +
      "</tr>";
    }).join("");

    reportOutput.innerHTML = reportShell(
      esc(dept) + " · Semester " + semester,
      ranked.length + " students · class performance report",
      "Class-wise report",
      infoBlocks([
        { label: "Average GPA", value: fmt(gpaAvg) },
        { label: "Average score", value: avgPercent.toFixed(1) + "%" },
        { label: "Pass rate", value: passRateValue.toFixed(0) + "%" },
        { label: "Top student", value: top ? esc(top.student.name) : "—" }
      ]) +
      '<div class="row g-4">' +
        '<div class="col-lg-7"><div class="table-responsive"><table class="table table-srms align-middle">' +
          "<thead><tr><th>Rank</th><th>Student</th><th>GPA</th><th>Average</th><th>Grade</th><th>Status</th></tr></thead>" +
          "<tbody>" + tableRows + "</tbody></table></div></div>" +
        '<div class="col-lg-5"><div class="chart-wrap"><canvas id="adminReportChart"></canvas></div></div>' +
      "</div>"
    );

    window.SRMSUI.makeChart("adminReportChart", {
      type: "doughnut",
      data: {
        labels: labels,
        datasets: [{
          data: labels.map(function (g) { return counts[g]; }),
          backgroundColor: labels.map(function (g) { return palette[g] || "#94a3b8"; }),
          borderWidth: 2,
          borderColor: "#fff"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "62%",
        plugins: {
          legend: { position: "bottom" },
          tooltip: { callbacks: { label: function (item) { return " " + item.label + ": " + item.parsed + " subject results"; } } }
        }
      }
    });

    const rows = [["Rank", "Student ID", "Student", "GPA", "Average %", "Grade", "Status"]];
    ranked.forEach(function (r) {
      rows.push([r.rank, r.student.id, r.student.name, fmt(r.gpa), r.summary.avgPercent.toFixed(1), window.SRMS.gradeFor(r.summary.avgPercent).grade, r.summary.failed ? "Failed subjects" : "Passed"]);
    });
    currentReport = { rows: rows, filename: "NIYD_" + dept + "_sem" + semester + "_class_report.csv" };
  }

  function generateSubjectReport() {
    const subject = window.SRMS.getSubject(reportFilterA.value, db);
    if (!subject) return;
    const students = studentsForSubject(subject);
    const instructor = window.SRMS.getInstructor(subject.instructorId, db);
    const percentages = students.map(function (s) { return window.SRMS.subjectPercent(subject, s.id); });
    const average = mean(percentages);
    const passed = percentages.filter(function (p) { return window.SRMS.gradeFor(p).point > 0; }).length;
    const highest = percentages.length ? Math.max.apply(null, percentages) : 0;

    const assessmentAverages = subject.assessments.map(function (assessment) {
      const values = students.map(function (student) {
        const raw = (subject.marks[student.id] || {})[assessment.id];
        return raw === undefined || raw === null || raw === "" ? null : Number(raw);
      }).filter(function (v) { return v !== null; });
      return mean(values);
    });

    const tableRows = students.map(function (student) {
      const marks = subject.marks[student.id] || {};
      const percent = window.SRMS.subjectPercent(subject, student.id);
      const grade = window.SRMS.gradeFor(percent);
      return "<tr>" +
        '<td><div class="fw-semibold" style="font-size:.8rem;color:var(--srms-ink)">' + esc(student.name) + '</div><div style="font-size:.66rem;color:var(--srms-muted)">' + esc(student.id) + "</div></td>" +
        subject.assessments.map(function (a) {
          const raw = marks[a.id];
          const has = raw !== undefined && raw !== null && raw !== "";
          return "<td>" + (has ? raw : "—") + "</td>";
        }).join("") +
        '<td class="fw-semibold">' + percent.toFixed(1) + "%</td>" +
        '<td><span class="grade-badge ' + gradeClass(grade.point) + '">' + esc(grade.grade) + "</span></td>" +
      "</tr>";
    }).join("");

    reportOutput.innerHTML = reportShell(
      esc(subject.code) + " · " + esc(subject.name),
      esc(DEPARTMENTS[subject.department].short) + " · Semester " + subject.semester + " · " + subject.credits + " credits · " + esc(instructor ? instructor.name : "Unassigned"),
      "Subject-wise report",
      infoBlocks([
        { label: "Class average", value: average.toFixed(1) + "%" },
        { label: "Pass rate", value: (students.length ? (passed / students.length) * 100 : 0).toFixed(0) + "%" },
        { label: "Highest score", value: highest.toFixed(1) + "%" },
        { label: "Students", value: students.length }
      ]) +
      '<div class="table-responsive"><table class="table table-srms align-middle">' +
        "<thead><tr><th>Student</th>" + subject.assessments.map(function (a) { return "<th>" + esc(a.title) + " (" + a.weight + "%)</th>"; }).join("") + "<th>Total</th><th>Grade</th></tr></thead>" +
        "<tbody>" + tableRows + "</tbody></table></div>" +
      '<div class="chart-wrap mt-4"><canvas id="adminReportChart"></canvas></div>'
    );

    window.SRMSUI.makeChart("adminReportChart", {
      type: "bar",
      data: {
        labels: subject.assessments.map(function (a) { return a.title; }),
        datasets: [{
          label: "Average score",
          data: assessmentAverages.map(function (v) { return Number(v.toFixed(1)); }),
          backgroundColor: "#4f46e5",
          borderRadius: 7,
          maxBarThickness: 52
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, max: 100, ticks: { callback: function (v) { return v + "%"; }, stepSize: 25 }, grid: { color: "#eef2f7" } },
          x: { grid: { display: false }, ticks: { font: { size: 10 } } }
        }
      }
    });

    const rows = [["Subject", subject.code + " - " + subject.name], ["Department", subject.department], ["Semester", subject.semester], [], ["Student", "ID"].concat(subject.assessments.map(function (a) { return a.title; })).concat(["Total %", "Grade"])];
    students.forEach(function (student) {
      const marks = subject.marks[student.id] || {};
      const percent = window.SRMS.subjectPercent(subject, student.id);
      rows.push([student.name, student.id].concat(subject.assessments.map(function (a) {
        const raw = marks[a.id];
        return raw === undefined || raw === null || raw === "" ? "-" : raw;
      })).concat([percent.toFixed(1), window.SRMS.gradeFor(percent).grade]));
    });
    currentReport = { rows: rows, filename: "NIYD_" + subject.code + "_subject_report.csv" };
  }

  function generateOverallReport() {
    const depts = Object.keys(DEPARTMENTS).filter(function (dept) {
      return db.subjects.some(function (s) { return s.department === dept; });
    });

    let totalResults = 0;
    let passedResults = 0;
    db.subjects.forEach(function (subject) {
      studentsForSubject(subject).forEach(function (student) {
        totalResults++;
        if (window.SRMS.gradeFor(window.SRMS.subjectPercent(subject, student.id)).point > 0) passedResults++;
      });
    });

    const tableRows = depts.map(function (dept) {
      const students = db.students.filter(function (s) { return s.department === dept; });
      const ranked = students.map(function (student) {
        return { student: student, summary: window.SRMS.studentSummary(student, db) };
      }).filter(function (r) { return hasMarks(r.student); });
      ranked.sort(function (a, b) { return b.summary.gpa - a.summary.gpa; });
      const gpa = mean(ranked.map(function (r) { return r.summary.gpa; }));
      const pass = ranked.filter(function (r) { return r.summary.failed === 0; }).length;
      return {
        dept: dept,
        students: students.length,
        average: departmentAverage(dept),
        gpa: gpa,
        passRate: ranked.length ? (pass / ranked.length) * 100 : 0,
        top: ranked[0] ? ranked[0].student.name : "—"
      };
    });

    const best = tableRows.slice().sort(function (a, b) { return b.average - a.average; })[0];

    reportOutput.innerHTML = reportShell(
      "Institute-wide performance",
      "Fall 2026 · " + db.students.length + " students · " + db.subjects.length + " subjects",
      "Overall report",
      infoBlocks([
        { label: "Overall pass rate", value: (totalResults ? (passedResults / totalResults) * 100 : 0).toFixed(1) + "%" },
        { label: "Subject results", value: totalResults },
        { label: "Departments", value: depts.length },
        { label: "Top department", value: best ? esc(DEPARTMENTS[best.dept].short) : "—" }
      ]) +
      '<div class="table-responsive"><table class="table table-srms align-middle">' +
        "<thead><tr><th>Department</th><th>Students</th><th>Average score</th><th>Average GPA</th><th>Pass rate</th><th>Top student</th></tr></thead>" +
        "<tbody>" + tableRows.map(function (row) {
          return "<tr>" +
            '<td><span class="dept-badge">' + esc(row.dept) + "</span></td>" +
            "<td>" + row.students + "</td>" +
            "<td>" + row.average.toFixed(1) + "%</td>" +
            '<td class="fw-semibold">' + fmt(row.gpa) + "</td>" +
            "<td>" + row.passRate.toFixed(0) + "%</td>" +
            "<td>" + esc(row.top) + "</td>" +
          "</tr>";
        }).join("") + "</tbody></table></div>" +
      '<div class="chart-wrap mt-4"><canvas id="adminReportChart"></canvas></div>'
    );

    window.SRMSUI.makeChart("adminReportChart", {
      type: "bar",
      data: {
        labels: tableRows.map(function (r) { return r.dept; }),
        datasets: [{
          label: "Average score",
          data: tableRows.map(function (r) { return Number(r.average.toFixed(1)); }),
          backgroundColor: tableRows.map(function (r) { return DEPARTMENTS[r.dept].color; }),
          borderRadius: 7,
          maxBarThickness: 52
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, max: 100, ticks: { callback: function (v) { return v + "%"; }, stepSize: 25 }, grid: { color: "#eef2f7" } },
          x: { grid: { display: false } }
        }
      }
    });

    const rows = [["Department", "Students", "Average %", "Average GPA", "Pass rate", "Top student"]];
    tableRows.forEach(function (r) {
      rows.push([r.dept, r.students, r.average.toFixed(1), fmt(r.gpa), r.passRate.toFixed(0) + "%", r.top]);
    });
    currentReport = { rows: rows, filename: "NIYD_overall_report.csv" };
  }

  function generateReport() {
    const type = reportType.value;
    if (type === "student") generateStudentReport();
    else if (type === "class") generateClassReport();
    else if (type === "subject") generateSubjectReport();
    else generateOverallReport();
    reportRendered = true;
  }

  reportType.addEventListener("change", configureReportFilters);
  document.getElementById("generateReport").addEventListener("click", generateReport);

  document.getElementById("exportAdminReport").addEventListener("click", function () {
    if (!currentReport) {
      window.SRMSUI.toast("Generate a report before exporting.", "warning");
      return;
    }
    window.SRMSUI.downloadCSV(currentReport.filename, currentReport.rows);
    window.SRMSUI.toast("Report exported as CSV.");
  });

  document.getElementById("printAdminReport").addEventListener("click", function () {
    if (!currentReport) generateReport();
    window.print();
  });

  /* ---------- Grading scale ---------- */
  const scaleBody = document.getElementById("scaleBody");

  function renderScale() {
    const scale = window.SRMS.getScale().slice().sort(function (a, b) { return b.min - a.min; });
    scaleBody.innerHTML = scale.map(function (g) {
      return (
        "<tr>" +
          '<td><span class="grade-badge ' + gradeClass(g.point) + '">' + esc(g.grade) + "</span></td>" +
          '<td><input type="number" class="form-control form-control-sm scale-input" min="0" max="100" step="1" value="' + g.min + '" data-scale-min="' + esc(g.grade) + '" aria-label="Minimum marks for ' + esc(g.grade) + '"></td>' +
          '<td><input type="number" class="form-control form-control-sm scale-input" min="0" max="4" step="0.01" value="' + Number(g.point).toFixed(2) + '" data-scale-point="' + esc(g.grade) + '" aria-label="Grade point for ' + esc(g.grade) + '"></td>' +
          "<td>" + (Number(g.point) > 0 ? '<span class="pill pill-success">Pass</span>' : '<span class="pill pill-danger">Fail</span>') + "</td>" +
        "</tr>"
      );
    }).join("");
  }

  document.getElementById("saveScale").addEventListener("click", function () {
    const mins = Array.prototype.slice.call(scaleBody.querySelectorAll("[data-scale-min]"));
    const next = [];
    let error = "";

    mins.forEach(function (input) {
      const grade = input.getAttribute("data-scale-min");
      const pointInput = scaleBody.querySelector('[data-scale-point="' + grade + '"]');
      const min = Number(input.value);
      const point = Number(pointInput.value);
      if (!Number.isFinite(min) || min < 0 || min > 100) error = "Minimum marks must be between 0 and 100.";
      if (!Number.isFinite(point) || point < 0 || point > 4) error = "Grade points must be between 0 and 4.";
      next.push({ grade: grade, min: min, point: point });
    });

    const unique = {};
    next.forEach(function (g) { unique[g.min] = true; });
    if (Object.keys(unique).length !== next.length) error = "Each grade must have a unique minimum mark.";
    if (!next.some(function (g) { return g.min === 0; })) error = "One grade must start at 0%.";

    if (error) {
      window.SRMSUI.toast(error, "danger");
      return;
    }

    next.sort(function (a, b) { return b.min - a.min; });
    window.SRMS.saveScale(next);
    renderScale();
    updateOverview();
    if (reportRendered && !document.getElementById("pane-reports").hidden) generateReport();
    window.SRMSUI.toast("Grading scale updated across the portal.");
  });

  document.getElementById("resetScale").addEventListener("click", function () {
    if (!confirm("Restore the default NIYD grading scale?")) return;
    window.SRMS.resetScale();
    renderScale();
    updateOverview();
    if (reportRendered && !document.getElementById("pane-reports").hidden) generateReport();
    window.SRMSUI.toast("Default grading scale restored.", "info");
  });

  /* ---------- Assessment weightage ---------- */
  const weightSubject = document.getElementById("weightSubject");
  const weightBody = document.getElementById("weightBody");
  const weightSum = document.getElementById("weightSum");
  const weightSumPill = document.getElementById("weightSumPill");

  weightSubject.innerHTML = db.subjects.map(function (s) {
    return '<option value="' + esc(s.code) + '">' + esc(s.code) + " · " + esc(s.name) + "</option>";
  }).join("");

  function weightInputs() {
    return Array.prototype.slice.call(weightBody.querySelectorAll("[data-weight]"));
  }

  function readWeights() {
    return weightInputs().map(function (input) {
      return { id: input.getAttribute("data-weight"), weight: Number(input.value) };
    });
  }

  function updateWeightSummary() {
    const weights = readWeights();
    const sum = weights.reduce(function (total, item) {
      return total + (Number.isFinite(item.weight) ? item.weight : 0);
    }, 0);
    const balanced = Math.abs(sum - 100) < 0.01;

    weightSum.textContent = "Total weight: " + Math.round(sum * 10) / 10 + "%";
    weightSumPill.className = "pill " + (balanced ? "pill-success" : "pill-warn");
    weightSumPill.innerHTML = balanced
      ? '<i class="bi bi-check-circle"></i> Balanced'
      : '<i class="bi bi-exclamation-triangle"></i> Must total 100%';

    weights.forEach(function (item) {
      const bar = weightBody.querySelector('[data-share="' + item.id + '"]');
      if (!bar) return;
      const share = sum > 0 && Number.isFinite(item.weight) ? (item.weight / sum) * 100 : 0;
      bar.style.width = Math.max(0, Math.min(100, share)) + "%";
    });
  }

  function renderWeights() {
    const subject = window.SRMS.getSubject(weightSubject.value, db);
    if (!subject) return;

    document.getElementById("weightMeta").textContent =
      subject.code + " · " + subject.name + " · " + subject.department + " semester " + subject.semester +
      " · " + subject.credits + " credits";

    weightBody.innerHTML = subject.assessments.map(function (assessment) {
      return (
        "<tr>" +
          "<td>" +
            '<div class="fw-semibold" style="color:var(--srms-ink);font-size:.82rem">' + esc(assessment.title) + "</div>" +
            '<div style="font-size:.66rem;color:var(--srms-muted)">' + esc(assessment.id) + "</div>" +
          "</td>" +
          '<td><span class="pill pill-muted">' + esc(assessment.type) + "</span></td>" +
          '<td><input type="number" class="form-control form-control-sm weight-input" min="0" max="100" step="1" value="' + Number(assessment.weight) + '" data-weight="' + esc(assessment.id) + '" aria-label="Weight for ' + esc(assessment.title) + '"></td>' +
          '<td><div class="progress" style="width:120px"><div class="progress-bar" data-share="' + esc(assessment.id) + '" style="width:0%;background:var(--srms-primary)"></div></div></td>' +
        "</tr>"
      );
    }).join("");

    updateWeightSummary();
  }

  weightSubject.addEventListener("change", renderWeights);
  weightBody.addEventListener("input", updateWeightSummary);

  document.getElementById("normaliseWeights").addEventListener("click", function () {
    const weights = readWeights();
    const sum = weights.reduce(function (total, item) {
      return total + (Number.isFinite(item.weight) ? item.weight : 0);
    }, 0);
    if (sum <= 0) {
      window.SRMSUI.toast("Enter at least one weight before normalising.", "warning");
      return;
    }

    const exact = weights.map(function (item) {
      return (Number.isFinite(item.weight) ? item.weight : 0) / sum * 100;
    });
    const rounded = exact.map(function (value) { return Math.round(value * 10) / 10; });
    let biggest = 0;
    exact.forEach(function (value, index) { if (value > exact[biggest]) biggest = index; });
    const residual = Math.round((100 - rounded.reduce(function (a, b) { return a + b; }, 0)) * 10) / 10;
    rounded[biggest] = Math.round((rounded[biggest] + residual) * 10) / 10;

    weightInputs().forEach(function (input, index) { input.value = rounded[index]; });
    updateWeightSummary();
  });

  document.getElementById("saveWeights").addEventListener("click", function () {
    const subject = window.SRMS.getSubject(weightSubject.value, db);
    if (!subject) return;

    const weights = readWeights();
    let error = "";
    let sum = 0;
    weights.forEach(function (item) {
      if (!Number.isFinite(item.weight) || item.weight < 0 || item.weight > 100) {
        error = "Each weight must be between 0 and 100.";
      }
      sum += Number.isFinite(item.weight) ? item.weight : 0;
    });
    if (!error && Math.abs(sum - 100) > 0.01) error = "Assessment weights must add up to 100%.";

    if (error) {
      window.SRMSUI.toast(error, "danger");
      return;
    }

    subject.assessments.forEach(function (assessment) {
      const match = weights.find(function (item) { return item.id === assessment.id; });
      if (match) assessment.weight = Math.round(match.weight * 10) / 10;
    });
    window.SRMS.saveDB(db);
    renderWeights();
    updateOverview();
    if (reportRendered && !document.getElementById("pane-reports").hidden) generateReport();
    window.SRMSUI.toast("Assessment weights updated for " + subject.code + ".");
  });

  /* ---------- Exam schedule ---------- */
  const examsBody = document.getElementById("examsBody");
  const examModalEl = document.getElementById("examModal");
  const examModal = new bootstrap.Modal(examModalEl);
  const examForm = document.getElementById("examForm");

  function renderExams() {
    const exams = db.exams.slice().sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
    document.getElementById("scheduleMeta").textContent = exams.length + " exams scheduled · Fall 2026";
    examsBody.innerHTML = exams.length ? exams.map(function (exam) {
      const subject = window.SRMS.getSubject(exam.subjectCode, db);
      const invigilator = window.SRMS.getInstructor(exam.invigilator, db);
      return (
        "<tr>" +
          '<td class="fw-semibold" style="color:var(--srms-ink);white-space:nowrap">' + window.SRMS.formatDate(exam.date) + "</td>" +
          "<td>" + esc(exam.time) + "</td>" +
          "<td>" + esc(exam.subjectCode) + (subject ? '<div style="font-size:.68rem;color:var(--srms-muted)">' + esc(subject.name) + "</div>" : "") + "</td>" +
          "<td>" + esc(exam.hall) + "</td>" +
          "<td>" + esc(invigilator ? invigilator.name : "TBA") + "</td>" +
          '<td class="text-end no-print"><button class="btn btn-outline-srms btn-sm" data-delete-exam="' + esc(exam.id) + '" aria-label="Delete exam"><i class="bi bi-trash"></i></button></td>' +
        "</tr>"
      );
    }).join("") : '<tr><td colspan="6"><div class="empty-state"><i class="bi bi-calendar-x"></i><p>No exams scheduled.</p></div></td></tr>';
  }

  function formatTime(value) {
    const parts = String(value).split(":");
    const hours = Number(parts[0]);
    const minutes = Number(parts[1]);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return value;
    const suffix = hours >= 12 ? "PM" : "AM";
    const hour = hours % 12 || 12;
    return String(hour).padStart(2, "0") + ":" + String(minutes).padStart(2, "0") + " " + suffix;
  }

  function openExamModal() {
    examForm.reset();
    examForm.classList.remove("was-validated");
    document.getElementById("examSubject").innerHTML = db.subjects.map(function (s) {
      return '<option value="' + esc(s.code) + '">' + esc(s.code) + " · " + esc(s.name) + "</option>";
    }).join("");
    document.getElementById("examInvigilator").innerHTML = db.instructors.map(function (i) {
      return '<option value="' + esc(i.id) + '">' + esc(i.name) + "</option>";
    }).join("");
    document.getElementById("examDate").value = "2026-12-15";
    document.getElementById("examTime").value = "10:00";
    document.getElementById("examHall").value = "Hall A";
    examModal.show();
  }

  document.getElementById("addExamBtn").addEventListener("click", openExamModal);

  examForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!examForm.checkValidity()) {
      examForm.classList.add("was-validated");
      return;
    }
    db.exams.push({
      id: window.SRMS.uid("EX"),
      subjectCode: document.getElementById("examSubject").value,
      date: document.getElementById("examDate").value,
      time: formatTime(document.getElementById("examTime").value),
      hall: document.getElementById("examHall").value.trim(),
      invigilator: document.getElementById("examInvigilator").value
    });
    window.SRMS.saveDB(db);
    examModal.hide();
    renderExams();
    window.SRMSUI.toast("Exam added to the timetable.");
  });

  examsBody.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-delete-exam]");
    if (!btn) return;
    if (!confirm("Remove this exam from the timetable?")) return;
    const id = btn.getAttribute("data-delete-exam");
    db.exams = db.exams.filter(function (exam) { return exam.id !== id; });
    window.SRMS.saveDB(db);
    renderExams();
    window.SRMSUI.toast("Exam removed.", "info");
  });

  /* ---------- Boot ---------- */
  layout = window.SRMSUI.initLayout({
    onPane: function (paneId) {
      if (paneId === "pane-overview" && overviewDirty) {
        renderOverviewCharts();
        overviewDirty = false;
      }
      if (paneId === "pane-reports" && !reportRendered) {
        generateReport();
      }
    }
  });

  configureReportFilters();
  renderUsers();
  renderScale();
  renderWeights();
  renderExams();
  updateOverview();
})();