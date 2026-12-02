/**
 * CityCare - Report an Issue (Upgraded Phase 4)
 * Handles auth protection, category pre-fill, quick location presets, real-time validation,
 * client-side canvas image compression, unique Complaint ID creation, and confirmation modal.
 */

document.addEventListener("DOMContentLoaded", () => {
  const session = window.CityCareAuth.requireAuth(["citizen", "admin"]);
  if (!session) return;

  initReportIssueForm(session);
});

function initReportIssueForm(session) {
  const form = document.getElementById("reportIssueForm");
  if (!form) return;

  const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
  const MAX_RAW_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB raw upload limit before compression

  const CATEGORY_SLUG_MAP = {
    "road-damage": "Road",
    road: "Road",
    garbage: "Garbage",
    "water-leakage": "Water",
    water: "Water",
    streetlight: "Streetlight",
    drainage: "Drainage",
    "public-safety": "Public Safety",
    other: "Other",
  };

  const titleInput = document.getElementById("issueTitle");
  const categorySelect = document.getElementById("issueCategory");
  const incidentDateInput = document.getElementById("incidentDate");
  const descriptionInput = document.getElementById("issueDescription");
  const descriptionCounter = document.getElementById("descriptionCounter");
  const cityInput = document.getElementById("issueCity");
  const localityInput = document.getElementById("issueLocality");
  const addressInput = document.getElementById("issueAddress");
  const imageInput = document.getElementById("issueImage");
  const uploadDropzone = document.getElementById("uploadDropzone");
  const previewWrap = document.getElementById("imagePreviewWrap");
  const previewImg = document.getElementById("imagePreview");
  const fileMetaEl = document.getElementById("imageFileMeta");
  const removeImageBtn = document.getElementById("removeImageBtn");
  const resetBtn = document.getElementById("resetReportBtn");
  const alertBox = document.getElementById("reportAlert");
  const wardSelect = document.getElementById("issueWard");
  const locationMapEl = document.getElementById("reportIssueMap");
  const useLocationBtn = document.getElementById("useMyLocationBtn");
  const clearLocationBtn = document.getElementById("clearLocationBtn");
  const coordinatesText = document.getElementById("selectedCoordinates");
  const mapLocationError = document.getElementById("mapLocationError");

  const confirmModalEl = document.getElementById("reportConfirmModal");
  const confirmModal =
    confirmModalEl && typeof bootstrap !== "undefined"
      ? bootstrap.Modal.getOrCreateInstance(confirmModalEl)
      : null;
  const duplicateModalEl = document.getElementById("duplicateComplaintModal");
  const duplicateModal =
    duplicateModalEl && typeof bootstrap !== "undefined"
      ? bootstrap.Modal.getOrCreateInstance(duplicateModalEl)
      : null;

  let uploadedImageDataUrl = "";
  let isCompressingImage = false;

  const todayStr = new Date().toISOString().split("T")[0];
  if (incidentDateInput) {
    incidentDateInput.max = todayStr;
    incidentDateInput.value = todayStr;
  }

  // Pre-select category when navigated from homepage category cards
  const params = new URLSearchParams(window.location.search);
  const categoryParam = (params.get("category") || "").toLowerCase();
  if (categoryParam && CATEGORY_SLUG_MAP[categoryParam] && categorySelect) {
    categorySelect.value = CATEGORY_SLUG_MAP[categoryParam];
  }

  // Live description character counter
  if (descriptionInput && descriptionCounter) {
    const updateCounter = () => {
      descriptionCounter.textContent = `${descriptionInput.value.length} / 600`;
    };
    updateCounter();
    descriptionInput.addEventListener("input", updateCounter);
  }

  let selectedLatitude = null;
  let selectedLongitude = null;
  let reportMap = null;
  let selectedMarker = null;

  if (wardSelect) {
    window.CityCareApp.getWards().filter((ward) => ward.active).forEach((ward) => {
      const option = document.createElement("option");
      option.value = ward.wardId;
      option.textContent = `${ward.wardName} — ${ward.area}`;
      wardSelect.appendChild(option);
    });
  }

  function setSelectedLocation(lat, lng) {
    selectedLatitude = Number(lat);
    selectedLongitude = Number(lng);
    if (coordinatesText) coordinatesText.textContent =
      `Selected: ${selectedLatitude.toFixed(6)}, ${selectedLongitude.toFixed(6)}`;
    if (mapLocationError) mapLocationError.classList.add("d-none");
    if (clearLocationBtn) clearLocationBtn.classList.remove("d-none");
    if (selectedMarker && reportMap) {
      selectedMarker.setLatLng([selectedLatitude, selectedLongitude]);
    } else if (reportMap) {
      selectedMarker = L.marker([selectedLatitude, selectedLongitude], { draggable: true }).addTo(reportMap);
      selectedMarker.on("dragend", () => {
        const point = selectedMarker.getLatLng();
        setSelectedLocation(point.lat, point.lng);
      });
    }
  }

  function suggestWard(locality) {
    if (!wardSelect) return;
    const suggested = window.CityCareApp.findWardByLocality(locality);
    if (suggested) {
      wardSelect.value = suggested.wardId;
      setValidity(wardSelect, true);
    }
  }

  if (locationMapEl && typeof L !== "undefined") {
    try {
      reportMap = L.map(locationMapEl).setView([19.0760, 72.8777], 11);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(reportMap);
      reportMap.on("click", (event) => setSelectedLocation(event.latlng.lat, event.latlng.lng));
      window.CityCareApp.getComplaints().forEach((item) => {
        if (!Number.isFinite(Number(item.latitude)) || !Number.isFinite(Number(item.longitude))) return;
        L.circleMarker([Number(item.latitude), Number(item.longitude)], {
          radius: 5,
          color: "#64748B",
          fillOpacity: 0.7,
        }).bindPopup(`<strong>${window.CityCareApp.escapeHtml(item.title)}</strong><br>${window.CityCareApp.escapeHtml(item.status)}`).addTo(reportMap);
      });
    } catch (error) {
      console.error("Report map failed to initialize:", error);
      locationMapEl.innerHTML = '<div class="cc-map-fallback">Map unavailable. You can still enter a ward and submit the report.</div>';
    }
  } else if (locationMapEl) {
    locationMapEl.innerHTML = '<div class="cc-map-fallback">Map service unavailable. Manual ward selection remains available.</div>';
  }

  if (useLocationBtn) {
    useLocationBtn.addEventListener("click", () => {
      if (!navigator.geolocation) {
        window.CityCareApp.showAlert(alertBox, "Browser geolocation is unavailable. Click the map to select a location.", "warning");
        return;
      }
      useLocationBtn.disabled = true;
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          setSelectedLocation(lat, lng);
          if (reportMap) reportMap.setView([lat, lng], 16);
          useLocationBtn.disabled = false;
        },
        () => {
          window.CityCareApp.showAlert(alertBox, "Location permission was denied or unavailable. Click the map to select manually.", "warning");
          useLocationBtn.disabled = false;
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  }

  if (clearLocationBtn) {
    clearLocationBtn.addEventListener("click", () => {
      selectedLatitude = null;
      selectedLongitude = null;
      if (selectedMarker && reportMap) reportMap.removeLayer(selectedMarker);
      selectedMarker = null;
      if (coordinatesText) coordinatesText.textContent = "No location selected";
      clearLocationBtn.classList.add("d-none");
    });
  }

  function setValidity(field, isValid, errorMessage = "") {
    return window.CityCareApp.setFieldValidity(field, isValid, errorMessage);
  }

  // Quick city/locality preset chips
  document.querySelectorAll(".cc-loc-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const presetCity = chip.getAttribute("data-preset-city") || "";
      const presetLocality = chip.getAttribute("data-preset-locality") || "";
      if (cityInput && presetCity) {
        cityInput.value = presetCity;
        setValidity(cityInput, true);
      }
      if (localityInput && presetLocality) {
        localityInput.value = presetLocality;
        setValidity(localityInput, true);
        suggestWard(presetLocality);
      }
    });
  });

  function clearImagePreview() {
    uploadedImageDataUrl = "";
    isCompressingImage = false;
    if (imageInput) {
      imageInput.value = "";
      imageInput.classList.remove("is-valid", "is-invalid");
    }
    if (previewWrap) previewWrap.classList.add("d-none");
    if (previewImg) previewImg.src = "#";
  }

  async function handleSelectedFile(file) {
    if (!file) {
      clearImagePreview();
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      clearImagePreview();
      setValidity(
        imageInput,
        false,
        "Invalid image format. Please select a JPG, PNG, or WEBP file."
      );
      return;
    }

    if (file.size > MAX_RAW_IMAGE_BYTES) {
      clearImagePreview();
      setValidity(
        imageInput,
        false,
        "Image size exceeds 5 MB. Please choose a smaller image."
      );
      return;
    }

    isCompressingImage = true;
    if (previewWrap) previewWrap.classList.remove("d-none");
    if (fileMetaEl) fileMetaEl.textContent = "Compressing image for storage...";

    try {
      const result = await window.CityCareApp.compressImageFile(file, {
        maxWidth: 1000,
        maxHeight: 1000,
        quality: 0.76,
      });
      uploadedImageDataUrl = result.dataUrl;
      if (previewImg) previewImg.src = uploadedImageDataUrl;
      if (fileMetaEl) {
        const origKb = Math.max(1, Math.round(result.originalSize / 1024));
        const compKb = Math.max(1, Math.round(result.compressedSize / 1024));
        const savedPct =
          origKb > compKb ? Math.round(((origKb - compKb) / origKb) * 100) : 0;
        fileMetaEl.textContent =
          savedPct > 0
            ? `${file.name} (${origKb} KB → ${compKb} KB, saved ${savedPct}%)`
            : `${file.name} (${compKb} KB)`;
      }
      setValidity(imageInput, true);
    } catch (error) {
      clearImagePreview();
      setValidity(
        imageInput,
        false,
        error.message || "Could not process the uploaded image."
      );
    } finally {
      isCompressingImage = false;
    }
  }

  if (imageInput) {
    imageInput.addEventListener("change", () => {
      handleSelectedFile(imageInput.files[0]);
    });
  }

  if (uploadDropzone && imageInput) {
    uploadDropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      uploadDropzone.classList.add("is-dragover");
    });

    uploadDropzone.addEventListener("dragleave", () => {
      uploadDropzone.classList.remove("is-dragover");
    });

    uploadDropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      uploadDropzone.classList.remove("is-dragover");
      const droppedFile = e.dataTransfer?.files?.[0];
      if (droppedFile) {
        const dt = new DataTransfer();
        dt.items.add(droppedFile);
        imageInput.files = dt.files;
        handleSelectedFile(droppedFile);
      }
    });
  }

  if (removeImageBtn) {
    removeImageBtn.addEventListener("click", clearImagePreview);
  }

  function resetAllFormState() {
    form.reset();
    clearImagePreview();
    selectedLatitude = null;
    selectedLongitude = null;
    if (selectedMarker && reportMap) reportMap.removeLayer(selectedMarker);
    selectedMarker = null;
    if (coordinatesText) coordinatesText.textContent = "No location selected";
    if (clearLocationBtn) clearLocationBtn.classList.add("d-none");
    form.querySelectorAll(".is-valid, .is-invalid").forEach((el) => {
      el.classList.remove("is-valid", "is-invalid");
    });
    if (incidentDateInput) incidentDateInput.value = todayStr;
    if (descriptionCounter) descriptionCounter.textContent = "0 / 600";
    if (alertBox) alertBox.innerHTML = "";
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      setTimeout(resetAllFormState, 0);
    });
  }

  const reportAnotherBtn = document.getElementById("confirmReportAnotherBtn");
  if (reportAnotherBtn) {
    reportAnotherBtn.addEventListener("click", () => {
      resetAllFormState();
      const submitBtn = document.getElementById("submitReportBtn");
      if (submitBtn) submitBtn.disabled = false;
      confirmModal?.hide();
    });
  }

  // Real-time blur validation for immediate feedback
  const validateTitle = () =>
    setValidity(
      titleInput,
      titleInput.value.trim().length >= 5 && titleInput.value.trim().length <= 120,
      "Please enter an issue title (5 to 120 characters)."
    );
  const validateCategory = () =>
    setValidity(categorySelect, Boolean(categorySelect.value.trim()), "Please select a category.");
  const validateDate = () =>
    setValidity(
      incidentDateInput,
      Boolean(incidentDateInput.value) && incidentDateInput.value <= todayStr,
      "Please select a valid incident date (today or earlier)."
    );
  const validateDesc = () =>
    setValidity(
      descriptionInput,
      descriptionInput.value.trim().length >= 15,
      "Please provide at least 15 characters describing the issue."
    );
  const validateCity = () =>
    setValidity(cityInput, cityInput.value.trim().length >= 2, "Please enter a valid city name.");
  const validateLocality = () =>
    setValidity(
      localityInput,
      localityInput.value.trim().length >= 2,
      "Please enter the locality or ward name."
    );
  const validateAddress = () =>
    setValidity(
      addressInput,
      addressInput.value.trim().length >= 5,
      "Please enter the complete street address or nearby landmark."
    );
  const validateWard = () =>
    setValidity(wardSelect, Boolean(wardSelect?.value), "Please select a ward.");

  titleInput.addEventListener("blur", validateTitle);
  categorySelect.addEventListener("change", validateCategory);
  incidentDateInput.addEventListener("change", validateDate);
  descriptionInput.addEventListener("blur", validateDesc);
  cityInput.addEventListener("blur", validateCity);
  localityInput.addEventListener("blur", validateLocality);
  localityInput.addEventListener("change", () => suggestWard(localityInput.value));
  wardSelect?.addEventListener("change", validateWard);
  addressInput.addEventListener("blur", validateAddress);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (alertBox) alertBox.innerHTML = "";

    const activeSession = window.CityCareApp.getSession();
    if (!activeSession) {
      window.CityCareAuth.requireAuth(["citizen", "admin"]);
      return;
    }

    if (isCompressingImage) {
      window.CityCareApp.showAlert(
        alertBox,
        "Please wait a moment while your image finishes compressing.",
        "info"
      );
      return;
    }

    const checks = [
      validateTitle(),
      validateCategory(),
      validateDate(),
      validateDesc(),
      validateCity(),
      validateLocality(),
      validateAddress(),
      validateWard(),
    ];

    let isValid = checks.every(Boolean);

    if (selectedLatitude === null || selectedLongitude === null) {
      isValid = false;
      if (mapLocationError) mapLocationError.classList.remove("d-none");
    }

    if (!uploadedImageDataUrl) {
      isValid =
        setValidity(
          imageInput,
          false,
          "Please upload a valid JPG, PNG, or WEBP image (max 5 MB)."
        ) && isValid;
    } else {
      setValidity(imageInput, true);
    }

    if (!isValid) {
      window.CityCareApp.showAlert(
        alertBox,
        "Please complete all required fields and upload a valid image.",
        "danger"
      );
      const firstInvalid = form.querySelector(".is-invalid");
      if (firstInvalid) firstInvalid.focus({ preventScroll: false });
      return;
    }

    const submittedAt = new Date().toISOString();
    const newComplaint = {
      complaintId: window.CityCareApp.generateComplaintId(),
      userId: activeSession.userId,
      title: titleInput.value.trim(),
      category: categorySelect.value.trim(),
      description: descriptionInput.value.trim(),
      city: cityInput.value.trim(),
      locality: localityInput.value.trim(),
      address: addressInput.value.trim(),
      image: uploadedImageDataUrl,
      incidentDate: incidentDateInput.value,
      submittedDate: submittedAt,
      status: "Pending",
      upvotes: 1,
      upvotedBy: [activeSession.userId],
      adminRemarks: "",
      resolutionProof: "",
      resolutionRemarks: "",
      resolvedAt: "",
      wardId: wardSelect.value,
      latitude: selectedLatitude,
      longitude: selectedLongitude,
      feedback: null,
      duplicateReferences: [],
      statusHistory: [
        {
          status: "Pending",
          updatedAt: submittedAt,
          updatedBy: activeSession.name || "Citizen",
          remarks: "Complaint submitted via CityCare Citizen Portal.",
        },
      ],
    };

    function saveNewComplaint() {
      try {
        const complaints = window.CityCareApp.getComplaints();
        complaints.unshift(newComplaint);
        window.CityCareApp.saveComplaints(complaints);
      } catch (storageError) {
        console.error("Failed to save complaint:", storageError);
        window.CityCareApp.showAlert(
          alertBox,
          "Browser LocalStorage quota reached. Try removing older test complaints or uploading a smaller image.",
          "danger"
        );
        return;
      }

      window.CityCareApp.addNotification({
        userId: activeSession.userId,
        complaintId: newComplaint.complaintId,
        title: "Complaint Submitted",
        message: `Your issue "${newComplaint.title}" (#${newComplaint.complaintId}) was submitted as Pending.`,
        type: "success",
      });

      window.CityCareApp
        .getUsers()
        .filter((u) => u.role === "admin" && u.userId !== activeSession.userId)
        .forEach((adminUser) => {
          window.CityCareApp.addNotification({
            userId: adminUser.userId,
            complaintId: newComplaint.complaintId,
            title: "New Issue Reported",
            message: `${activeSession.name} reported "${newComplaint.title}" (#${newComplaint.complaintId}).`,
            type: "info",
          });
        });

      window.CityCareApp.showToast(`Complaint #${newComplaint.complaintId} submitted!`, "success");

      if (confirmModal) {
        document.getElementById("confirmComplaintId").textContent = `#${newComplaint.complaintId}`;
        document.getElementById("confirmComplaintSummary").textContent =
          `${newComplaint.title} • ${newComplaint.category} • ${newComplaint.locality}, ${newComplaint.city}`;
        document.getElementById("confirmGoComplaintsBtn").href =
          `complaints.html?submitted=${encodeURIComponent(newComplaint.complaintId)}`;
        document.getElementById("confirmTrackBtn").href =
          `track-issue.html?id=${encodeURIComponent(newComplaint.complaintId)}`;
        confirmModal.show();
      } else {
        window.location.href = `complaints.html?submitted=${encodeURIComponent(newComplaint.complaintId)}`;
      }
    }

    const possibleDuplicates = window.CityCareApp.findPossibleDuplicates(newComplaint);
    if (possibleDuplicates.length && duplicateModal) {
      const existing = possibleDuplicates[0];
      document.getElementById("duplicateComplaintModalBody").innerHTML = `
        <div class="cc-panel-card p-3 mb-3">
          <div class="d-flex flex-wrap justify-content-between gap-2">
            <strong>#${window.CityCareApp.escapeHtml(existing.complaintId)} — ${window.CityCareApp.escapeHtml(existing.title)}</strong>
            <span class="cc-status-pill cc-badge-pending">${window.CityCareApp.escapeHtml(existing.status)}</span>
          </div>
          <div class="row g-2 small mt-3">
            <div class="col-sm-6"><span class="text-secondary">Category:</span> ${window.CityCareApp.escapeHtml(existing.category)}</div>
            <div class="col-sm-6"><span class="text-secondary">Location:</span> ${window.CityCareApp.escapeHtml(existing.locality)}, ${window.CityCareApp.escapeHtml(existing.city)}</div>
            <div class="col-sm-6"><span class="text-secondary">Reported:</span> ${window.CityCareApp.formatDate(existing.submittedDate)}</div>
            <div class="col-sm-6"><span class="text-secondary">Supporters:</span> ${Number(existing.upvotes) || 0}</div>
          </div>
        </div>
        <p class="small text-secondary mb-0">This report appears to describe the same issue nearby. You may support the existing complaint or submit this report separately.</p>
      `;
      document.getElementById("viewDuplicateBtn").onclick = () => {
        window.location.href = `track-issue.html?id=${encodeURIComponent(existing.complaintId)}`;
      };
      document.getElementById("continueDuplicateBtn").onclick = () => {
        duplicateModal.hide();
        newComplaint.duplicateReferences = [existing.complaintId];
        saveNewComplaint();
      };
      duplicateModal.show();
      return;
    }

    saveNewComplaint();
  });
}
