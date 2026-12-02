/**
 * CityCare - My Complaints, Track Issue & Community Issues (Upgraded Phases 5 & 6)
 * Reuses CityCareApp helpers for synchronized LocalStorage complaints, full status history,
 * admin remarks, resolution proof images, community upvoting, and privacy protection.
 */

document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("myComplaintsGrid")) {
    initMyComplaintsPage();
  }
  if (document.getElementById("trackSearchForm")) {
    initTrackIssuePage();
  }
  if (document.getElementById("communityIssuesGrid")) {
    initCommunityIssuesPage();
  }
  initFeedbackInteractions();
});

/**
 * Shared filter/sort wrapper delegating to CityCareApp.
 */
function filterAndSortComplaints(complaints, options) {
  return window.CityCareApp.filterAndSortComplaints(complaints, options);
}

/**
 * Shared empty state wrapper delegating to CityCareApp.
 */
function renderEmptyState(options) {
  return window.CityCareApp.renderEmptyState(options);
}

function initFeedbackInteractions() {
  document.addEventListener("submit", (event) => {
    const form = event.target.closest(".cc-feedback-form");
    if (!form) return;
    event.preventDefault();
    const complaintId = form.dataset.feedbackId;
    const ratingInput = form.querySelector('input[type="radio"]:checked');
    const rating = ratingInput ? Number(ratingInput.value) : 0;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      window.CityCareApp.showToast("Please select a rating between 1 and 5.", "danger");
      return;
    }
    const session = window.CityCareApp.getSession();
    const complaints = window.CityCareApp.getComplaints();
    const complaint = complaints.find((item) => item.complaintId === complaintId);
    if (!session || !complaint || complaint.userId !== session.userId || complaint.status !== "Resolved") {
      window.CityCareApp.showToast("Feedback is only available to the complaint owner after resolution.", "danger");
      return;
    }
    complaint.feedback = {
      rating,
      satisfaction: form.elements.satisfaction.value,
      serviceQuality: form.elements.serviceQuality.value,
      comments: form.elements.comments.value.trim(),
      submittedAt: complaint.feedback?.submittedAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    try {
      window.CityCareApp.saveComplaints(complaints);
      window.CityCareApp.showToast("Citizen feedback saved successfully.", "success");
    } catch (error) {
      window.CityCareApp.showToast("Could not save feedback. Browser storage may be full.", "danger");
    }
  });

  document.addEventListener("click", (event) => {
    const image = event.target.closest("[data-zoom-image]");
    if (!image) return;
    const modalHtml = document.createElement("div");
    modalHtml.className = "modal fade";
    modalHtml.innerHTML = `
      <div class="modal-dialog modal-xl modal-dialog-centered">
        <div class="modal-content border-0 shadow">
          <div class="modal-body p-2"><button type="button" class="btn-close float-end" data-bs-dismiss="modal" aria-label="Close"></button><img src="${image.src}" alt="${image.alt}" class="w-100 rounded" /></div>
        </div>
      </div>`;
    document.body.appendChild(modalHtml);
    const modal = bootstrap.Modal.getOrCreateInstance(modalHtml);
    modalHtml.addEventListener("hidden.bs.modal", () => modalHtml.remove());
    modal.show();
  });
}

/**
 * Build reusable status history + admin remarks + resolution proof HTML fragment.
 * When isPublicView is true, actor names are generalized to protect citizen privacy.
 */
function buildComplaintExtrasHtml(item, { isPublicView = false } = {}) {
  const esc = window.CityCareApp.escapeHtml;
  const remarksHtml = item.adminRemarks
    ? `
      <div class="cc-remarks-box mt-3">
        <div class="small fw-bold text-primary-blue mb-1">
          <i class="bi bi-chat-left-text-fill me-1" aria-hidden="true"></i>Official Admin Remarks
        </div>
        <div class="small text-body">${esc(item.adminRemarks)}</div>
      </div>
    `
    : "";

  const proofHtml = item.resolutionProof
    ? `
      <div class="mt-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <div class="small fw-bold text-secondary-green">
            <i class="bi bi-patch-check-fill me-1" aria-hidden="true"></i>Before and After Resolution
          </div>
          <span class="cc-verification-badge"><i class="bi bi-shield-check"></i>Resolution verified</span>
        </div>
        <div class="cc-before-after-grid">
          <div class="cc-comparison-panel">
            <div class="small fw-bold text-uppercase text-secondary mb-2">Before Resolution</div>
            <img src="${esc(item.image || window.CityCareApp.DEFAULT_IMAGE)}" alt="Before resolution: ${esc(item.title)}" data-zoom-image />
            <div class="small text-secondary mt-2"><strong>Reported:</strong> ${window.CityCareApp.formatDate(item.incidentDate)}</div>
            <div class="small text-body mt-1">${esc(item.description)}</div>
          </div>
          <div class="cc-comparison-panel">
            <div class="small fw-bold text-uppercase text-secondary mb-2">After Resolution</div>
            <img src="${esc(item.resolutionProof)}" alt="After resolution: ${esc(item.title)}" data-zoom-image />
            <div class="small text-secondary mt-2"><strong>Resolved:</strong> ${window.CityCareApp.formatDate(item.resolvedAt || item.statusHistory?.at(-1)?.updatedAt)}</div>
            <div class="small text-body mt-1">${esc(item.resolutionRemarks || item.adminRemarks || "Municipal resolution completed.")}</div>
          </div>
        </div>
      </div>
    `
    : "";

  const session = window.CityCareApp.getSession();
  let feedbackHtml = "";
  if (!isPublicView && item.status === "Resolved" && session && item.userId === session.userId) {
    const existingFeedback = item.feedback || {};
    const currentRating = Number(existingFeedback.rating) || 0;
    feedbackHtml = `
      <div class="mt-4 cc-panel-card p-3">
        <h3 class="h6 fw-bold mb-2"><i class="bi bi-star-fill text-warning me-2" aria-hidden="true"></i>Citizen Resolution Feedback</h3>
        <form class="cc-feedback-form" data-feedback-id="${esc(item.complaintId)}" novalidate>
          <div class="mb-3">
            <label class="form-label cc-form-label d-block">Rating (1 to 5)</label>
            <div class="cc-star-rating" aria-label="Five star rating">
              ${[5,4,3,2,1].map((rating) => `
                <input type="radio" name="rating-${esc(item.complaintId)}" id="rating-${esc(item.complaintId)}-${rating}" value="${rating}" ${currentRating === rating ? "checked" : ""} required />
                <label for="rating-${esc(item.complaintId)}-${rating}" title="${rating} stars"><i class="bi bi-star-fill"></i></label>
              `).join("")}
            </div>
          </div>
          <div class="row g-3 mb-3">
            <div class="col-md-6">
              <label class="form-label cc-form-label" for="satisfaction-${esc(item.complaintId)}">Resolution satisfaction</label>
              <select class="form-select" id="satisfaction-${esc(item.complaintId)}" name="satisfaction" required>
                ${["Very satisfied","Satisfied","Neutral","Dissatisfied","Very dissatisfied"].map((value) => `<option ${existingFeedback.satisfaction === value ? "selected" : ""}>${esc(value)}</option>`).join("")}
              </select>
            </div>
            <div class="col-md-6">
              <label class="form-label cc-form-label" for="service-${esc(item.complaintId)}">Service quality</label>
              <select class="form-select" id="service-${esc(item.complaintId)}" name="serviceQuality" required>
                ${["Excellent","Good","Average","Poor","Very poor"].map((value) => `<option ${existingFeedback.serviceQuality === value ? "selected" : ""}>${esc(value)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="mb-3">
            <label class="form-label cc-form-label" for="comments-${esc(item.complaintId)}">Comments</label>
            <textarea class="form-control" id="comments-${esc(item.complaintId)}" name="comments" maxlength="500" placeholder="Share optional feedback...">${esc(existingFeedback.comments || "")}</textarea>
          </div>
          <button type="submit" class="btn btn-primary cc-btn-primary btn-sm">
            <i class="bi bi-send me-1" aria-hidden="true"></i>${existingFeedback.rating ? "Update Feedback" : "Submit Feedback"}
          </button>
        </form>
      </div>
    `;
  }

  const historyList = Array.isArray(item.statusHistory) ? [...item.statusHistory] : [];
  const historyHtml = historyList.length
    ? `
      <div class="mt-4">
        <h3 class="h6 fw-bold text-uppercase text-secondary mb-3">Complete Status History</h3>
        <div class="cc-history-list">
          ${historyList
            .slice()
            .reverse()
            .map((entry) => {
              const meta = window.CityCareApp.getStatusMeta(entry.status);
              const actor = isPublicView
                ? entry.updatedBy && entry.updatedBy.toLowerCase().includes("admin")
                  ? "Municipal Admin"
                  : "Citizen / System"
                : entry.updatedBy || "CityCare System";

              return `
                <div class="cc-history-item">
                  <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                    <span class="cc-status-pill ${meta.className}">
                      <i class="bi ${meta.icon}" aria-hidden="true"></i>${esc(entry.status)}
                    </span>
                    <span class="small text-secondary">
                      <i class="bi bi-clock me-1" aria-hidden="true"></i>${window.CityCareApp.formatDateTime(entry.updatedAt)}
                    </span>
                  </div>
                  <div class="small text-body mt-1">${esc(entry.remarks || "Status updated.")}</div>
                  <div class="cc-history-actor mt-1">Updated by: ${esc(actor)}</div>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `
    : "";

  return `${remarksHtml}${proofHtml}${feedbackHtml}${historyHtml}`;
}

/* ==========================================================================
   PHASE 5A: MY COMPLAINTS PAGE (complaints.html)
   ========================================================================== */
function initMyComplaintsPage() {
  const session = window.CityCareAuth.requireAuth(["citizen", "admin"]);
  if (!session) return;

  const gridEl = document.getElementById("myComplaintsGrid");
  const alertBox = document.getElementById("myComplaintsAlert");
  const searchInput = document.getElementById("mySearchInput");
  const categoryFilter = document.getElementById("myCategoryFilter");
  const statusFilter = document.getElementById("myStatusFilter");
  const sortSelect = document.getElementById("mySortSelect");
  const resetBtn = document.getElementById("myResetFiltersBtn");

  const hasBootstrap = typeof bootstrap !== "undefined";
  const detailsModalEl = document.getElementById("complaintDetailsModal");
  const detailsModal =
    detailsModalEl && hasBootstrap ? bootstrap.Modal.getOrCreateInstance(detailsModalEl) : null;
  const cancelModalEl = document.getElementById("cancelConfirmModal");
  const cancelModal =
    cancelModalEl && hasBootstrap ? bootstrap.Modal.getOrCreateInstance(cancelModalEl) : null;
  const confirmCancelBtn = document.getElementById("confirmCancelBtn");
  let pendingCancelId = "";

  const params = new URLSearchParams(window.location.search);
  const submittedId = params.get("submitted");
  if (submittedId) {
    window.CityCareApp.showAlert(
      alertBox,
      `Your complaint ${submittedId} has been submitted and is currently Pending review.`,
      "success"
    );
  }

  function getUserComplaints() {
    return window.CityCareApp
      .getComplaints()
      .filter((c) => c.userId === session.userId);
  }

  function updateSummaryStats(mine) {
    document.getElementById("myStatTotal").textContent = mine.length;
    document.getElementById("myStatPending").textContent = mine.filter(
      (c) => c.status === "Pending"
    ).length;
    document.getElementById("myStatProgress").textContent = mine.filter(
      (c) => c.status === "In Progress" || c.status === "Under Review"
    ).length;
    document.getElementById("myStatResolved").textContent = mine.filter(
      (c) => c.status === "Resolved"
    ).length;
  }

  function openComplaintDetails(complaintId) {
    const item = getUserComplaints().find((c) => c.complaintId === complaintId);
    if (!item || !detailsModal) return;

    const statusMeta = window.CityCareApp.getStatusMeta(item.status);
    const esc = window.CityCareApp.escapeHtml;
    const overdueBadge = window.CityCareApp.isComplaintOverdue(item)
      ? `<span class="cc-overdue-badge"><i class="bi bi-exclamation-circle-fill me-1" aria-hidden="true"></i>Overdue (${window.CityCareApp.getDaysOpen(item)}d)</span>`
      : "";

    document.getElementById("modalComplaintId").textContent = `#${item.complaintId}`;
    document.getElementById("complaintDetailsModalLabel").textContent = item.title;
    document.getElementById("modalTrackBtn").href = `track-issue.html?id=${encodeURIComponent(
      item.complaintId
    )}`;

    document.getElementById("complaintDetailsModalBody").innerHTML = `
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
      <div class="row g-3 small bg-light p-3 rounded-3 border">
        <div class="col-sm-6">
          <div class="text-secondary">Location</div>
          <div class="fw-semibold text-dark">${esc(item.locality)}, ${esc(item.city)}${item.wardId ? ` • ${esc(window.CityCareApp.getWards().find((ward) => ward.wardId === item.wardId)?.wardName || "Ward")}` : ""}</div>
        </div>
        <div class="col-sm-6">
          <div class="text-secondary">Full Street Address</div>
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
      ${buildComplaintExtrasHtml(item, { isPublicView: false })}
    `;

    detailsModal.show();
  }

  function renderMyComplaints() {
    const mine = getUserComplaints();
    updateSummaryStats(mine);

    if (!mine.length) {
      gridEl.innerHTML = renderEmptyState({
        icon: "bi-megaphone",
        title: "No Complaints Submitted Yet",
        message: "You haven't reported any civic issues yet. Submit your first report to help improve your neighborhood.",
        actionHtml: `<a href="report-issue.html" class="btn btn-primary cc-btn-primary">Report Your First Issue</a>`,
      });
      return;
    }

    const filtered = filterAndSortComplaints(mine, {
      query: searchInput.value,
      category: categoryFilter.value,
      status: statusFilter.value,
      sort: sortSelect.value,
      searchFields: ["title", "complaintId"],
    });

    if (!filtered.length) {
      gridEl.innerHTML = renderEmptyState({
        icon: "bi-search",
        title: "No Matching Complaints",
        message: "Try adjusting your search keywords or clearing your active category/status filters.",
        actionHtml: `<button type="button" class="btn btn-outline-primary cc-btn-outline" id="inlineResetMyBtn">Clear Filters</button>`,
      });
      const inlineReset = document.getElementById("inlineResetMyBtn");
      if (inlineReset) inlineReset.addEventListener("click", resetFilters);
      return;
    }

    const esc = window.CityCareApp.escapeHtml;
    gridEl.innerHTML = filtered
      .map((item) => {
        const statusMeta = window.CityCareApp.getStatusMeta(item.status);
        const canCancel = item.status === "Pending";
        const overdue = window.CityCareApp.isComplaintOverdue(item);

        return `
          <div class="col-12 col-md-6 col-xl-4">
            <article class="cc-issue-card h-100 d-flex flex-column">
              <div class="cc-issue-img-wrap">
                <img
                  src="${esc(item.image || window.CityCareApp.DEFAULT_IMAGE)}"
                  alt="${esc(item.title)}"
                  class="cc-issue-img"
                  loading="lazy"
                />
                <span class="cc-status-badge ${statusMeta.className}">${esc(item.status)}</span>
                ${
                  overdue
                    ? `<span class="cc-overdue-card-tag"><i class="bi bi-clock-history me-1" aria-hidden="true"></i>Overdue</span>`
                    : ""
                }
              </div>
              <div class="cc-issue-body d-flex flex-column flex-grow-1">
                <div class="d-flex align-items-center justify-content-between gap-2 mb-2">
                  <span class="cc-issue-category">${esc(item.category)}</span>
                  <span class="cc-issue-id">#${esc(item.complaintId)}</span>
                </div>
                <h2 class="cc-issue-title mb-3">${esc(item.title)}</h2>
                <ul class="cc-issue-meta list-unstyled mb-4">
                  <li class="mb-1">
                    <i class="bi bi-geo-alt text-primary-blue me-2" aria-hidden="true"></i>
                    ${esc(item.locality)}, ${esc(item.city)}
                  </li>
                  <li>
                    <i class="bi bi-calendar3 text-primary-blue me-2" aria-hidden="true"></i>
                    Reported ${window.CityCareApp.formatDate(item.submittedDate)}
                  </li>
                </ul>
                <div class="mt-auto d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    class="btn btn-outline-primary cc-btn-details flex-grow-1"
                    data-view-id="${esc(item.complaintId)}"
                  >
                    View Details
                  </button>
                  <a
                    href="track-issue.html?id=${encodeURIComponent(item.complaintId)}"
                    class="btn btn-light border"
                    title="Track complaint timeline"
                    aria-label="Track ${esc(item.complaintId)}"
                  >
                    <i class="bi bi-geo-alt" aria-hidden="true"></i>
                  </a>
                  ${
                    canCancel
                      ? `<button
                          type="button"
                          class="btn btn-outline-danger"
                          data-cancel-id="${esc(item.complaintId)}"
                          title="Cancel pending complaint"
                        >
                          <i class="bi bi-x-circle me-1" aria-hidden="true"></i>Cancel
                        </button>`
                      : ""
                  }
                </div>
              </div>
            </article>
          </div>
        `;
      })
      .join("");
  }

  function resetFilters() {
    searchInput.value = "";
    categoryFilter.value = "All";
    statusFilter.value = "All";
    sortSelect.value = "newest";
    renderMyComplaints();
  }

  gridEl.addEventListener("click", (event) => {
    const viewBtn = event.target.closest("[data-view-id]");
    if (viewBtn) {
      openComplaintDetails(viewBtn.getAttribute("data-view-id"));
      return;
    }

    const cancelBtn = event.target.closest("[data-cancel-id]");
    if (cancelBtn && cancelModal) {
      pendingCancelId = cancelBtn.getAttribute("data-cancel-id") || "";
      document.getElementById("cancelTargetId").textContent = `#${pendingCancelId}`;
      cancelModal.show();
    }
  });

  if (confirmCancelBtn) {
    confirmCancelBtn.addEventListener("click", () => {
      if (!pendingCancelId) return;

      const allComplaints = window.CityCareApp.getComplaints();
      const targetIndex = allComplaints.findIndex(
        (c) =>
          c.complaintId === pendingCancelId &&
          c.userId === session.userId &&
          c.status === "Pending"
      );

      if (targetIndex !== -1) {
        allComplaints.splice(targetIndex, 1);
        window.CityCareApp.saveComplaints(allComplaints);
        window.CityCareApp.showAlert(
          alertBox,
          `Pending complaint #${pendingCancelId} has been cancelled and removed.`,
          "info"
        );
        window.CityCareApp.showToast(`Complaint #${pendingCancelId} cancelled.`, "info");
      }

      pendingCancelId = "";
      cancelModal?.hide();
      renderMyComplaints();
    });
  }

  [searchInput, categoryFilter, statusFilter, sortSelect].forEach((control) => {
    if (!control) return;
    control.addEventListener("input", renderMyComplaints);
    control.addEventListener("change", renderMyComplaints);
  });

  resetBtn.addEventListener("click", resetFilters);

  renderMyComplaints();
}

/* ==========================================================================
   PHASE 5B: TRACK ISSUE PAGE (track-issue.html)
   ========================================================================== */
function initTrackIssuePage() {
  const form = document.getElementById("trackSearchForm");
  const input = document.getElementById("trackIdInput");
  const resultContainer = document.getElementById("trackResultContainer");

  const STEPS = [
    {
      status: "Pending",
      label: "Pending",
      icon: "bi-hourglass-split",
      desc: "Complaint received and queued for review.",
    },
    {
      status: "Under Review",
      label: "Under Review",
      icon: "bi-search",
      desc: "Municipal team is verifying details.",
    },
    {
      status: "In Progress",
      label: "In Progress",
      icon: "bi-tools",
      desc: "Field crew is actively resolving the issue.",
    },
    {
      status: "Resolved",
      label: "Resolved",
      icon: "bi-check-circle-fill",
      desc: "Issue has been resolved and closed.",
    },
  ];

  function getHistoryEntryForStatus(history, targetStatus) {
    if (!Array.isArray(history)) return null;
    for (let i = history.length - 1; i >= 0; i -= 1) {
      if (history[i].status === targetStatus) return history[i];
    }
    return null;
  }

  function buildTimelineHtml(item) {
    const status = item.status;
    const history = item.statusHistory || [];

    if (status === "Rejected") {
      const pendingEntry = getHistoryEntryForStatus(history, "Pending");
      const reviewEntry = getHistoryEntryForStatus(history, "Under Review");
      const rejectEntry = getHistoryEntryForStatus(history, "Rejected");

      return `
        <div class="alert alert-danger d-flex align-items-center gap-2 mb-3" role="alert">
          <i class="bi bi-x-circle-fill fs-5" aria-hidden="true"></i>
          <div>
            <strong>Complaint Rejected:</strong> ${window.CityCareApp.escapeHtml(
              item.adminRemarks || "This report could not be processed after review."
            )}
          </div>
        </div>
        <div class="cc-timeline">
          <div class="cc-timeline-step is-completed">
            <div class="cc-timeline-icon"><i class="bi bi-hourglass-split" aria-hidden="true"></i></div>
            <div class="fw-bold small">Pending</div>
            <div class="text-secondary small mt-1">Submission received</div>
            ${
              pendingEntry
                ? `<div class="cc-timeline-time mt-2">${window.CityCareApp.formatDateTime(pendingEntry.updatedAt)}</div>`
                : ""
            }
          </div>
          <div class="cc-timeline-step is-completed">
            <div class="cc-timeline-icon"><i class="bi bi-search" aria-hidden="true"></i></div>
            <div class="fw-bold small">Under Review</div>
            <div class="text-secondary small mt-1">Reviewed by authorities</div>
            ${
              reviewEntry
                ? `<div class="cc-timeline-time mt-2">${window.CityCareApp.formatDateTime(reviewEntry.updatedAt)}</div>`
                : ""
            }
          </div>
          <div class="cc-timeline-step is-rejected">
            <div class="cc-timeline-icon"><i class="bi bi-x-circle-fill" aria-hidden="true"></i></div>
            <div class="fw-bold small text-danger">Rejected</div>
            <div class="text-secondary small mt-1">Closed after review</div>
            ${
              rejectEntry
                ? `<div class="cc-timeline-time mt-2">${window.CityCareApp.formatDateTime(rejectEntry.updatedAt)}</div>`
                : ""
            }
          </div>
          <div class="cc-timeline-step">
            <div class="cc-timeline-icon"><i class="bi bi-dash-circle" aria-hidden="true"></i></div>
            <div class="fw-bold small text-secondary">Not Resolved</div>
            <div class="text-secondary small mt-1">No field work scheduled</div>
          </div>
        </div>
      `;
    }

    const activeIndex = Math.max(0, STEPS.findIndex((s) => s.status === status));

    return `
      <div class="cc-timeline">
        ${STEPS.map((step, index) => {
          let stateClass = "";
          if (status === "Resolved" || index < activeIndex) {
            stateClass = "is-completed";
          } else if (index === activeIndex) {
            stateClass = "is-active";
          }

          const matchedEntry = getHistoryEntryForStatus(history, step.status);
          const timeStampHtml = matchedEntry
            ? `<div class="cc-timeline-time mt-2">${window.CityCareApp.formatDateTime(matchedEntry.updatedAt)}</div>`
            : `<div class="cc-timeline-time mt-2 text-secondary">Awaiting stage</div>`;

          return `
            <div class="cc-timeline-step ${stateClass}">
              <div class="cc-timeline-icon">
                <i class="bi ${step.icon}" aria-hidden="true"></i>
              </div>
              <div class="fw-bold small">${step.label}</div>
              <div class="text-secondary small mt-1">${step.desc}</div>
              ${timeStampHtml}
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderComplaintResult(rawQuery) {
    const cleanId = (rawQuery || "").trim().replace(/^#/, "").toUpperCase();
    if (!cleanId) {
      resultContainer.innerHTML = renderEmptyState({
        icon: "bi-upc-scan",
        title: "Enter a Complaint ID",
        message: "Provide a valid Complaint ID such as CC-2026-1042 to inspect its resolution progress.",
      });
      return;
    }

    const complaints = window.CityCareApp.getComplaints();
    const match = complaints.find((c) => c.complaintId.toUpperCase() === cleanId);

    if (!match) {
      resultContainer.innerHTML = renderEmptyState({
        icon: "bi-exclamation-circle",
        title: `No Complaint Found for "#${cleanId}"`,
        message: "Double-check the Complaint ID or browse public issues on the Community Issues page.",
        actionHtml: `<a href="community.html" class="btn btn-outline-primary cc-btn-outline">Browse Community Issues</a>`,
      });
      return;
    }

    const session = window.CityCareApp.getSession();
    const canViewPrivateAddress =
      session && (session.userId === match.userId || session.role === "admin");
    const esc = window.CityCareApp.escapeHtml;
    const statusMeta = window.CityCareApp.getStatusMeta(match.status);
    const overdueBadge = window.CityCareApp.isComplaintOverdue(match)
      ? `<span class="cc-overdue-badge"><i class="bi bi-clock-history me-1" aria-hidden="true"></i>Open ${window.CityCareApp.getDaysOpen(match)} Days (Overdue)</span>`
      : "";

    const latestUpdated =
      Array.isArray(match.statusHistory) && match.statusHistory.length
        ? match.statusHistory[match.statusHistory.length - 1].updatedAt
        : match.submittedDate;

    resultContainer.innerHTML = `
      <div class="cc-panel-card p-4 p-md-5 mb-4">
        <div class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4 pb-3 border-bottom">
          <div>
            <span class="small text-secondary fw-semibold">Complaint ID: #${esc(match.complaintId)}</span>
            <h2 class="h4 fw-bold mt-1 mb-2">${esc(match.title)}</h2>
            <div class="d-flex flex-wrap align-items-center gap-2">
              <span class="cc-issue-category">${esc(match.category)}</span>
              <span class="cc-status-pill ${statusMeta.className}">
                <i class="bi ${statusMeta.icon}" aria-hidden="true"></i>${esc(match.status)}
              </span>
              ${overdueBadge}
              <span class="badge rounded-pill text-bg-light border text-secondary">
                <i class="bi bi-hand-thumbs-up-fill text-primary-blue me-1" aria-hidden="true"></i>${match.upvotes || 0} Upvotes
              </span>
            </div>
          </div>
          <div class="text-md-end small text-secondary">
            <div>Submitted: <strong class="text-dark">${window.CityCareApp.formatDateTime(match.submittedDate)}</strong></div>
            <div>Last Updated: <strong class="text-dark">${window.CityCareApp.formatDateTime(latestUpdated)}</strong></div>
            <div>Incident Date: <strong class="text-dark">${window.CityCareApp.formatDate(match.incidentDate)}</strong></div>
          </div>
        </div>

        <h3 class="h6 fw-bold text-uppercase text-secondary mb-3">Visual Progress Timeline</h3>
        ${buildTimelineHtml(match)}

        <div class="row g-4 mt-4 pt-3 border-top align-items-start">
          <div class="col-md-5">
            <div class="small fw-bold text-secondary mb-2">Reported Issue Photo</div>
            <img
              src="${esc(match.image || window.CityCareApp.DEFAULT_IMAGE)}"
              alt="${esc(match.title)}"
              class="cc-modal-img"
            />
          </div>
          <div class="col-md-7">
            <h3 class="h6 fw-bold mb-2">Issue Description</h3>
            <p class="text-secondary mb-4">${esc(match.description)}</p>

            <div class="bg-light p-3 rounded-3 border small">
              <div class="row g-2">
                <div class="col-sm-6">
                  <span class="text-secondary d-block">City</span>
                  <strong class="text-dark">${esc(match.city)}</strong>
                </div>
                <div class="col-sm-6">
                  <span class="text-secondary d-block">Locality</span>
                  <strong class="text-dark">${esc(match.locality)}</strong>
                </div>
                ${
                  canViewPrivateAddress
                    ? `<div class="col-12 mt-2">
                        <span class="text-secondary d-block">Full Address (Authorized View)</span>
                        <strong class="text-dark">${esc(match.address)}</strong>
                      </div>`
                    : `<div class="col-12 mt-2 text-secondary">
                        <i class="bi bi-shield-lock me-1 text-secondary-green" aria-hidden="true"></i>
                        Full street address is hidden for citizen privacy.
                      </div>`
                }
              </div>
            </div>

            ${buildComplaintExtrasHtml(match, { isPublicView: !canViewPrivateAddress })}
          </div>
        </div>
      </div>
    `;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const val = input.value.trim();
    const clean = val.replace(/^#/, "").toUpperCase();
    if (clean) {
      const nextUrl = `${window.location.pathname}?id=${encodeURIComponent(clean)}`;
      window.history.replaceState({}, "", nextUrl);
    }
    renderComplaintResult(val);
  });

  document.querySelectorAll("[data-sample-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sampleId = btn.getAttribute("data-sample-id");
      input.value = sampleId;
      const nextUrl = `${window.location.pathname}?id=${encodeURIComponent(sampleId)}`;
      window.history.replaceState({}, "", nextUrl);
      renderComplaintResult(sampleId);
    });
  });

  const params = new URLSearchParams(window.location.search);
  const initialId = params.get("id");
  if (initialId) {
    input.value = initialId;
    renderComplaintResult(initialId);
  } else {
    resultContainer.innerHTML = renderEmptyState({
      icon: "bi-geo-alt",
      title: "Ready to Track",
      message: "Enter a Complaint ID above or select one of the quick test IDs to view its progress timeline and status history.",
    });
  }
}

/* ==========================================================================
   PHASE 6: COMMUNITY ISSUES PAGE (community.html)
   ========================================================================== */
function initCommunityIssuesPage() {
  const PAGE_SIZE = 6;
  let currentPage = 1;
  let activeModalComplaintId = "";

  const gridEl = document.getElementById("communityIssuesGrid");
  const totalCountEl = document.getElementById("communityTotalCount");
  const summaryEl = document.getElementById("communityResultSummary");
  const catStatsEl = document.getElementById("communityCategoryStats");
  const paginationEl = document.getElementById("communityPagination");

  const searchInput = document.getElementById("communitySearchInput");
  const categoryFilter = document.getElementById("communityCategoryFilter");
  const statusFilter = document.getElementById("communityStatusFilter");
  const wardFilter = document.getElementById("communityWardFilter");
  const sortSelect = document.getElementById("communitySortSelect");
  const resetBtn = document.getElementById("communityResetBtn");

  const detailModalEl = document.getElementById("communityDetailModal");
  const detailModal =
    detailModalEl && typeof bootstrap !== "undefined"
      ? bootstrap.Modal.getOrCreateInstance(detailModalEl)
      : null;
  const modalUpvoteBtn = document.getElementById("communityModalUpvoteBtn");

  if (wardFilter) {
    window.CityCareApp.getWards().filter((ward) => ward.active).forEach((ward) => {
      const option = document.createElement("option");
      option.value = ward.wardId;
      option.textContent = ward.wardName;
      wardFilter.appendChild(option);
    });
  }

  let communityMap = null;
  let communityMarkerLayer = null;
  const mapEl = document.getElementById("communityIssueMap");
  if (mapEl && typeof L !== "undefined") {
    try {
      communityMap = L.map(mapEl).setView([19.0760, 72.8777], 11);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(communityMap);
      communityMarkerLayer = L.layerGroup().addTo(communityMap);
    } catch (error) {
      console.error("Community map failed to initialize:", error);
      mapEl.innerHTML = '<div class="cc-map-fallback">Map unavailable. The community issue list remains fully usable.</div>';
    }
  } else if (mapEl) {
    mapEl.innerHTML = '<div class="cc-map-fallback">Map unavailable. The community issue list remains fully usable.</div>';
  }

  function renderCategoryStats(allComplaints, selectedCategory) {
    const counts = {};
    window.CityCareApp.CATEGORIES.forEach((cat) => {
      counts[cat] = 0;
    });
    allComplaints.forEach((c) => {
      counts[c.category] = (counts[c.category] || 0) + 1;
    });

    const esc = window.CityCareApp.escapeHtml;
    const allChip = `
      <button type="button" class="cc-cat-stat-chip ${selectedCategory === "All" ? "active" : ""}" data-cat-chip="All">
        <i class="bi bi-grid-3x3-gap-fill" aria-hidden="true"></i>
        <span>All</span>
        <span class="cc-cat-stat-count">${allComplaints.length}</span>
      </button>
    `;

    const categoryChips = window.CityCareApp.CATEGORIES.map((cat) => {
      const iconClass = window.CityCareApp.CATEGORY_ICONS[cat] || "bi-tag";
      return `
        <button type="button" class="cc-cat-stat-chip ${selectedCategory === cat ? "active" : ""}" data-cat-chip="${esc(cat)}">
          <i class="bi ${iconClass}" aria-hidden="true"></i>
          <span>${esc(cat)}</span>
          <span class="cc-cat-stat-count">${counts[cat] || 0}</span>
        </button>
      `;
    }).join("");

    catStatsEl.innerHTML = allChip + categoryChips;
  }

  function renderPagination(totalItems) {
    const totalPages = Math.ceil(totalItems / PAGE_SIZE);
    if (totalPages <= 1) {
      paginationEl.innerHTML = "";
      return;
    }

    let html = `
      <li class="page-item ${currentPage === 1 ? "disabled" : ""}">
        <button class="page-link" type="button" data-page="${currentPage - 1}" aria-label="Previous page">&laquo;</button>
      </li>
    `;

    for (let p = 1; p <= totalPages; p += 1) {
      html += `
        <li class="page-item ${p === currentPage ? "active" : ""}">
          <button class="page-link" type="button" data-page="${p}">${p}</button>
        </li>
      `;
    }

    html += `
      <li class="page-item ${currentPage === totalPages ? "disabled" : ""}">
        <button class="page-link" type="button" data-page="${currentPage + 1}" aria-label="Next page">&raquo;</button>
      </li>
    `;

    paginationEl.innerHTML = html;
  }

  function syncModalUpvoteButton(item) {
    if (!modalUpvoteBtn || !item) return;
    const isUpvoted = window.CityCareApp.hasUserUpvoted(item);
    modalUpvoteBtn.classList.toggle("is-upvoted", isUpvoted);
    modalUpvoteBtn.setAttribute("aria-pressed", isUpvoted ? "true" : "false");
    document.getElementById("communityModalUpvoteText").textContent = isUpvoted
      ? "Upvoted"
      : "Upvote";
    document.getElementById("communityModalUpvoteCount").textContent = item.upvotes || 0;
  }

  function openPublicModal(complaintId) {
    const item = window.CityCareApp
      .getComplaints()
      .find((c) => c.complaintId === complaintId);
    if (!item || !detailModal) return;

    activeModalComplaintId = complaintId;
    const esc = window.CityCareApp.escapeHtml;
    const statusMeta = window.CityCareApp.getStatusMeta(item.status);

    document.getElementById("communityModalId").textContent = `#${item.complaintId}`;
    document.getElementById("communityDetailModalLabel").textContent = item.title;
    document.getElementById("communityModalTrackBtn").href = `track-issue.html?id=${encodeURIComponent(
      item.complaintId
    )}`;
    syncModalUpvoteButton(item);

    // Privacy-safe: excludes citizen email, mobile, userId, and complete private street address
    document.getElementById("communityModalBody").innerHTML = `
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
      </div>
      <p class="mb-3">${esc(item.description)}</p>
      <div class="row g-3 small bg-light p-3 rounded-3 border">
        <div class="col-sm-4">
          <div class="text-secondary">Area / Locality</div>
          <div class="fw-semibold text-dark">${esc(item.locality)}, ${esc(item.city)}${item.wardId ? ` • ${esc(window.CityCareApp.getWards().find((ward) => ward.wardId === item.wardId)?.wardName || "Ward")}` : ""}</div>
        </div>
        <div class="col-sm-4">
          <div class="text-secondary">Incident Date</div>
          <div class="fw-semibold text-dark">${window.CityCareApp.formatDate(item.incidentDate)}</div>
        </div>
        <div class="col-sm-4">
          <div class="text-secondary">Submitted Date</div>
          <div class="fw-semibold text-dark">${window.CityCareApp.formatDate(item.submittedDate)}</div>
        </div>
      </div>
      ${buildComplaintExtrasHtml(item, { isPublicView: true })}
    `;

    detailModal.show();
  }

  function renderCommunity() {
    const allComplaints = window.CityCareApp.getComplaints();
    totalCountEl.textContent = allComplaints.length;
    renderCategoryStats(allComplaints, categoryFilter.value);

    const filtered = filterAndSortComplaints(allComplaints, {
      query: searchInput.value,
      category: categoryFilter.value,
      status: statusFilter.value,
      sort: sortSelect.value,
      searchFields: ["title", "city", "locality"],
    }).filter((item) => !wardFilter || wardFilter.value === "All" || item.wardId === wardFilter.value);

    if (communityMarkerLayer) {
      communityMarkerLayer.clearLayers();
      const bounds = [];
      filtered.forEach((item) => {
        if (!Number.isFinite(Number(item.latitude)) || !Number.isFinite(Number(item.longitude))) return;
        const lat = Number(item.latitude);
        const lng = Number(item.longitude);
        const colors = { Road:"#2563EB", Garbage:"#16A34A", Water:"#0EA5E9", Streetlight:"#F59E0B", Drainage:"#6366F1", "Public Safety":"#EF4444", Other:"#64748B" };
        const marker = L.circleMarker([lat, lng], {
          radius: 7,
          color: "#FFFFFF",
          weight: 2,
          fillColor: colors[item.category] || "#64748B",
          fillOpacity: 0.9,
        }).bindPopup(`<strong>${window.CityCareApp.escapeHtml(item.title)}</strong><br>${window.CityCareApp.escapeHtml(item.category)} • ${window.CityCareApp.escapeHtml(item.status)}<br><a href="track-issue.html?id=${encodeURIComponent(item.complaintId)}">Track complaint</a>`);
        communityMarkerLayer.addLayer(marker);
        bounds.push([lat, lng]);
      });
      if (bounds.length && communityMap) communityMap.fitBounds(bounds, { maxZoom: 14, padding:[20,20] });
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIdx = (currentPage - 1) * PAGE_SIZE;
    const pagedItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

    summaryEl.textContent = `Showing ${pagedItems.length} of ${filtered.length} matching issues`;

    if (!filtered.length) {
      paginationEl.innerHTML = "";
      gridEl.innerHTML = renderEmptyState({
        icon: "bi-inbox",
        title: "No Community Issues Found",
        message: "No public complaints match your current search or filter criteria.",
        actionHtml: `<button type="button" class="btn btn-outline-primary cc-btn-outline" id="inlineResetCommunityBtn">Reset Filters</button>`,
      });
      const inlineReset = document.getElementById("inlineResetCommunityBtn");
      if (inlineReset) inlineReset.addEventListener("click", resetFilters);
      return;
    }

    const esc = window.CityCareApp.escapeHtml;
    gridEl.innerHTML = pagedItems
      .map((item) => {
        const statusMeta = window.CityCareApp.getStatusMeta(item.status);
        const isUpvoted = window.CityCareApp.hasUserUpvoted(item);
        const upvoteCount = item.upvotes || 0;

        return `
          <div class="col-12 col-md-6 col-xl-4">
            <article class="cc-issue-card h-100 d-flex flex-column">
              <div class="cc-issue-img-wrap">
                <img
                  src="${esc(item.image || window.CityCareApp.DEFAULT_IMAGE)}"
                  alt="${esc(item.title)}"
                  class="cc-issue-img"
                  loading="lazy"
                />
                <span class="cc-status-badge ${statusMeta.className}">${esc(item.status)}</span>
              </div>
              <div class="cc-issue-body d-flex flex-column flex-grow-1">
                <div class="d-flex align-items-center justify-content-between gap-2 mb-2">
                  <span class="cc-issue-category">${esc(item.category)}</span>
                  <span class="cc-issue-id">#${esc(item.complaintId)}</span>
                </div>
                <h2 class="cc-issue-title mb-3">${esc(item.title)}</h2>
                <ul class="cc-issue-meta list-unstyled mb-4">
                  <li class="mb-1">
                    <i class="bi bi-geo-alt text-primary-blue me-2" aria-hidden="true"></i>
                    ${esc(item.locality)}, ${esc(item.city)}
                  </li>
                  <li>
                    <i class="bi bi-calendar3 text-primary-blue me-2" aria-hidden="true"></i>
                    ${window.CityCareApp.formatDate(item.submittedDate)}
                  </li>
                </ul>
                <div class="mt-auto d-flex gap-2 align-items-center">
                  <button
                    type="button"
                    class="btn btn-outline-primary cc-upvote-btn ${isUpvoted ? "is-upvoted" : ""}"
                    data-upvote-id="${esc(item.complaintId)}"
                    aria-pressed="${isUpvoted ? "true" : "false"}"
                    title="Support / Upvote this issue"
                  >
                    <i class="bi ${isUpvoted ? "bi-hand-thumbs-up-fill" : "bi-hand-thumbs-up"}" aria-hidden="true"></i>
                    <span>${upvoteCount}</span>
                  </button>
                  <button
                    type="button"
                    class="btn btn-outline-primary flex-grow-1 cc-btn-details"
                    data-public-view="${esc(item.complaintId)}"
                  >
                    View Details
                  </button>
                </div>
              </div>
            </article>
          </div>
        `;
      })
      .join("");

    renderPagination(filtered.length);
  }

  function handleUpvote(complaintId) {
    const res = window.CityCareApp.toggleComplaintUpvote(complaintId);
    if (!res) return;

    window.CityCareApp.showToast(
      res.upvoted
        ? `Upvoted #${complaintId} (${res.complaint.upvotes} total).`
        : `Removed upvote from #${complaintId}.`,
      "info"
    );

    if (activeModalComplaintId === complaintId) {
      syncModalUpvoteButton(res.complaint);
    }
    renderCommunity();
  }

  function resetFilters() {
    searchInput.value = "";
    categoryFilter.value = "All";
    statusFilter.value = "All";
    if (wardFilter) wardFilter.value = "All";
    sortSelect.value = "newest";
    currentPage = 1;
    renderCommunity();
  }

  catStatsEl.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-cat-chip]");
    if (!chip) return;
    categoryFilter.value = chip.getAttribute("data-cat-chip") || "All";
    currentPage = 1;
    renderCommunity();
  });

  gridEl.addEventListener("click", (event) => {
    const upvoteBtn = event.target.closest("[data-upvote-id]");
    if (upvoteBtn) {
      handleUpvote(upvoteBtn.getAttribute("data-upvote-id"));
      return;
    }

    const viewBtn = event.target.closest("[data-public-view]");
    if (viewBtn) {
      openPublicModal(viewBtn.getAttribute("data-public-view"));
    }
  });

  if (modalUpvoteBtn) {
    modalUpvoteBtn.addEventListener("click", () => {
      if (activeModalComplaintId) {
        handleUpvote(activeModalComplaintId);
      }
    });
  }

  paginationEl.addEventListener("click", (event) => {
    const pageBtn = event.target.closest("[data-page]");
    if (!pageBtn || pageBtn.closest(".disabled")) return;
    const targetPage = Number(pageBtn.getAttribute("data-page"));
    if (Number.isFinite(targetPage) && targetPage >= 1) {
      currentPage = targetPage;
      renderCommunity();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  [searchInput, categoryFilter, statusFilter, wardFilter, sortSelect].forEach((control) => {
    if (!control) return;
    control.addEventListener("input", () => {
      currentPage = 1;
      renderCommunity();
    });
    control.addEventListener("change", () => {
      currentPage = 1;
      renderCommunity();
    });
  });

  resetBtn.addEventListener("click", resetFilters);

  renderCommunity();
}
