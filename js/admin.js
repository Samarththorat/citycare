/**
 * CityCare - Admin Dashboard & Analytics (Upgraded Phase 7)
 * Enforces admin-only protection, renders Chart.js category & monthly analytics,
 * tracks overdue complaints, exports CSV, and manages status history, remarks, and resolution proofs.
 */

document.addEventListener("DOMContentLoaded", () => {
  const session = window.CityCareAuth.requireAuth(["admin"]);
  if (!session) return;

  initAdminDashboard(session);
});

/**
 * Pure helper: compute complaint counts per category in CityCareApp.CATEGORIES order.
 */
function computeCategoryAnalytics(complaints, categories = window.CityCareApp.CATEGORIES) {
  const counts = {};
  categories.forEach((cat) => {
    counts[cat] = 0;
  });
  complaints.forEach((item) => {
    const key = categories.includes(item.category) ? item.category : "Other";
    counts[key] = (counts[key] || 0) + 1;
  });
  return {
    labels: categories,
    values: categories.map((cat) => counts[cat] || 0),
  };
}

/**
 * Pure helper: group submitted and resolved complaints chronologically by YYYY-MM.
 */
function computeMonthlyTrends(complaints) {
  const buckets = new Map();

  complaints.forEach((item) => {
    const rawDate = item.submittedDate || item.incidentDate;
    if (!rawDate) return;
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return;

    const year = d.getFullYear();
    const monthIdx = d.getMonth();
    const sortKey = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", { month: "short", year: "numeric" });

    if (!buckets.has(sortKey)) {
      buckets.set(sortKey, { label, submitted: 0, resolved: 0 });
    }

    function initExtendedAdminModules() {
      const wardList = document.getElementById("adminWardList");
      const wardSearch = document.getElementById("adminWardSearch");
      const wardStatus = document.getElementById("adminWardStatusFilter");
      const addWardBtn = document.getElementById("adminAddWardBtn");
      const wardModalEl = document.getElementById("adminWardModal");
      const wardModal = wardModalEl && typeof bootstrap !== "undefined"
        ? bootstrap.Modal.getOrCreateInstance(wardModalEl)
        : null;
      const wardForm = document.getElementById("adminWardForm");

      function renderWards() {
        if (!wardList) return;
        const query = window.CityCareApp.normalizeText(wardSearch?.value || "");
        const status = wardStatus?.value || "All";
        const wards = window.CityCareApp.getWards().filter((ward) => {
          const matchesQuery = !query || window.CityCareApp.normalizeText(`${ward.wardName} ${ward.wardNumber} ${ward.area}`).includes(query);
          const matchesStatus = status === "All" || (status === "Active" ? ward.active : !ward.active);
          return matchesQuery && matchesStatus;
        });
        if (!wards.length) {
          wardList.innerHTML = '<div class="col-12 text-secondary small">No wards match the current filters.</div>';
          return;
        }
        wardList.innerHTML = wards.map((ward) => {
          const complaints = window.CityCareApp.getComplaints().filter((item) => item.wardId === ward.wardId);
          const resolved = complaints.filter((item) => item.status === "Resolved").length;
          const percent = complaints.length ? Math.round((resolved / complaints.length) * 100) : 0;
          const categories = {};
          complaints.forEach((item) => { categories[item.category] = (categories[item.category] || 0) + 1; });
          const common = Object.entries(categories).sort((a,b) => b[1]-a[1])[0]?.[0] || "None";
          return `
            <div class="col-12 col-xl-6">
              <article class="cc-panel-card p-3 h-100">
                <div class="d-flex justify-content-between gap-2">
                  <div><span class="badge ${ward.active ? "text-bg-success" : "text-bg-secondary"}">${ward.active ? "Active" : "Inactive"}</span><h3 class="h6 fw-bold mt-2 mb-1">${window.CityCareApp.escapeHtml(ward.wardName)}</h3></div>
                  <div class="dropdown">
                    <button class="btn btn-sm btn-outline-secondary" type="button" data-bs-toggle="dropdown" aria-label="Ward actions"><i class="bi bi-three-dots-vertical"></i></button>
                    <ul class="dropdown-menu dropdown-menu-end">
                      <li><button class="dropdown-item" type="button" data-edit-ward="${ward.wardId}">Edit</button></li>
                      <li><button class="dropdown-item" type="button" data-toggle-ward="${ward.wardId}">${ward.active ? "Deactivate" : "Activate"}</button></li>
                      <li><button class="dropdown-item text-danger" type="button" data-delete-ward="${ward.wardId}">Delete</button></li>
                    </ul>
                  </div>
                </div>
                <div class="small text-secondary">${window.CityCareApp.escapeHtml(ward.area)}</div>
                <div class="row g-2 mt-2 small">
                  <div class="col-4"><strong>${complaints.length}</strong><div class="text-secondary">Total</div></div>
                  <div class="col-4"><strong>${resolved}</strong><div class="text-secondary">Resolved</div></div>
                  <div class="col-4"><strong>${percent}%</strong><div class="text-secondary">Resolution</div></div>
                </div>
                <div class="small mt-2"><span class="text-secondary">Most common:</span> ${window.CityCareApp.escapeHtml(common)}</div>
              </article>
            </div>`;
        }).join("");
      }

      if (addWardBtn) addWardBtn.addEventListener("click", () => {
        wardForm.reset();
        document.getElementById("adminWardId").value = "";
        document.getElementById("adminWardActive").checked = true;
        document.getElementById("adminWardModalLabel").textContent = "Add Demonstration Ward";
        wardModal?.show();
      });

      if (wardForm) wardForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const id = document.getElementById("adminWardId").value;
        const number = document.getElementById("adminWardNumber").value.trim();
        const name = document.getElementById("adminWardName").value.trim();
        const area = document.getElementById("adminWardArea").value.trim();
        if (!number || !name || !area) return;
        const wards = window.CityCareApp.getWards();
        const record = {
          wardId: id || `WARD-${String(Date.now()).slice(-6)}`,
          wardName: name,
          wardNumber: number,
          area,
          description: document.getElementById("adminWardDescription").value.trim(),
          active: document.getElementById("adminWardActive").checked,
        };
        const index = wards.findIndex((ward) => ward.wardId === id);
        if (index >= 0) wards[index] = record;
        else wards.push(record);
        window.CityCareApp.saveWards(wards);
        wardModal?.hide();
        renderWards();
        populateMapWardFilter();
        window.CityCareApp.showToast(id ? "Ward updated." : "Ward added.", "success");
      });

      if (wardList) wardList.addEventListener("click", (event) => {
        const editBtn = event.target.closest("[data-edit-ward]");
        const toggleBtn = event.target.closest("[data-toggle-ward]");
        const deleteBtn = event.target.closest("[data-delete-ward]");
        const wards = window.CityCareApp.getWards();
        if (editBtn) {
          const ward = wards.find((item) => item.wardId === editBtn.dataset.editWard);
          if (!ward) return;
          document.getElementById("adminWardId").value = ward.wardId;
          document.getElementById("adminWardNumber").value = ward.wardNumber;
          document.getElementById("adminWardName").value = ward.wardName;
          document.getElementById("adminWardArea").value = ward.area;
          document.getElementById("adminWardDescription").value = ward.description || "";
          document.getElementById("adminWardActive").checked = ward.active;
          document.getElementById("adminWardModalLabel").textContent = "Edit Demonstration Ward";
          wardModal?.show();
        } else if (toggleBtn) {
          const ward = wards.find((item) => item.wardId === toggleBtn.dataset.toggleWard);
          if (ward) ward.active = !ward.active;
          window.CityCareApp.saveWards(wards);
          renderWards();
          populateMapWardFilter();
        } else if (deleteBtn) {
          const wardId = deleteBtn.dataset.deleteWard;
          if (!window.confirm("Delete this demonstration ward? Linked complaints will remain but lose no complaint data.")) return;
          window.CityCareApp.saveWards(wards.filter((ward) => ward.wardId !== wardId));
          renderWards();
          populateMapWardFilter();
        }
      });
      wardSearch?.addEventListener("input", renderWards);
      wardStatus?.addEventListener("change", renderWards);

      let adminMap = null;
      let adminMapLayer = null;
      const mapEl = document.getElementById("adminComplaintMap");
      if (mapEl && typeof L !== "undefined") {
        try {
          adminMap = L.map(mapEl).setView([19.0760, 72.8777], 11);
          L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom:19,
            attribution:"&copy; OpenStreetMap contributors"
          }).addTo(adminMap);
          adminMapLayer = L.layerGroup().addTo(adminMap);
        } catch (error) {
          mapEl.innerHTML = '<div class="cc-map-fallback">Map unavailable. Complaint management remains usable.</div>';
        }
      }

      function renderAdminMap() {
        if (!adminMapLayer) return;
        adminMapLayer.clearLayers();
        const category = document.getElementById("adminMapCategoryFilter")?.value || "All";
        const status = document.getElementById("adminMapStatusFilter")?.value || "All";
        const ward = document.getElementById("adminMapWardFilter")?.value || "All";
        const bounds = [];
        window.CityCareApp.getComplaints().filter((item) =>
          (category === "All" || item.category === category) &&
          (status === "All" || item.status === status) &&
          (ward === "All" || item.wardId === ward)
        ).forEach((item) => {
          if (!Number.isFinite(Number(item.latitude)) || !Number.isFinite(Number(item.longitude))) return;
          const lat = Number(item.latitude);
          const lng = Number(item.longitude);
          const marker = L.circleMarker([lat,lng], { radius:7, color:"#FFFFFF", weight:2, fillColor:"#2563EB", fillOpacity:0.9 })
            .bindPopup(`<strong>${window.CityCareApp.escapeHtml(item.title)}</strong><br>${window.CityCareApp.escapeHtml(item.complaintId)} • ${window.CityCareApp.escapeHtml(item.status)}<br>${window.CityCareApp.escapeHtml(item.category)} • Ward ${window.CityCareApp.escapeHtml(item.wardId || "Not selected")}`);
          adminMapLayer.addLayer(marker);
          bounds.push([lat,lng]);
        });
        if (bounds.length) adminMap?.fitBounds(bounds, { maxZoom:14, padding:[20,20] });
      }

      function populateMapWardFilter() {
        const select = document.getElementById("adminMapWardFilter");
        if (!select) return;
        const value = select.value || "All";
        select.innerHTML = '<option value="All">All Wards</option>' + window.CityCareApp.getWards().map((ward) =>
          `<option value="${ward.wardId}">${window.CityCareApp.escapeHtml(ward.wardName)}</option>`
        ).join("");
        select.value = window.CityCareApp.getWards().some((ward) => ward.wardId === value) ? value : "All";
      }

      ["adminMapCategoryFilter","adminMapStatusFilter","adminMapWardFilter"].forEach((id) => {
        document.getElementById(id)?.addEventListener("change", renderAdminMap);
      });

      function renderFeedbackAnalytics() {
        const feedback = window.CityCareApp.getComplaints().map((item) => item.feedback).filter((item) => item && Number(item.rating) >= 1);
        const ratings = [1,2,3,4,5].map((rating) => feedback.filter((item) => item.rating === rating).length);
        const average = feedback.length ? (feedback.reduce((sum,item) => sum + item.rating,0) / feedback.length).toFixed(1) : "0.0";
        const stats = document.getElementById("adminFeedbackStats");
        if (stats) stats.innerHTML = `
          <div class="col-6"><div class="cc-stat-card p-3"><div class="small text-secondary">Average rating</div><div class="h4 mb-0">${average} / 5</div></div></div>
          <div class="col-6"><div class="cc-stat-card p-3"><div class="small text-secondary">Total feedback</div><div class="h4 mb-0">${feedback.length}</div></div></div>
          ${[5,4,3,2,1].map((rating) => `<div class="col-4"><div class="small"><i class="bi bi-star-fill text-warning"></i> ${rating}: <strong>${ratings[rating-1]}</strong></div></div>`).join("")}`;
        const canvas = document.getElementById("adminFeedbackChart");
        if (canvas && typeof Chart !== "undefined") {
          if (canvas.dataset.instance) Chart.getChart(canvas)?.destroy();
          new Chart(canvas, {
            type:"bar",
            data:{ labels:["1 Star","2 Stars","3 Stars","4 Stars","5 Stars"], datasets:[{ label:"Feedback", data:ratings, backgroundColor:["#EF4444","#F97316","#F59E0B","#84CC16","#16A34A"], borderRadius:6 }]},
            options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true, ticks:{ precision:0 } } } }
          });
        }
        const list = document.getElementById("adminSatisfactionList");
        if (list) {
          const wards = window.CityCareApp.getWards();
          const departmentRows = window.CityCareApp.CATEGORIES.map((category) => {
            const matching = window.CityCareApp.getComplaints().filter((item) => item.category === category && item.feedback?.rating);
            const avg = matching.length ? (matching.reduce((sum,item) => sum + Number(item.feedback.rating),0)/matching.length).toFixed(1) : "—";
            return `<tr><td>${window.CityCareApp.escapeHtml(category)}</td><td>${avg}</td><td>${matching.length}</td></tr>`;
          }).join("");
          const wardRows = wards.map((ward) => {
            const matching = window.CityCareApp.getComplaints().filter((item) => item.wardId === ward.wardId && item.feedback?.rating);
            const avg = matching.length ? (matching.reduce((sum,item) => sum + Number(item.feedback.rating),0)/matching.length).toFixed(1) : "—";
            return `<tr><td>${window.CityCareApp.escapeHtml(ward.wardName)}</td><td>${avg}</td><td>${matching.length}</td></tr>`;
          }).join("");
          list.innerHTML = `<table class="table table-sm align-middle mb-0"><thead><tr><th>Ward / Department</th><th>Average</th><th>Feedback</th></tr></thead><tbody>${wardRows}${departmentRows}</tbody></table>`;
        }
      }

      renderWards();
      populateMapWardFilter();
      renderAdminMap();
      renderFeedbackAnalytics();
    }
    const bucket = buckets.get(sortKey);
    bucket.submitted += 1;
    if (item.status === "Resolved") {
      bucket.resolved += 1;
    }
  });

  const sortedKeys = Array.from(buckets.keys()).sort();
  return {
    labels: sortedKeys.map((k) => buckets.get(k).label),
    submitted: sortedKeys.map((k) => buckets.get(k).submitted),
    resolved: sortedKeys.map((k) => buckets.get(k).resolved),
  };
}

function initAdminDashboard(session) {
  const ALL_STATUSES = ["Pending", "Under Review", "In Progress", "Resolved", "Rejected"];
  const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

  const sidebarNameEl = document.getElementById("adminSidebarName");
  if (sidebarNameEl) sidebarNameEl.textContent = session.name;

  const sidebarLogoutBtn = document.getElementById("adminSidebarLogoutBtn");
  if (sidebarLogoutBtn) {
    sidebarLogoutBtn.addEventListener("click", () => {
      window.CityCareApp.clearSession();
      window.location.href = "login.html?loggedOut=1";
    });
  }

  const alertBox = document.getElementById("adminAlert");
  const tbodyEl = document.getElementById("adminComplaintsTbody");
  const emptyStateEl = document.getElementById("adminEmptyState");
  const tableCountEl = document.getElementById("adminTableCount");

  const searchInput = document.getElementById("adminSearchInput");
  const categoryFilter = document.getElementById("adminCategoryFilter");
  const statusFilter = document.getElementById("adminStatusFilter");
  const sortSelect = document.getElementById("adminSortSelect");
  const dateFromInput = document.getElementById("adminDateFrom");
  const dateToInput = document.getElementById("adminDateTo");
  const resetBtn = document.getElementById("adminResetFiltersBtn");
  const exportCsvBtn = document.getElementById("adminExportCsvBtn");

  const hasBootstrap = typeof bootstrap !== "undefined";
  const viewModalEl = document.getElementById("adminViewModal");
  const viewModal =
    viewModalEl && hasBootstrap ? bootstrap.Modal.getOrCreateInstance(viewModalEl) : null;
  const editModalEl = document.getElementById("adminEditModal");
  const editModal =
    editModalEl && hasBootstrap ? bootstrap.Modal.getOrCreateInstance(editModalEl) : null;
  const deleteModalEl = document.getElementById("adminDeleteModal");
  const deleteModal =
    deleteModalEl && hasBootstrap ? bootstrap.Modal.getOrCreateInstance(deleteModalEl) : null;

  const editForm = document.getElementById("adminEditForm");
  const editDateInput = document.getElementById("adminEditIncidentDate");
  const editProofInput = document.getElementById("adminEditProofInput");
  const editProofWrap = document.getElementById("adminEditProofWrap");
  const editProofPreview = document.getElementById("adminEditProofPreview");
  const editProofMeta = document.getElementById("adminEditProofMeta");
  const removeProofBtn = document.getElementById("adminRemoveProofBtn");

  const todayStr = new Date().toISOString().split("T")[0];
  if (editDateInput) editDateInput.max = todayStr;
  if (dateFromInput) dateFromInput.max = todayStr;
  if (dateToInput) dateToInput.max = todayStr;

  const adminSidebarEl = document.getElementById("adminSidebarNav");
  if (adminSidebarEl && hasBootstrap) {
    adminSidebarEl.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener("click", () => {
        if (adminSidebarEl.classList.contains("show")) {
          bootstrap.Collapse.getOrCreateInstance(adminSidebarEl).hide();
        }
      });
    });
  }

  const confirmDeleteBtn = document.getElementById("adminConfirmDeleteBtn");
  let pendingDeleteId = "";
  let editProofDataUrl = "";
  let lastFilteredComplaints = [];
  let categoryChartInstance = null;
  let monthlyChartInstance = null;

  function ensureAdminSession() {
    const active = window.CityCareApp.getSession();
    if (!active || active.role !== "admin") {
      window.CityCareAuth.requireAuth(["admin"]);
      return false;
    }
    return true;
  }

  function getReporterLabel(userId) {
    const users = window.CityCareApp.getUsers();
    const user = users.find((u) => u.userId === userId);
    return user ? `${user.name} (${user.email})` : userId;
  }

  function updateAdminStats(complaints) {
    document.getElementById("adminStatTotal").textContent = complaints.length;
    document.getElementById("adminStatPending").textContent = complaints.filter(
      (c) => c.status === "Pending"
    ).length;
    document.getElementById("adminStatReview").textContent = complaints.filter(
      (c) => c.status === "Under Review"
    ).length;
    document.getElementById("adminStatProgress").textContent = complaints.filter(
      (c) => c.status === "In Progress"
    ).length;
    document.getElementById("adminStatResolved").textContent = complaints.filter(
      (c) => c.status === "Resolved"
    ).length;
    document.getElementById("adminStatOverdue").textContent = complaints.filter((c) =>
      window.CityCareApp.isComplaintOverdue(c)
    ).length;
  }

  /**
   * Render / update interactive Chart.js Category & Monthly Trends charts.
   */
  function renderCharts(filteredComplaints) {
    if (typeof Chart === "undefined") return;

    const isDark = window.CityCareApp.getTheme() === "dark";
    const textColor = isDark ? "#CBD5E1" : "#475569";
    const gridColor = isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(15, 23, 42, 0.08)";

    const catCanvas = document.getElementById("adminCategoryChart");
    if (catCanvas) {
      const catStats = computeCategoryAnalytics(filteredComplaints);
      if (categoryChartInstance) categoryChartInstance.destroy();

      categoryChartInstance = new Chart(catCanvas, {
        type: "doughnut",
        data: {
          labels: catStats.labels,
          datasets: [
            {
              data: catStats.values,
              backgroundColor: [
                "#2563EB",
                "#16A34A",
                "#0EA5E9",
                "#F59E0B",
                "#6366F1",
                "#EF4444",
                "#64748B",
              ],
              borderWidth: 2,
              borderColor: isDark ? "#111827" : "#FFFFFF",
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              labels: { color: textColor, boxWidth: 12, padding: 14 },
            },
          },
          cutout: "60%",
        },
      });
    }

    const monthlyCanvas = document.getElementById("adminMonthlyChart");
    if (monthlyCanvas) {
      const trend = computeMonthlyTrends(filteredComplaints);
      if (monthlyChartInstance) monthlyChartInstance.destroy();

      monthlyChartInstance = new Chart(monthlyCanvas, {
        type: "bar",
        data: {
          labels: trend.labels.length ? trend.labels : ["No Data"],
          datasets: [
            {
              label: "Submitted",
              data: trend.submitted.length ? trend.submitted : [0],
              backgroundColor: "#2563EB",
              borderRadius: 6,
            },
            {
              label: "Resolved",
              data: trend.resolved.length ? trend.resolved : [0],
              backgroundColor: "#16A34A",
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: {
              ticks: { color: textColor },
              grid: { display: false },
            },
            y: {
              beginAtZero: true,
              ticks: { color: textColor, precision: 0 },
              grid: { color: gridColor },
            },
          },
          plugins: {
            legend: {
              labels: { color: textColor, boxWidth: 12 },
            },
          },
        },
      });
    }
  }

  function renderAdminDashboard() {
    const allComplaints = window.CityCareApp.getComplaints();
    updateAdminStats(allComplaints);

    const filtered = window.CityCareApp.filterAndSortComplaints(allComplaints, {
      query: searchInput.value,
      category: categoryFilter.value,
      status: statusFilter.value,
      sort: sortSelect.value,
      dateFrom: dateFromInput ? dateFromInput.value : "",
      dateTo: dateToInput ? dateToInput.value : "",
      searchFields: ["complaintId", "title"],
    });

    lastFilteredComplaints = filtered;
    tableCountEl.textContent = `${filtered.length} complaint${filtered.length === 1 ? "" : "s"}`;
    renderCharts(filtered);

    if (!filtered.length) {
      tbodyEl.innerHTML = "";
      emptyStateEl.classList.remove("d-none");
      emptyStateEl.innerHTML = window.CityCareApp.renderEmptyState({
        icon: "bi-inbox",
        title: "No Complaints Match Filters",
        message: "Try clearing the search box, date range, or category/status filters.",
        wrapperClass: "",
        actionHtml: `<button type="button" class="btn btn-outline-primary cc-btn-outline" id="adminInlineResetBtn">Reset Filters</button>`,
      });
      const inlineReset = document.getElementById("adminInlineResetBtn");
      if (inlineReset) inlineReset.addEventListener("click", resetFilters);
      return;
    }

    emptyStateEl.classList.add("d-none");
    emptyStateEl.innerHTML = "";

    const esc = window.CityCareApp.escapeHtml;
    tbodyEl.innerHTML = filtered
      .map((item) => {
        const overdue = window.CityCareApp.isComplaintOverdue(item);
        const daysOpen = window.CityCareApp.getDaysOpen(item);
        const statusOptions = ALL_STATUSES.map(
          (st) =>
            `<option value="${esc(st)}" ${item.status === st ? "selected" : ""}>${esc(st)}</option>`
        ).join("");

        return `
          <tr>
            <td>
              <span class="fw-bold text-primary-blue">#${esc(item.complaintId)}</span>
              <div class="small text-secondary">${window.CityCareApp.formatDate(item.submittedDate)}</div>
              ${
                overdue
                  ? `<span class="cc-overdue-badge mt-1"><i class="bi bi-clock-history me-1" aria-hidden="true"></i>Overdue (${daysOpen}d)</span>`
                  : ""
              }
            </td>
            <td>
              <div class="d-flex align-items-center gap-2">
                <img
                  src="${esc(item.image || window.CityCareApp.DEFAULT_IMAGE)}"
                  alt="${esc(item.title)}"
                  class="cc-admin-thumb"
                />
                <div>
                  <div class="fw-semibold">${esc(item.title)}</div>
                  <div class="small text-secondary">
                    Incident: ${window.CityCareApp.formatDate(item.incidentDate)} &bull; ${item.upvotes || 0} upvotes
                  </div>
                </div>
              </div>
            </td>
            <td><span class="cc-issue-category">${esc(item.category)}</span></td>
            <td class="small">
              <div class="fw-medium">${esc(item.locality)}</div>
              <div class="text-secondary">${esc(item.city)}</div>
            </td>
            <td>
              <select
                class="form-select form-select-sm cc-status-select"
                data-status-id="${esc(item.complaintId)}"
                aria-label="Update status for ${esc(item.complaintId)}"
              >
                ${statusOptions}
              </select>
            </td>
            <td class="text-end text-nowrap">
              <button
                type="button"
                class="btn btn-sm btn-outline-primary me-1"
                data-admin-view="${esc(item.complaintId)}"
                title="View Details"
              >
                <i class="bi bi-eye" aria-hidden="true"></i>
              </button>
              <button
                type="button"
                class="btn btn-sm btn-outline-secondary me-1"
                data-admin-edit="${esc(item.complaintId)}"
                title="Edit Complaint & Remarks"
              >
                <i class="bi bi-pencil-square" aria-hidden="true"></i>
              </button>
              <button
                type="button"
                class="btn btn-sm btn-outline-danger"
                data-admin-delete="${esc(item.complaintId)}"
                title="Delete Complaint"
              >
                <i class="bi bi-trash" aria-hidden="true"></i>
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function updateComplaintStatus(complaintId, newStatus) {
    if (!ensureAdminSession()) return;
    if (!ALL_STATUSES.includes(newStatus)) return;

    const complaints = window.CityCareApp.getComplaints();
    const target = complaints.find((c) => c.complaintId === complaintId);
    if (!target) return;

    const oldStatus = target.status;
    if (oldStatus === newStatus) return;

    const nowIso = new Date().toISOString();
    const remarkText = `Status updated from ${oldStatus} to ${newStatus} by ${session.name}.`;
    target.status = newStatus;
    target.statusHistory = Array.isArray(target.statusHistory) ? target.statusHistory : [];
    target.statusHistory.push({
      status: newStatus,
      updatedAt: nowIso,
      updatedBy: session.name || "CityCare Admin",
      remarks: remarkText,
    });

    window.CityCareApp.saveComplaints(complaints);

    window.CityCareApp.addNotification({
      userId: target.userId,
      complaintId: target.complaintId,
      title: "Complaint Status Updated",
      message: `Your complaint "${target.title}" (#${target.complaintId}) moved from ${oldStatus} to ${newStatus}.`,
      type: newStatus === "Resolved" ? "success" : newStatus === "Rejected" ? "danger" : "info",
    });

    window.CityCareApp.showToast(
      `#${complaintId} status updated to ${newStatus}.`,
      newStatus === "Rejected" ? "warning" : "success"
    );
    initExtendedAdminModules();
    renderAdminDashboard();
  }

  function openViewModal(complaintId) {
    const item = window.CityCareApp
      .getComplaints()
      .find((c) => c.complaintId === complaintId);
    if (!item || !viewModal) return;

    const esc = window.CityCareApp.escapeHtml;
    const statusMeta = window.CityCareApp.getStatusMeta(item.status);
    const overdueBadge = window.CityCareApp.isComplaintOverdue(item)
      ? `<span class="cc-overdue-badge"><i class="bi bi-clock-history me-1" aria-hidden="true"></i>Overdue (${window.CityCareApp.getDaysOpen(item)}d)</span>`
      : "";

    const historyHtml = (item.statusHistory || [])
      .slice()
      .reverse()
      .map((entry) => {
        const meta = window.CityCareApp.getStatusMeta(entry.status);
        return `
          <div class="cc-history-item">
            <div class="d-flex justify-content-between align-items-center gap-2 mb-1">
              <span class="cc-status-pill ${meta.className}">${esc(entry.status)}</span>
              <span class="small text-secondary">${window.CityCareApp.formatDateTime(entry.updatedAt)}</span>
            </div>
            <div class="small">${esc(entry.remarks || "")}</div>
            <div class="cc-history-actor mt-1">By: ${esc(entry.updatedBy || "Admin")}</div>
          </div>
        `;
      })
      .join("");

    document.getElementById("adminViewId").textContent = `#${item.complaintId}`;
    document.getElementById("adminViewModalLabel").textContent = item.title;
    document.getElementById("adminViewTrackLink").href = `track-issue.html?id=${encodeURIComponent(
      item.complaintId
    )}`;

    document.getElementById("adminViewModalBody").innerHTML = `
      <img
        src="${esc(item.image || window.CityCareApp.DEFAULT_IMAGE)}"
        alt="${esc(item.title)}"
        class="cc-modal-img mb-3"
      />
      <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
        <span class="cc-issue-category">${esc(item.category)}</span>
        <span class="cc-status-pill ${statusMeta.className}">
          <i class="bi ${statusMeta.icon}" aria-hidden="true"></i>${esc(item.status)}
        </span>
        ${overdueBadge}
      </div>
      <p class="mb-3">${esc(item.description)}</p>
      <div class="row g-3 small bg-light p-3 rounded-3 border mb-3">
        <div class="col-sm-6">
          <div class="text-secondary">Reporter</div>
          <div class="fw-semibold text-dark">${esc(getReporterLabel(item.userId))}</div>
        </div>
        <div class="col-sm-6">
          <div class="text-secondary">Location</div>
          <div class="fw-semibold text-dark">${esc(item.locality)}, ${esc(item.city)}</div>
        </div>
        <div class="col-12">
          <div class="text-secondary">Complete Address</div>
          <div class="fw-semibold text-dark">${esc(item.address)}</div>
        </div>
        <div class="col-sm-6">
          <div class="text-secondary">Incident Date</div>
          <div class="fw-semibold text-dark">${window.CityCareApp.formatDate(item.incidentDate)}</div>
        </div>
        <div class="col-sm-6">
          <div class="text-secondary">Submitted Date &amp; Time</div>
          <div class="fw-semibold text-dark">${window.CityCareApp.formatDateTime(item.submittedDate)}</div>
        </div>
      </div>
      ${
        item.adminRemarks
          ? `<div class="cc-remarks-box mb-3">
              <div class="small fw-bold text-primary-blue mb-1">Admin Remarks</div>
              <div class="small">${esc(item.adminRemarks)}</div>
            </div>`
          : ""
      }
      ${
        item.resolutionProof
          ? `<div class="mb-3">
              <div class="small fw-bold text-secondary-green mb-2">Resolution Proof Image</div>
              <img src="${esc(item.resolutionProof)}" alt="Resolution proof" class="cc-proof-img" />
            </div>`
          : ""
      }
      <h3 class="h6 fw-bold text-uppercase text-secondary mb-2">Status History</h3>
      <div class="cc-history-list">${historyHtml}</div>
    `;

    viewModal.show();
  }

  function clearEditProofPreview() {
    editProofDataUrl = "";
    if (editProofInput) editProofInput.value = "";
    if (editProofWrap) editProofWrap.classList.add("d-none");
    if (editProofPreview) editProofPreview.src = "#";
  }

  function openEditModal(complaintId) {
    const item = window.CityCareApp
      .getComplaints()
      .find((c) => c.complaintId === complaintId);
    if (!item || !editModal) return;

    editForm.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
    document.getElementById("adminEditIdLabel").textContent = `#${item.complaintId}`;
    document.getElementById("adminEditComplaintId").value = item.complaintId;
    document.getElementById("adminEditTitle").value = item.title;
    document.getElementById("adminEditCategory").value = item.category;
    document.getElementById("adminEditStatus").value = item.status;
    document.getElementById("adminEditIncidentDate").value = item.incidentDate;
    document.getElementById("adminEditCity").value = item.city;
    document.getElementById("adminEditLocality").value = item.locality;
    const wardSelect = document.getElementById("adminEditWard");
    if (wardSelect) {
      wardSelect.innerHTML = '<option value="">No Ward Selected</option>' + window.CityCareApp.getWards().map((ward) =>
        `<option value="${ward.wardId}" ${item.wardId === ward.wardId ? "selected" : ""}>${window.CityCareApp.escapeHtml(ward.wardName)}</option>`
      ).join("");
    }
    document.getElementById("adminEditAddress").value = item.address;
    document.getElementById("adminEditDescription").value = item.description;
    document.getElementById("adminEditRemarks").value = item.adminRemarks || "";

    if (item.resolutionProof) {
      editProofDataUrl = item.resolutionProof;
      if (editProofPreview) editProofPreview.src = item.resolutionProof;
      if (editProofMeta) editProofMeta.textContent = "Existing resolution proof attached";
      if (editProofWrap) editProofWrap.classList.remove("d-none");
    } else {
      clearEditProofPreview();
    }

    editModal.show();
  }

  if (editProofInput) {
    editProofInput.addEventListener("change", async () => {
      const file = editProofInput.files?.[0];
      if (!file) return;

      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        window.CityCareApp.showToast("Select a JPG, PNG, or WEBP proof image.", "danger");
        editProofInput.value = "";
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        window.CityCareApp.showToast("Resolution proof exceeds 5 MB.", "danger");
        editProofInput.value = "";
        return;
      }

      try {
        if (editProofWrap) editProofWrap.classList.remove("d-none");
        if (editProofMeta) editProofMeta.textContent = "Compressing proof image...";
        const res = await window.CityCareApp.compressImageFile(file, {
          maxWidth: 900,
          maxHeight: 900,
          quality: 0.75,
        });
        editProofDataUrl = res.dataUrl;
        if (editProofPreview) editProofPreview.src = editProofDataUrl;
        if (editProofMeta) {
          editProofMeta.textContent = `${file.name} (${Math.max(1, Math.round(res.compressedSize / 1024))} KB)`;
        }
      } catch (err) {
        clearEditProofPreview();
        window.CityCareApp.showToast(err.message || "Failed to process image.", "danger");
      }
    });
  }

  if (removeProofBtn) {
    removeProofBtn.addEventListener("click", clearEditProofPreview);
  }

  if (editForm) {
    editForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!ensureAdminSession()) return;

      const complaintId = document.getElementById("adminEditComplaintId").value;
      const titleEl = document.getElementById("adminEditTitle");
      const categoryEl = document.getElementById("adminEditCategory");
      const statusEl = document.getElementById("adminEditStatus");
      const dateEl = document.getElementById("adminEditIncidentDate");
      const cityEl = document.getElementById("adminEditCity");
      const localityEl = document.getElementById("adminEditLocality");
      const addressEl = document.getElementById("adminEditAddress");
      const descEl = document.getElementById("adminEditDescription");
      const remarksEl = document.getElementById("adminEditRemarks");

      const title = titleEl.value.trim();
      const category = categoryEl.value;
      const status = statusEl.value;
      const incidentDate = dateEl.value;
      const city = cityEl.value.trim();
      const locality = localityEl.value.trim();
      const address = addressEl.value.trim();
      const description = descEl.value.trim();
      const adminRemarks = remarksEl ? remarksEl.value.trim() : "";

      let valid = true;
      const check = (el, cond) => {
        el.classList.toggle("is-invalid", !cond);
        if (!cond) valid = false;
      };

      check(titleEl, title.length >= 5 && title.length <= 120);
      check(dateEl, Boolean(incidentDate) && incidentDate <= todayStr);
      check(cityEl, city.length >= 2);
      check(localityEl, locality.length >= 2);
      check(addressEl, address.length >= 5);
      check(descEl, description.length >= 10);

      if (!valid) return;

      const complaints = window.CityCareApp.getComplaints();
      const target = complaints.find((c) => c.complaintId === complaintId);
      if (!target) return;

      const previousStatus = target.status;
      const previousRemarks = target.adminRemarks || "";
      const previousProof = target.resolutionProof || "";

      target.title = title;
      target.category = category;
      target.status = status;
      target.incidentDate = incidentDate;
      target.city = city;
      target.locality = locality;
      target.wardId = document.getElementById("adminEditWard")?.value || "";
      target.address = address;
      target.description = description;
      target.adminRemarks = adminRemarks;
      target.resolutionProof = editProofDataUrl;
      if (status === "Resolved") {
        target.resolutionRemarks = adminRemarks || target.resolutionRemarks || "";
        target.resolvedAt = target.resolvedAt || new Date().toISOString();
      }

      target.statusHistory = Array.isArray(target.statusHistory) ? target.statusHistory : [];
      if (
        previousStatus !== status ||
        previousRemarks !== adminRemarks ||
        previousProof !== editProofDataUrl
      ) {
        target.statusHistory.push({
          status,
          updatedAt: new Date().toISOString(),
          updatedBy: session.name || "CityCare Admin",
          remarks:
            adminRemarks ||
            (previousStatus !== status
              ? `Status updated from ${previousStatus} to ${status}.`
              : "Complaint details/proof updated by Admin."),
        });
      }

      try {
        window.CityCareApp.saveComplaints(complaints);
      } catch (storageError) {
        window.CityCareApp.showToast(
          "Storage quota exceeded. Remove or use a smaller proof image.",
          "danger"
        );
        return;
      }

      window.CityCareApp.addNotification({
        userId: target.userId,
        complaintId: target.complaintId,
        title:
          previousStatus !== status ? "Complaint Status Updated" : "Complaint Remarks Updated",
        message:
          previousStatus !== status
            ? `Your complaint "${target.title}" (#${target.complaintId}) status changed to ${status}.`
            : `Admin updated remarks/details for complaint #${target.complaintId}.`,
        type: status === "Resolved" ? "success" : "info",
      });

      editModal?.hide();
      renderAdminDashboard();
      window.CityCareApp.showAlert(
        alertBox,
        `Complaint #${complaintId} updated successfully.`,
        "success"
      );
      window.CityCareApp.showToast(`Saved changes to #${complaintId}.`, "success");
    });
  }

  function resetFilters() {
    searchInput.value = "";
    categoryFilter.value = "All";
    statusFilter.value = "All";
    sortSelect.value = "newest";
    if (dateFromInput) dateFromInput.value = "";
    if (dateToInput) dateToInput.value = "";
    renderAdminDashboard();
  }

  if (exportCsvBtn) {
    exportCsvBtn.addEventListener("click", () => {
      if (!lastFilteredComplaints.length) {
        window.CityCareApp.showToast("No complaints available to export.", "warning");
        return;
      }
      const dateTag = new Date().toISOString().slice(0, 10);
      window.CityCareApp.exportComplaintsToCsv(
        lastFilteredComplaints,
        `citycare-complaints-${dateTag}.csv`
      );
      window.CityCareApp.showToast(
        `Exported ${lastFilteredComplaints.length} complaint(s) to CSV.`,
        "success"
      );
    });
  }

  tbodyEl.addEventListener("change", (event) => {
    const statusSelect = event.target.closest("[data-status-id]");
    if (!statusSelect) return;
    updateComplaintStatus(statusSelect.getAttribute("data-status-id"), statusSelect.value);
  });

  tbodyEl.addEventListener("click", (event) => {
    const viewBtn = event.target.closest("[data-admin-view]");
    if (viewBtn) {
      openViewModal(viewBtn.getAttribute("data-admin-view"));
      return;
    }

    const editBtn = event.target.closest("[data-admin-edit]");
    if (editBtn) {
      openEditModal(editBtn.getAttribute("data-admin-edit"));
      return;
    }

    const deleteBtn = event.target.closest("[data-admin-delete]");
    if (deleteBtn && deleteModal) {
      pendingDeleteId = deleteBtn.getAttribute("data-admin-delete") || "";
      document.getElementById("adminDeleteIdText").textContent = `#${pendingDeleteId}`;
      deleteModal.show();
    }
  });

  if (confirmDeleteBtn) {
    confirmDeleteBtn.addEventListener("click", () => {
      if (!ensureAdminSession() || !pendingDeleteId) return;

      const complaints = window.CityCareApp.getComplaints();
      const filtered = complaints.filter((c) => c.complaintId !== pendingDeleteId);
      window.CityCareApp.saveComplaints(filtered);

      window.CityCareApp.showAlert(
        alertBox,
        `Complaint #${pendingDeleteId} has been deleted permanently.`,
        "info"
      );
      window.CityCareApp.showToast(`Deleted #${pendingDeleteId}.`, "warning");

      pendingDeleteId = "";
      deleteModal?.hide();
      renderAdminDashboard();
    });
  }

  [searchInput, categoryFilter, statusFilter, sortSelect, dateFromInput, dateToInput]
    .filter(Boolean)
    .forEach((control) => {
      control.addEventListener("input", renderAdminDashboard);
      control.addEventListener("change", renderAdminDashboard);
    });

  resetBtn.addEventListener("click", resetFilters);

  document.addEventListener("cc-theme-changed", () => {
    renderCharts(lastFilteredComplaints);
  });

  renderAdminDashboard();
}
