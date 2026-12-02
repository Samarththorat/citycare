/**
 * CityCare - Authentication & Role Protection (Phase 3)
 * Handles registration validation, login/logout, password visibility toggles,
 * role checks, and protected page access.
 *
 * NOTE: LocalStorage authentication is for demonstration only, not production security.
 */

const CityCareAuth = (() => {
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

  /**
   * Protect a page by verifying a valid session and optional allowed roles.
   * Redirects unauthenticated users to login.html with return URL.
   */
  function requireAuth(allowedRoles = ["citizen", "admin"]) {
    const session = window.CityCareApp.getSession();
    const currentFile = window.CityCareApp.getCurrentPageName();
    const search = window.location.search || "";
    const redirectTarget = encodeURIComponent(currentFile + search);

    if (!session) {
      window.location.replace(`login.html?redirect=${redirectTarget}&auth=required`);
      return null;
    }

    if (Array.isArray(allowedRoles) && !allowedRoles.includes(session.role)) {
      window.location.replace("index.html?unauthorized=1");
      return null;
    }

    return session;
  }

  /**
   * Initialize password visibility toggle buttons across forms.
   */
  function initPasswordToggles() {
    const toggleButtons = document.querySelectorAll("[data-toggle-password]");
    toggleButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-toggle-password");
        const input = document.getElementById(targetId);
        const icon = btn.querySelector("i");
        if (!input) return;

        const isPassword = input.type === "password";
        input.type = isPassword ? "text" : "password";
        btn.setAttribute("aria-label", isPassword ? "Hide password" : "Show password");

        if (icon) {
          icon.classList.toggle("bi-eye", !isPassword);
          icon.classList.toggle("bi-eye-slash", isPassword);
        }
      });
    });
  }

  /**
   * Delegate field validity styling to shared CityCareApp helper.
   */
  function setFieldValidity(inputEl, isValid, message = "") {
    return window.CityCareApp.setFieldValidity(inputEl, isValid, message);
  }

  /**
   * Handle Citizen Registration Page.
   */
  function initRegisterPage() {
    const form = document.getElementById("registerForm");
    if (!form) return;

    const alertBox = document.getElementById("registerAlert");
    const existingSession = window.CityCareApp.getSession();

    if (existingSession) {
      const signedInNotice = document.getElementById("alreadySignedInNotice");
      if (signedInNotice) {
        signedInNotice.classList.remove("d-none");
      }
    }

    const nameInput = document.getElementById("regName");
    const emailInput = document.getElementById("regEmail");
    const mobileInput = document.getElementById("regMobile");
    const passwordInput = document.getElementById("regPassword");
    const confirmInput = document.getElementById("regConfirmPassword");

    // Allow only digits in mobile input for clean UX
    if (mobileInput) {
      mobileInput.addEventListener("input", () => {
        mobileInput.value = mobileInput.value.replace(/\D/g, "").slice(0, 10);
      });
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (alertBox) alertBox.innerHTML = "";

      const name = nameInput.value.trim();
      const email = emailInput.value.trim().toLowerCase();
      const mobile = mobileInput.value.trim();
      const password = passwordInput.value;
      const confirmPassword = confirmInput.value;

      let valid = true;

      if (name.length < 2) {
        valid = setFieldValidity(nameInput, false, "Please enter your full name (at least 2 characters).") && valid;
      } else {
        setFieldValidity(nameInput, true);
      }

      if (!EMAIL_REGEX.test(email)) {
        valid = setFieldValidity(emailInput, false, "Please enter a valid email address.") && valid;
      } else {
        const users = window.CityCareApp.getUsers();
        const emailExists = users.some((u) => u.email.toLowerCase() === email);
        if (emailExists) {
          valid =
            setFieldValidity(
              emailInput,
              false,
              "This email is already registered. Please login instead."
            ) && valid;
        } else {
          setFieldValidity(emailInput, true);
        }
      }

      if (!INDIAN_MOBILE_REGEX.test(mobile)) {
        valid =
          setFieldValidity(
            mobileInput,
            false,
            "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9."
          ) && valid;
      } else {
        setFieldValidity(mobileInput, true);
      }

      if (password.length < 8) {
        valid =
          setFieldValidity(passwordInput, false, "Password must be at least 8 characters long.") &&
          valid;
      } else {
        setFieldValidity(passwordInput, true);
      }

      if (!confirmPassword || confirmPassword !== password) {
        valid =
          setFieldValidity(confirmInput, false, "Confirm password must match the password above.") &&
          valid;
      } else {
        setFieldValidity(confirmInput, true);
      }

      if (!valid) {
        window.CityCareApp.showAlert(
          alertBox,
          "Please fix the highlighted fields before creating your account.",
          "danger"
        );
        return;
      }

      const users = window.CityCareApp.getUsers();
      const nextNum = 1001 + users.length;
      const newUser = {
        userId: `USR-${nextNum}-${Date.now().toString().slice(-4)}`,
        name,
        email,
        mobile,
        password,
        role: "citizen",
        createdAt: new Date().toISOString(),
      };

      users.push(newUser);
      window.CityCareApp.saveUsers(users);

      window.CityCareApp.showAlert(
        alertBox,
        "Account created successfully! Redirecting to login...",
        "success"
      );

      form.reset();
      form.querySelectorAll(".is-valid").forEach((el) => el.classList.remove("is-valid"));

      setTimeout(() => {
        window.location.href = `login.html?registered=1&email=${encodeURIComponent(email)}`;
      }, 900);
    });
  }

  /**
   * Handle Login Page.
   */
  function initLoginPage() {
    const form = document.getElementById("loginForm");
    if (!form) return;

    const alertBox = document.getElementById("loginAlert");
    const emailInput = document.getElementById("loginEmail");
    const passwordInput = document.getElementById("loginPassword");
    const params = new URLSearchParams(window.location.search);

    if (params.get("registered") === "1") {
      window.CityCareApp.showAlert(
        alertBox,
        "Registration successful! Sign in with your email and password.",
        "success"
      );
    } else if (params.get("auth") === "required") {
      window.CityCareApp.showAlert(
        alertBox,
        "Please sign in to access that page.",
        "warning"
      );
    } else if (params.get("loggedOut") === "1") {
      window.CityCareApp.showAlert(
        alertBox,
        "You have been logged out safely.",
        "info"
      );
    }

    const prefillEmail = params.get("email");
    if (prefillEmail && emailInput) {
      emailInput.value = prefillEmail;
    }

    // Quick-fill demo credentials buttons for convenient testing
    document.querySelectorAll("[data-demo-email]").forEach((btn) => {
      btn.addEventListener("click", () => {
        emailInput.value = btn.getAttribute("data-demo-email") || "";
        passwordInput.value = btn.getAttribute("data-demo-password") || "";
        emailInput.classList.remove("is-invalid");
        passwordInput.classList.remove("is-invalid");
      });
    });

    const existingSession = window.CityCareApp.getSession();
    const signedInNotice = document.getElementById("alreadySignedInNotice");
    if (existingSession && signedInNotice) {
      signedInNotice.classList.remove("d-none");
      const nameTarget = signedInNotice.querySelector("[data-session-name]");
      if (nameTarget) nameTarget.textContent = existingSession.name;
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (alertBox) alertBox.innerHTML = "";

      const email = emailInput.value.trim().toLowerCase();
      const password = passwordInput.value;

      let valid = true;
      if (!EMAIL_REGEX.test(email)) {
        valid = setFieldValidity(emailInput, false, "Please enter a valid email address.") && valid;
      } else {
        setFieldValidity(emailInput, true);
      }

      if (!password || password.length < 8) {
        valid =
          setFieldValidity(passwordInput, false, "Password must be at least 8 characters.") &&
          valid;
      } else {
        setFieldValidity(passwordInput, true);
      }

      if (!valid) return;

      const users = window.CityCareApp.getUsers();
      const matchedUser = users.find(
        (u) => u.email.toLowerCase() === email && u.password === password
      );

      if (!matchedUser) {
        window.CityCareApp.showAlert(
          alertBox,
          "Invalid email or password. Please check your credentials and try again.",
          "danger"
        );
        passwordInput.value = "";
        passwordInput.focus();
        return;
      }

      window.CityCareApp.setSession(matchedUser);
      window.CityCareApp.syncNavbarAuth();

      window.CityCareApp.showAlert(
        alertBox,
        `Welcome back, ${matchedUser.name}! Redirecting...`,
        "success"
      );

      const redirectTarget = params.get("redirect");
      setTimeout(() => {
        if (redirectTarget) {
          window.location.href = decodeURIComponent(redirectTarget);
        } else if (matchedUser.role === "admin") {
          window.location.href = "admin.html";
        } else {
          window.location.href = "complaints.html";
        }
      }, 650);
    });
  }

  /**
   * Handle Citizen/Admin Profile Page (Phase 8).
   */
  function initProfilePage() {
    const form = document.getElementById("profileForm");
    if (!form) return;

    const session = requireAuth(["citizen", "admin"]);
    if (!session) return;

    const alertBox = document.getElementById("profileAlert");
    const nameInput = document.getElementById("profileName");
    const emailInput = document.getElementById("profileEmail");
    const mobileInput = document.getElementById("profileMobile");
    const regDateEl = document.getElementById("profileRegDate");
    const avatarEl = document.getElementById("profileAvatar");
    const displayNameEl = document.getElementById("profileDisplayName");
    const displayRoleEl = document.getElementById("profileRoleBadge");
    const notifListEl = document.getElementById("profileNotifList");

    function loadProfileData() {
      const activeSession = window.CityCareApp.getSession();
      if (!activeSession) return;

      const users = window.CityCareApp.getUsers();
      const userRecord =
        users.find((u) => u.userId === activeSession.userId) || activeSession;

      const initials = (userRecord.name || "CC")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("");

      if (avatarEl) avatarEl.textContent = initials || "CC";
      if (displayNameEl) displayNameEl.textContent = userRecord.name;
      if (displayRoleEl) {
        displayRoleEl.textContent = userRecord.role === "admin" ? "Admin" : "Citizen";
        displayRoleEl.className = `badge rounded-pill ${
          userRecord.role === "admin" ? "cc-role-badge-admin" : "cc-role-badge-citizen"
        }`;
      }

      nameInput.value = userRecord.name || "";
      emailInput.value = userRecord.email || "";
      mobileInput.value = userRecord.mobile || "";
      if (regDateEl) {
        regDateEl.textContent = window.CityCareApp.formatDate(
          userRecord.createdAt || activeSession.loginAt
        );
      }

      // Compute complaint stats for this user
      const myComplaints = window.CityCareApp
        .getComplaints()
        .filter((c) => c.userId === activeSession.userId);
      const resolvedCount = myComplaints.filter((c) => c.status === "Resolved").length;

      document.getElementById("profileStatTotal").textContent = myComplaints.length;
      document.getElementById("profileStatResolved").textContent = resolvedCount;

      renderProfileNotifications(activeSession.userId);
    }

    function renderProfileNotifications(userId) {
      if (!notifListEl) return;
      const items = window.CityCareApp.getNotifications(userId);
      const esc = window.CityCareApp.escapeHtml;

      if (!items.length) {
        notifListEl.innerHTML = `
          <div class="text-center py-4 small text-secondary">
            <i class="bi bi-bell-slash d-block fs-4 mb-2" aria-hidden="true"></i>
            No notifications yet.
          </div>
        `;
        return;
      }

      notifListEl.innerHTML = items
        .slice(0, 8)
        .map((n) => {
          const link = n.complaintId
            ? `track-issue.html?id=${encodeURIComponent(n.complaintId)}`
            : "complaints.html";
          return `
            <a
              href="${link}"
              class="list-group-item list-group-item-action ${n.read ? "" : "cc-notif-item is-unread"}"
              data-profile-notif="${esc(n.id)}"
            >
              <div class="d-flex justify-content-between align-items-center gap-2">
                <strong class="small">${esc(n.title)}</strong>
                <span class="cc-notif-time">${window.CityCareApp.formatDate(n.createdAt)}</span>
              </div>
              <div class="small text-secondary mt-1">${esc(n.message)}</div>
            </a>
          `;
        })
        .join("");
    }

    if (mobileInput) {
      mobileInput.addEventListener("input", () => {
        mobileInput.value = mobileInput.value.replace(/\D/g, "").slice(0, 10);
      });
    }

    if (notifListEl) {
      notifListEl.addEventListener("click", (event) => {
        const item = event.target.closest("[data-profile-notif]");
        if (item) {
          window.CityCareApp.markNotificationRead(item.getAttribute("data-profile-notif"));
        }
      });
    }

    const markReadBtn = document.getElementById("profileMarkReadBtn");
    if (markReadBtn) {
      markReadBtn.addEventListener("click", () => {
        window.CityCareApp.markAllNotificationsRead(session.userId);
        renderProfileNotifications(session.userId);
        window.CityCareApp.showToast("All notifications marked as read.", "info");
      });
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (alertBox) alertBox.innerHTML = "";

      const activeSession = window.CityCareApp.getSession();
      if (!activeSession) {
        requireAuth(["citizen", "admin"]);
        return;
      }

      const nextName = nameInput.value.trim();
      const nextMobile = mobileInput.value.trim();

      let valid = true;
      if (nextName.length < 2) {
        valid =
          setFieldValidity(nameInput, false, "Full name must be at least 2 characters.") && valid;
      } else {
        setFieldValidity(nameInput, true);
      }

      if (!INDIAN_MOBILE_REGEX.test(nextMobile)) {
        valid =
          setFieldValidity(
            mobileInput,
            false,
            "Enter a valid 10-digit Indian mobile number starting with 6–9."
          ) && valid;
      } else {
        setFieldValidity(mobileInput, true);
      }

      if (!valid) return;

      const users = window.CityCareApp.getUsers();
      const idx = users.findIndex((u) => u.userId === activeSession.userId);
      if (idx !== -1) {
        users[idx].name = nextName;
        users[idx].mobile = nextMobile;
        window.CityCareApp.saveUsers(users);
        window.CityCareApp.setSession(users[idx]);
      } else {
        window.CityCareApp.setSession({
          ...activeSession,
          name: nextName,
          mobile: nextMobile,
        });
      }

      window.CityCareApp.syncNavbarAuth();
      loadProfileData();

      window.CityCareApp.showAlert(alertBox, "Profile details updated successfully.", "success");
      window.CityCareApp.showToast("Profile saved.", "success");
    });

    loadProfileData();
  }

  return {
    EMAIL_REGEX,
    INDIAN_MOBILE_REGEX,
    requireAuth,
    initPasswordToggles,
    initRegisterPage,
    initLoginPage,
    initProfilePage,
  };
})();

window.CityCareAuth = CityCareAuth;

document.addEventListener("DOMContentLoaded", () => {
  CityCareAuth.initPasswordToggles();
  CityCareAuth.initRegisterPage();
  CityCareAuth.initLoginPage();
  CityCareAuth.initProfilePage();
});
