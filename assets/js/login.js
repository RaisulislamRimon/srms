/* =========================================================
   NIYD SRMS — role-based login
   Demo credentials:
     Student     STU001 / student123
     Instructor  INS001 / teacher123
     Admin       admin  / admin123
   ========================================================= */
(function () {
  "use strict";

  const REDIRECT = {
    student: "student-dashboard.html",
    instructor: "instructor-dashboard.html",
    admin: "admin-dashboard.html"
  };

  const COPY = {
    student: {
      label: "Student ID",
      placeholder: "e.g. STU001",
      icon: "bi-person-badge",
      hint: 'Demo student: <code>STU001</code> / <code>student123</code>'
    },
    instructor: {
      label: "Instructor ID",
      placeholder: "e.g. INS001",
      icon: "bi-person-video3",
      hint: 'Demo instructor: <code>INS001</code> / <code>teacher123</code>'
    },
    admin: {
      label: "Admin username",
      placeholder: "admin",
      icon: "bi-shield-lock",
      hint: 'Demo admin: <code>admin</code> / <code>admin123</code>'
    }
  };

  const existing = window.SRMS.getSession();
  if (existing && REDIRECT[existing.role]) {
    location.replace(REDIRECT[existing.role]);
    return;
  }

  const params = new URLSearchParams(location.search);
  let role = REDIRECT[params.get("role")] ? params.get("role") : "student";

  const form = document.getElementById("loginForm");
  const idInput = document.getElementById("loginId");
  const passInput = document.getElementById("loginPass");
  const idLabel = document.getElementById("idLabel");
  const idIcon = document.getElementById("idIcon");
  const demoBox = document.getElementById("demoBox");
  const errorBox = document.getElementById("authError");
  const errorText = document.getElementById("authErrorText");
  const roleButtons = document.querySelectorAll("[data-role]");

  function hideError() {
    errorBox.classList.remove("show");
  }

  function showError(message) {
    errorText.textContent = message;
    errorBox.classList.remove("show");
    void errorBox.offsetWidth;
    errorBox.classList.add("show");
    passInput.classList.add("is-invalid");
  }

  function setRole(next) {
    role = next;
    roleButtons.forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-role") === next);
    });
    const copy = COPY[next];
    idLabel.textContent = copy.label;
    idInput.placeholder = copy.placeholder;
    idIcon.className = "bi " + copy.icon;
    demoBox.innerHTML = copy.hint;
    hideError();
    idInput.classList.remove("is-invalid");
    passInput.classList.remove("is-invalid");
  }

  roleButtons.forEach(function (btn) {
    btn.addEventListener("click", function () { setRole(btn.getAttribute("data-role")); });
  });

  setRole(role);

  document.getElementById("togglePass").addEventListener("click", function () {
    const isPassword = passInput.type === "password";
    passInput.type = isPassword ? "text" : "password";
    this.innerHTML = '<i class="bi ' + (isPassword ? "bi-eye-slash" : "bi-eye") + '"></i>';
    this.setAttribute("aria-label", isPassword ? "Hide password" : "Show password");
  });

  [idInput, passInput].forEach(function (input) {
    input.addEventListener("input", hideError);
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const id = idInput.value.trim();
    const password = passInput.value;

    if (!id || !password) {
      showError("Please enter both your ID and password.");
      return;
    }

    if (role === "admin") {
      if (id.toLowerCase() === "admin" && password === "admin123") {
        window.SRMS.setSession({ role: "admin", id: "admin", name: "Administrator" });
        location.href = REDIRECT.admin;
      } else {
        showError("Invalid admin credentials. Use admin / admin123.");
      }
      return;
    }

    if (role === "instructor") {
      const instructor = window.SRMS.getInstructor(id);
      if (!instructor) {
        showError("No instructor found with that ID. Try INS001.");
      } else if (password !== "teacher123") {
        showError("Incorrect password. Demo password is teacher123.");
      } else {
        window.SRMS.setSession({
          role: "instructor",
          id: instructor.id,
          name: instructor.name,
          department: instructor.department
        });
        location.href = REDIRECT.instructor;
      }
      return;
    }

    const student = window.SRMS.getStudent(id);
    if (!student) {
      showError("No student found with that ID. Try STU001.");
    } else if (password !== "student123") {
      showError("Incorrect password. Demo password is student123.");
    } else {
      window.SRMS.setSession({
        role: "student",
        id: student.id,
        name: student.name,
        department: student.department
      });
      location.href = REDIRECT.student;
    }
  });
})();
