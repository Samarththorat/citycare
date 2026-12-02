/**
 * CityCare - Core Shared Utilities & Homepage Interactions
 * Provides shared LocalStorage data management, session helpers, navbar auth state,
 * formatting helpers, and Phase 2 homepage UI behaviors.
 *
 * NOTE: LocalStorage authentication is for demonstration only, not production security.
 */

const CityCareApp = (() => {
  const STORAGE_KEYS = {
    USERS: "citycare_users",
    SESSION: "citycare_session",
    COMPLAINTS: "citycare_complaints",
    THEME: "citycare_theme",
    NOTIFICATIONS: "citycare_notifications",
    VISITOR_ID: "citycare_visitor_id",
    WARDS: "citycare_wards",
    MIGRATION: "citycare_data_version",
  };
  const DATA_VERSION = 2;

  const CATEGORIES = [
    "Road",
    "Garbage",
    "Water",
    "Streetlight",
    "Drainage",
    "Public Safety",
    "Other",
  ];

  const CATEGORY_ICONS = {
    Road: "bi-cone-striped",
    Garbage: "bi-trash3-fill",
    Water: "bi-droplet-fill",
    Streetlight: "bi-lightbulb-fill",
    Drainage: "bi-water",
    "Public Safety": "bi-shield-exclamation",
    Other: "bi-grid-fill",
  };

  const OVERDUE_DAYS = 7;

  const STATUS_FLOW = ["Pending", "Under Review", "In Progress", "Resolved"];

  const STATUS_BADGE_MAP = {
    Pending: { className: "cc-badge-pending", icon: "bi-hourglass-split" },
    "Under Review": { className: "cc-badge-review", icon: "bi-search" },
    "In Progress": { className: "cc-badge-progress", icon: "bi-tools" },
    Resolved: { className: "cc-badge-resolved", icon: "bi-check-circle-fill" },
    Rejected: { className: "cc-badge-rejected", icon: "bi-x-circle-fill" },
  };

  const DEFAULT_IMAGE = "assets/images/hero-city.jpg";

  /**
   * Read JSON safely from LocalStorage.
   */
  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (error) {
      console.error("Failed to parse LocalStorage key:", key, error);
      return fallback;
    }
  }

  /**
   * Write JSON safely to LocalStorage.
   */
  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error("LocalStorage write failed:", key, error);
      throw new Error("Browser storage is unavailable or its quota is full.");
    }
  }

  /**
   * Seed demo users (including required demo Admin) and initial sample complaints once.
   */
  function seedDemoData() {
    const existingUsers = readStorage(STORAGE_KEYS.USERS, null);
    const demoUsers = [
      {
        userId: "USR-1001",
        name: "CityCare Admin",
        email: "admin@citycare.com",
        mobile: "9876543210",
        password: "Admin@123",
        role: "admin",
        createdAt: "2026-11-01T09:00:00.000Z",
      },
      {
        userId: "USR-1002",
        name: "Aarav Sharma",
        email: "citizen@citycare.com",
        mobile: "9812345678",
        password: "Citizen@123",
        role: "citizen",
        createdAt: "2026-11-10T10:30:00.000Z",
      },
    ];

    if (!Array.isArray(existingUsers)) {
      writeStorage(STORAGE_KEYS.USERS, demoUsers);
    } else {
      const hasAdmin = existingUsers.some(
        (u) => u.email && u.email.toLowerCase() === "admin@citycare.com"
      );
      if (!hasAdmin) {
        existingUsers.unshift(demoUsers[0]);
        writeStorage(STORAGE_KEYS.USERS, existingUsers);
      }
    }

    const existingComplaints = readStorage(STORAGE_KEYS.COMPLAINTS, null);
    if (!Array.isArray(existingComplaints)) {
      const sampleComplaints = [
        {
          complaintId: "CC-2026-1042",
          userId: "USR-1002",
          title: "Deep Pothole Near Crosswalk",
          category: "Road",
          description:
            "A deep pothole has formed along the curb near the pedestrian crosswalk, posing a hazard to cyclists and commuters during evening traffic.",
          city: "Metro City",
          locality: "Oakridge Ave & 4th St",
          address: "142 Oakridge Avenue, Opposite Metro Public Library",
          image: "assets/images/issue-pothole.jpg",
          incidentDate: "2026-12-01",
          submittedDate: "2026-12-01T09:15:00.000Z",
          status: "Pending",
          upvotes: 14,
          upvotedBy: [],
          adminRemarks: "",
          resolutionProof: "",
          statusHistory: [
            {
              status: "Pending",
              updatedAt: "2026-12-01T09:15:00.000Z",
              updatedBy: "Citizen Report",
              remarks: "Initial issue report submitted with photo evidence.",
            },
          ],
        },
        {
          complaintId: "CC-2026-1045",
          userId: "USR-1002",
          title: "Overflowing Market Sidewalk Bins",
          category: "Garbage",
          description:
            "Public waste bins near the main market entrance have not been cleared for two days, causing garbage bags to spill onto the pedestrian walkway.",
          city: "Metro City",
          locality: "Central Plaza Market",
          address: "Shop 18, Central Plaza Market Walkway, Ward 4",
          image: "assets/images/issue-garbage.jpg",
          incidentDate: "2026-11-18",
          submittedDate: "2026-11-18T14:20:00.000Z",
          status: "Under Review",
          upvotes: 22,
          upvotedBy: [],
          adminRemarks: "Assigned to Ward 4 Sanitation Supervisor for inspection.",
          resolutionProof: "",
          statusHistory: [
            {
              status: "Pending",
              updatedAt: "2026-11-18T14:20:00.000Z",
              updatedBy: "Citizen Report",
              remarks: "Submitted via CityCare Citizen Portal.",
            },
            {
              status: "Under Review",
              updatedAt: "2026-11-19T10:10:00.000Z",
              updatedBy: "CityCare Admin",
              remarks: "Assigned to Ward 4 Sanitation Supervisor for inspection.",
            },
          ],
        },
        {
          complaintId: "CC-2026-1048",
          userId: "USR-1002",
          title: "Main Pipe Leak Along Curb",
          category: "Water",
          description:
            "Clean municipal water has been steadily leaking from a roadside pipe joint into the gutter, wasting water and making the lane slippery.",
          city: "Metro City",
          locality: "Maple Grove Sector 7",
          address: "Plot 29, Maple Grove Lane, Sector 7",
          image: "assets/images/issue-water.jpg",
          incidentDate: "2026-11-29",
          submittedDate: "2026-11-29T11:05:00.000Z",
          status: "In Progress",
          upvotes: 17,
          upvotedBy: [],
          adminRemarks: "Waterworks crew dispatched with valve replacement kit.",
          resolutionProof: "",
          statusHistory: [
            {
              status: "Pending",
              updatedAt: "2026-11-29T11:05:00.000Z",
              updatedBy: "Citizen Report",
              remarks: "Submitted with roadside leakage photo.",
            },
            {
              status: "Under Review",
              updatedAt: "2026-11-29T15:30:00.000Z",
              updatedBy: "CityCare Admin",
              remarks: "Verified high-priority water wastage.",
            },
            {
              status: "In Progress",
              updatedAt: "2026-11-30T09:00:00.000Z",
              updatedBy: "CityCare Admin",
              remarks: "Waterworks crew dispatched with valve replacement kit.",
            },
          ],
        },
        {
          complaintId: "CC-2026-1039",
          userId: "USR-1002",
          title: "Streetlamp Outage Near Park",
          category: "Streetlight",
          description:
            "LED streetlight pole #SL-44 outside the north gate of Lakeside Park remains completely unlit after sunset.",
          city: "Metro City",
          locality: "Lakeside Boulevard",
          address: "Pole SL-44, North Gate, Lakeside Boulevard",
          image: "assets/images/issue-streetlight.jpg",
          incidentDate: "2026-10-27",
          submittedDate: "2026-10-27T18:45:00.000Z",
          status: "Resolved",
          upvotes: 19,
          upvotedBy: [],
          adminRemarks: "Faulty LED driver replaced and pole tested after dusk.",
          resolutionProof: "assets/images/hero-city.jpg",
          statusHistory: [
            {
              status: "Pending",
              updatedAt: "2026-10-27T18:45:00.000Z",
              updatedBy: "Citizen Report",
              remarks: "Reported unlit pole outside park gate.",
            },
            {
              status: "Under Review",
              updatedAt: "2026-10-28T09:15:00.000Z",
              updatedBy: "CityCare Admin",
              remarks: "Queued for Electrical Maintenance Unit.",
            },
            {
              status: "In Progress",
              updatedAt: "2026-10-28T14:00:00.000Z",
              updatedBy: "CityCare Admin",
              remarks: "Electrical technician inspecting junction box.",
            },
            {
              status: "Resolved",
              updatedAt: "2026-10-29T19:10:00.000Z",
              updatedBy: "CityCare Admin",
              remarks: "Faulty LED driver replaced and pole tested after dusk.",
            },
          ],
        },
        {
          complaintId: "CC-2026-1051",
          userId: "USR-1003",
          title: "Blocked Storm Drain After Rain",
          category: "Drainage",
          description:
            "Stormwater grate at the junction is clogged with silt and leaves, causing rainwater to pool across the corner crosswalk.",
          city: "Greenfield",
          locality: "Cedar Park Junction",
          address: "Corner of Cedar Park Rd & 9th Cross, Greenfield",
          image: "assets/images/issue-water.jpg",
          incidentDate: "2026-11-12",
          submittedDate: "2026-11-12T08:40:00.000Z",
          status: "In Progress",
          upvotes: 11,
          upvotedBy: [],
          adminRemarks: "Drainage desilting vacuum truck scheduled.",
          resolutionProof: "",
          statusHistory: [
            {
              status: "Pending",
              updatedAt: "2026-11-12T08:40:00.000Z",
              updatedBy: "Citizen Report",
              remarks: "Initial drainage complaint logged.",
            },
            {
              status: "Under Review",
              updatedAt: "2026-11-13T11:20:00.000Z",
              updatedBy: "CityCare Admin",
              remarks: "Confirmed standing water at junction.",
            },
            {
              status: "In Progress",
              updatedAt: "2026-11-14T10:00:00.000Z",
              updatedBy: "CityCare Admin",
              remarks: "Drainage desilting vacuum truck scheduled.",
            },
          ],
        },
        {
          complaintId: "CC-2026-1034",
          userId: "USR-1003",
          title: "Duplicate Signpost Repair Request",
          category: "Public Safety",
          description:
            "Reported faded pedestrian warning sign near East School Zone; closed as duplicate of an active maintenance work order.",
          city: "Metro City",
          locality: "East School Zone",
          address: "Gate 2, East High School Road",
          image: "assets/images/hero-city.jpg",
          incidentDate: "2026-09-24",
          submittedDate: "2026-09-24T12:10:00.000Z",
          status: "Rejected",
          upvotes: 2,
          upvotedBy: [],
          adminRemarks: "Duplicate of active municipal work order #WO-882.",
          resolutionProof: "",
          statusHistory: [
            {
              status: "Pending",
              updatedAt: "2026-09-24T12:10:00.000Z",
              updatedBy: "Citizen Report",
              remarks: "Submitted signage visibility concern.",
            },
            {
              status: "Under Review",
              updatedAt: "2026-09-25T10:05:00.000Z",
              updatedBy: "CityCare Admin",
              remarks: "Checked against existing Traffic Engineering orders.",
            },
            {
              status: "Rejected",
              updatedAt: "2026-09-25T16:30:00.000Z",
              updatedBy: "CityCare Admin",
              remarks: "Duplicate of active municipal work order #WO-882.",
            },
          ],
        },
      ];
      writeStorage(STORAGE_KEYS.COMPLAINTS, sampleComplaints);
    }

    const existingWards = readStorage(STORAGE_KEYS.WARDS, null);
    if (!Array.isArray(existingWards)) {
      writeStorage(STORAGE_KEYS.WARDS, [
        { wardId:"WARD-01", wardName:"Ward 1 - Oakridge", wardNumber:"1", area:"Oakridge Avenue and 4th Street", description:"Demonstration ward for residential and market-side reports.", active:true },
        { wardId:"WARD-02", wardName:"Ward 2 - Central Plaza", wardNumber:"2", area:"Central Plaza Market", description:"Demonstration ward for the central commercial locality.", active:true },
        { wardId:"WARD-03", wardName:"Ward 3 - Maple Grove", wardNumber:"3", area:"Maple Grove Sector 7", description:"Demonstration ward for the Maple Grove residential sector.", active:true },
        { wardId:"WARD-04", wardName:"Ward 4 - Lakeside", wardNumber:"4", area:"Lakeside Boulevard", description:"Demonstration ward for Lakeside Boulevard and the park corridor.", active:true },
        { wardId:"WARD-05", wardName:"Ward 5 - Cedar Park", wardNumber:"5", area:"Cedar Park Junction", description:"Demonstration ward for Greenfield and Cedar Park Junction.", active:true }
      ]);
    }
    localStorage.setItem(STORAGE_KEYS.MIGRATION, String(DATA_VERSION));

    const existingNotifications = readStorage(STORAGE_KEYS.NOTIFICATIONS, null);
    if (!Array.isArray(existingNotifications)) {
      const sampleNotifications = [
        {
          id: "NTF-1001",
          userId: "USR-1002",
          complaintId: "CC-2026-1039",
          title: "Complaint Resolved",
          message: "Streetlamp Outage Near Park (#CC-2026-1039) has been marked Resolved.",
          type: "success",
          read: false,
          createdAt: "2026-11-28T16:00:00.000Z",
        },
        {
          id: "NTF-1002",
          userId: "USR-1001",
          complaintId: "CC-2026-1042",
          title: "Pending Citizen Report",
          message: "Deep Pothole Near Crosswalk (#CC-2026-1042) is awaiting admin review.",
          type: "info",
          read: false,
          createdAt: "2026-12-01T09:20:00.000Z",
        },
      ];
      writeStorage(STORAGE_KEYS.NOTIFICATIONS, sampleNotifications);
    }
  }

  function getUsers() {
    return readStorage(STORAGE_KEYS.USERS, []);
  }

  function saveUsers(users) {
    writeStorage(STORAGE_KEYS.USERS, users);
  }

  function getSession() {
    return readStorage(STORAGE_KEYS.SESSION, null);
  }

  function setSession(user) {
    if (!user) {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      return;
    }
    const safeSession = {
      userId: user.userId,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      role: user.role,
      loginAt: new Date().toISOString(),
    };
    writeStorage(STORAGE_KEYS.SESSION, safeSession);
  }

  function clearSession() {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
  }

  /**
   * Normalize complaint objects for backwards compatibility with older LocalStorage records.
   */
  function normalizeComplaint(item) {
    if (!item || typeof item !== "object") return item;
    const submitted = item.submittedDate || new Date().toISOString();
    const history =
      Array.isArray(item.statusHistory) && item.statusHistory.length
        ? item.statusHistory
        : [
            {
              status: item.status || "Pending",
              updatedAt: submitted,
              updatedBy: "CityCare System",
              remarks: item.adminRemarks || "Recorded complaint status.",
            },
          ];

    return {
      ...item,
      upvotes: Number(item.upvotes) || 0,
      upvotedBy: Array.isArray(item.upvotedBy) ? item.upvotedBy : [],
      adminRemarks: item.adminRemarks || "",
      resolutionProof: item.resolutionProof || "",
      resolutionRemarks: item.resolutionRemarks || "",
      resolvedAt: item.resolvedAt || "",
      wardId: item.wardId || "",
      latitude: Number.isFinite(Number(item.latitude)) ? Number(item.latitude) : null,
      longitude: Number.isFinite(Number(item.longitude)) ? Number(item.longitude) : null,
      feedback: item.feedback && typeof item.feedback === "object" ? item.feedback : null,
      duplicateReferences: Array.isArray(item.duplicateReferences) ? item.duplicateReferences : [],
      statusHistory: history,
    };
  }

  function getComplaints() {
    const rawList = readStorage(STORAGE_KEYS.COMPLAINTS, []);
    return Array.isArray(rawList) ? rawList.map(normalizeComplaint) : [];
  }

  function saveComplaints(complaints) {
    writeStorage(STORAGE_KEYS.COMPLAINTS, complaints);
  }

  function getWards() {
    const wards = readStorage(STORAGE_KEYS.WARDS, []);
    return Array.isArray(wards) ? wards : [];
  }

  function saveWards(wards) {
    writeStorage(STORAGE_KEYS.WARDS, Array.isArray(wards) ? wards : []);
  }

  function findWardByLocality(locality) {
    const needle = normalizeText(locality);
    if (!needle) return null;
    return getWards().find((ward) => ward.active && normalizeText(`${ward.area} ${ward.wardName}`).includes(needle)) ||
      getWards().find((ward) => ward.active && needle.includes(normalizeText(ward.area))) ||
      null;
  }

  function normalizeText(value) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function textSimilarity(a, b) {
    const left = new Set(normalizeText(a).split(" ").filter((word) => word.length > 2));
    const right = new Set(normalizeText(b).split(" ").filter((word) => word.length > 2));
    if (!left.size || !right.size) return 0;
    let matches = 0;
    left.forEach((word) => { if (right.has(word)) matches += 1; });
    return (matches * 2) / (left.size + right.size);
  }

  function haversineMeters(lat1, lon1, lat2, lon2) {
    if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return Infinity;
    const earthRadius = 6371000;
    const toRad = (degrees) => degrees * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function findPossibleDuplicates(candidate) {
    if (!candidate) return [];
    return getComplaints().filter((existing) => existing.complaintId !== candidate.complaintId).filter((existing) => {
      const sameOrRelatedCategory = existing.category === candidate.category ||
        (existing.category === "Road" && candidate.category === "Other");
      const titleSimilarity = textSimilarity(candidate.title, existing.title);
      const descriptionSimilarity = textSimilarity(candidate.description, existing.description);
      const textMatch = titleSimilarity >= 0.28 || descriptionSimilarity >= 0.18;
      const distance = haversineMeters(candidate.latitude, candidate.longitude, existing.latitude, existing.longitude);
      const locationMatch = Number.isFinite(distance) ? distance <= 100 : normalizeText(candidate.locality) === normalizeText(existing.locality);
      return sameOrRelatedCategory && textMatch && locationMatch;
    }).map((existing) => ({ ...existing, duplicateDistanceMeters:
      haversineMeters(candidate.latitude, candidate.longitude, existing.latitude, existing.longitude)
    }));
  }

  /**
   * Return an identifier for the active user or persistent browser visitor for upvoting.
   */
  function getVoterId() {
    const session = getSession();
    if (session && session.userId) return session.userId;

    let visitorId = localStorage.getItem(STORAGE_KEYS.VISITOR_ID);
    if (!visitorId) {
      visitorId = `VIS-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      localStorage.setItem(STORAGE_KEYS.VISITOR_ID, visitorId);
    }
    return visitorId;
  }

  function hasUserUpvoted(complaint) {
    if (!complaint) return false;
    const voterId = getVoterId();
    return Array.isArray(complaint.upvotedBy) && complaint.upvotedBy.includes(voterId);
  }

  /**
   * Toggle community upvote for a complaint and persist in LocalStorage.
   */
  function toggleComplaintUpvote(complaintId) {
    const complaints = getComplaints();
    const idx = complaints.findIndex((c) => c.complaintId === complaintId);
    if (idx === -1) return null;

    const voterId = getVoterId();
    const target = complaints[idx];
    const votedSet = new Set(target.upvotedBy || []);
    let upvoted = false;

    if (votedSet.has(voterId)) {
      votedSet.delete(voterId);
      target.upvotes = Math.max(0, (Number(target.upvotes) || 0) - 1);
      upvoted = false;
    } else {
      votedSet.add(voterId);
      target.upvotes = (Number(target.upvotes) || 0) + 1;
      upvoted = true;
    }

    target.upvotedBy = Array.from(votedSet);
    complaints[idx] = target;
    saveComplaints(complaints);
    return { complaint: target, upvoted };
  }

  /**
   * Compute open age in days and whether an unresolved complaint is overdue (> 7 days).
   */
  function getDaysOpen(complaint) {
    if (!complaint || !complaint.submittedDate) return 0;
    const submittedMs = new Date(complaint.submittedDate).getTime();
    if (Number.isNaN(submittedMs)) return 0;
    return Math.max(0, Math.floor((Date.now() - submittedMs) / 86400000));
  }

  function isComplaintOverdue(complaint, thresholdDays = OVERDUE_DAYS) {
    if (!complaint) return false;
    const openStatuses = ["Pending", "Under Review", "In Progress"];
    if (!openStatuses.includes(complaint.status)) return false;
    return getDaysOpen(complaint) > thresholdDays;
  }

  /**
   * Format date + time cleanly for status history & audit logs.
   */
  function formatDateTime(dateStr) {
    if (!dateStr) return "N/A";
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  /**
   * Compress an uploaded image file via HTML5 Canvas before LocalStorage storage.
   */
  function compressImageFile(file, { maxWidth = 1000, maxHeight = 1000, quality = 0.76 } = {}) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error("No file selected."));
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read the selected image file."));
      reader.onload = (readEvent) => {
        const originalDataUrl = readEvent.target.result;
        if (typeof Image === "undefined" || typeof document === "undefined") {
          resolve({
            dataUrl: originalDataUrl,
            originalSize: file.size,
            compressedSize: file.size,
          });
          return;
        }

        const img = new Image();
        img.onerror = () => reject(new Error("Selected file is not a valid image."));
        img.onload = () => {
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;

          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve({
              dataUrl: originalDataUrl,
              originalSize: file.size,
              compressedSize: file.size,
            });
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          const outputMime = file.type === "image/webp" ? "image/webp" : "image/jpeg";
          const compressedDataUrl = canvas.toDataURL(outputMime, quality);
          const finalUrl =
            compressedDataUrl.length < originalDataUrl.length
              ? compressedDataUrl
              : originalDataUrl;
          const approxBytes = Math.round((finalUrl.length * 3) / 4);

          resolve({
            dataUrl: finalUrl,
            originalSize: file.size,
            compressedSize: Math.min(file.size, approxBytes),
          });
        };
        img.src = originalDataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  /**
   * Export complaint records to a downloadable RFC-4180 CSV file.
   */
  function exportComplaintsToCsv(complaints, filename = "citycare-complaints.csv") {
    if (!Array.isArray(complaints) || !complaints.length) return false;

    const escapeCsv = (val) => {
      const str = String(val ?? "").replace(/\r?\n/g, " ");
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      "Complaint ID",
      "Title",
      "Category",
      "Status",
      "Overdue (>7d)",
      "City",
      "Locality",
      "Address",
      "Incident Date",
      "Submitted Date",
      "Upvotes",
      "Admin Remarks",
    ];

    const rows = complaints.map((c) => [
      c.complaintId,
      c.title,
      c.category,
      c.status,
      isComplaintOverdue(c) ? "Yes" : "No",
      c.city,
      c.locality,
      c.address,
      c.incidentDate,
      c.submittedDate,
      c.upvotes || 0,
      c.adminRemarks || "",
    ]);

    const csvContent =
      [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 500);
    return true;
  }

  /**
   * Generate a unique Complaint ID in CC-YYYY-XXXX format.
   */
  function generateComplaintId() {
    const complaints = getComplaints();
    const existingIds = new Set(complaints.map((c) => c.complaintId));
    const year = new Date().getFullYear();
    let candidate = "";

    do {
      const randomNum = Math.floor(1000 + Math.random() * 9000);
      candidate = `CC-${year}-${randomNum}`;
    } while (existingIds.has(candidate));

    return candidate;
  }

  /**
   * Escape HTML special characters to safely render user-provided strings.
   */
  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Format an ISO date or YYYY-MM-DD string cleanly for UI display.
   */
  function formatDate(dateStr) {
    if (!dateStr) return "N/A";
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  }

  /**
   * Return badge styling info for a given complaint status.
   */
  function getStatusMeta(status) {
    return (
      STATUS_BADGE_MAP[status] || {
        className: "cc-badge-pending",
        icon: "bi-info-circle",
      }
    );
  }

  /**
   * Get current HTML file name (e.g., "index.html").
   */
  function getCurrentPageName() {
    const path = window.location.pathname.split("/").pop();
    return path || "index.html";
  }

  /**
   * Theme management (Dark / Light mode) persisted in LocalStorage.
   */
  function getTheme() {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    return saved === "dark" ? "dark" : "light";
  }

  function applyTheme(theme) {
    const normalized = theme === "dark" ? "dark" : "light";
    if (document.documentElement) {
      document.documentElement.setAttribute("data-cc-theme", normalized);
      document.documentElement.setAttribute("data-bs-theme", normalized);
    }
    localStorage.setItem(STORAGE_KEYS.THEME, normalized);

    const toggleBtn = document.getElementById("ccThemeToggleBtn");
    if (toggleBtn) {
      const icon = toggleBtn.querySelector("i");
      const label = normalized === "dark" ? "Switch to light mode" : "Switch to dark mode";
      toggleBtn.setAttribute("aria-label", label);
      toggleBtn.setAttribute("title", label);
      if (icon) {
        icon.className = normalized === "dark" ? "bi bi-sun-fill" : "bi bi-moon-stars-fill";
      }
    }

    if (typeof document !== "undefined" && typeof CustomEvent === "function") {
      document.dispatchEvent(new CustomEvent("cc-theme-changed", { detail: { theme: normalized } }));
    }
    return normalized;
  }

  function toggleTheme() {
    const nextTheme = getTheme() === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    showToast(
      nextTheme === "dark" ? "Dark mode enabled." : "Light mode enabled.",
      "info"
    );
    return nextTheme;
  }

  /**
   * Notification helpers stored in LocalStorage (citycare_notifications).
   */
  function getNotifications(userId = null) {
    const list = readStorage(STORAGE_KEYS.NOTIFICATIONS, []);
    const sorted = [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    if (!userId) return sorted;
    return sorted.filter((n) => n.userId === userId);
  }

  function addNotification({ userId, complaintId = "", title, message, type = "info" }) {
    if (!userId || !message) return null;
    const list = readStorage(STORAGE_KEYS.NOTIFICATIONS, []);
    const item = {
      id: `NTF-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      userId,
      complaintId,
      title: title || "CityCare Update",
      message,
      type,
      read: false,
      createdAt: new Date().toISOString(),
    };
    list.unshift(item);
    writeStorage(STORAGE_KEYS.NOTIFICATIONS, list.slice(0, 100));

    const activeSession = getSession();
    if (activeSession && activeSession.userId === userId) {
      syncNavbarAuth();
    }
    return item;
  }

  function markNotificationRead(notificationId) {
    const list = readStorage(STORAGE_KEYS.NOTIFICATIONS, []);
    const updated = list.map((n) =>
      n.id === notificationId ? { ...n, read: true } : n
    );
    writeStorage(STORAGE_KEYS.NOTIFICATIONS, updated);
    syncNavbarAuth();
  }

  function markAllNotificationsRead(userId) {
    const list = readStorage(STORAGE_KEYS.NOTIFICATIONS, []);
    const updated = list.map((n) =>
      n.userId === userId ? { ...n, read: true } : n
    );
    writeStorage(STORAGE_KEYS.NOTIFICATIONS, updated);
    syncNavbarAuth();
  }

  function clearNotifications(userId) {
    const list = readStorage(STORAGE_KEYS.NOTIFICATIONS, []);
    const remaining = list.filter((n) => n.userId !== userId);
    writeStorage(STORAGE_KEYS.NOTIFICATIONS, remaining);
    syncNavbarAuth();
  }

  /**
   * Shared filter and sort helper reused across My Complaints, Community, and Admin.
   */
  function filterAndSortComplaints(
    complaints,
    { query, category, status, sort, searchFields, dateFrom = "", dateTo = "" }
  ) {
    const normalizedQuery = (query || "").trim().toLowerCase();

    const filtered = complaints.filter((item) => {
      const matchesCategory = category === "All" || item.category === category;
      const matchesStatus = status === "All" || item.status === status;
      if (!matchesCategory || !matchesStatus) return false;

      if (dateFrom || dateTo) {
        const itemDateStr = String(item.submittedDate || item.incidentDate || "").slice(0, 10);
        if (dateFrom && itemDateStr < dateFrom) return false;
        if (dateTo && itemDateStr > dateTo) return false;
      }

      if (!normalizedQuery) return true;
      return searchFields.some((field) =>
        String(item[field] || "")
          .toLowerCase()
          .includes(normalizedQuery)
      );
    });

    filtered.sort((a, b) => {
      if (sort === "most-reported") {
        const diff = (Number(b.upvotes) || 0) - (Number(a.upvotes) || 0);
        if (diff !== 0) return diff;
      }
      const timeA = new Date(a.submittedDate || a.incidentDate).getTime() || 0;
      const timeB = new Date(b.submittedDate || b.incidentDate).getTime() || 0;
      return sort === "oldest" ? timeA - timeB : timeB - timeA;
    });

    return filtered;
  }

  /**
   * Shared empty state markup builder.
   */
  function renderEmptyState({ icon, title, message, actionHtml = "", wrapperClass = "col-12" }) {
    return `
      <div class="${wrapperClass}">
        <div class="cc-empty-state">
          <div class="cc-empty-icon mx-auto">
            <i class="bi ${icon}" aria-hidden="true"></i>
          </div>
          <h2 class="h5 fw-bold mb-2">${escapeHtml(title)}</h2>
          <p class="text-secondary mb-3">${escapeHtml(message)}</p>
          ${actionHtml}
        </div>
      </div>
    `;
  }

  /**
   * Shared lightweight loading indicator markup.
   */
  function showLoadingIndicator(container, label = "Loading records...") {
    if (!container) return;
    container.innerHTML = `
      <div class="col-12">
        <div class="cc-loading-box text-center py-5">
          <div class="spinner-border text-primary mb-2" role="status" aria-hidden="true"></div>
          <div class="small text-secondary fw-medium">${escapeHtml(label)}</div>
        </div>
      </div>
    `;
  }

  /**
   * Update navbar links, theme toggle, notification bell, and auth dropdown dynamically.
   */
  function syncNavbarAuth() {
    const session = getSession();
    const navList = document.querySelector(".cc-navbar .navbar-nav");
    const authContainer = document.querySelector(".cc-navbar .navbar-collapse > div");

    if (!navList || !authContainer) return;

    const currentPage = getCurrentPageName();

    // Manage "My Complaints" nav link
    const existingMyComplaints = navList.querySelector('a[href="complaints.html"]');
    if (session && !existingMyComplaints) {
      const li = document.createElement("li");
      li.className = "nav-item";
      const activeClass = currentPage === "complaints.html" ? " active" : "";
      li.innerHTML = `<a class="nav-link${activeClass}" href="complaints.html">My Complaints</a>`;
      navList.appendChild(li);
    } else if (!session && existingMyComplaints) {
      existingMyComplaints.closest("li")?.remove();
    }

    // Manage "Admin Dashboard" nav link for admin role
    const existingAdminLink = navList.querySelector('a[href="admin.html"]');
    if (session && session.role === "admin" && !existingAdminLink) {
      const li = document.createElement("li");
      li.className = "nav-item";
      const activeClass = currentPage === "admin.html" ? " active" : "";
      li.innerHTML = `<a class="nav-link${activeClass}" href="admin.html">Admin Dashboard</a>`;
      navList.appendChild(li);
    } else if ((!session || session.role !== "admin") && existingAdminLink) {
      existingAdminLink.closest("li")?.remove();
    }

    const currentTheme = getTheme();
    const themeIcon = currentTheme === "dark" ? "bi-sun-fill" : "bi-moon-stars-fill";
    const themeLabel = currentTheme === "dark" ? "Switch to light mode" : "Switch to dark mode";
    const themeBtnHtml = `
      <button
        type="button"
        class="btn btn-outline-secondary cc-icon-btn"
        id="ccThemeToggleBtn"
        aria-label="${themeLabel}"
        title="${themeLabel}"
      >
        <i class="bi ${themeIcon}" aria-hidden="true"></i>
      </button>
    `;

    if (session) {
      const roleLabel = session.role === "admin" ? "Admin" : "Citizen";
      const roleBadgeClass =
        session.role === "admin" ? "cc-role-badge-admin" : "cc-role-badge-citizen";

      const userNotifications = getNotifications(session.userId);
      const unreadCount = userNotifications.filter((n) => !n.read).length;

      const notifItemsHtml = userNotifications.length
        ? userNotifications
            .slice(0, 6)
            .map((n) => {
              const targetHref = n.complaintId
                ? `track-issue.html?id=${encodeURIComponent(n.complaintId)}`
                : "profile.html";
              return `
                <li>
                  <a
                    class="dropdown-item cc-notif-item ${n.read ? "" : "is-unread"}"
                    href="${targetHref}"
                    data-notif-id="${escapeHtml(n.id)}"
                  >
                    <div class="d-flex justify-content-between align-items-start gap-2">
                      <span class="fw-semibold small text-body">${escapeHtml(n.title)}</span>
                      ${n.read ? "" : '<span class="cc-notif-dot" aria-label="Unread"></span>'}
                    </div>
                    <div class="small text-secondary text-wrap mt-1">${escapeHtml(n.message)}</div>
                    <div class="cc-notif-time mt-1">${formatDate(n.createdAt)}</div>
                  </a>
                </li>
              `;
            })
            .join("")
        : `<li class="px-3 py-4 text-center small text-secondary">No notifications yet.</li>`;

      const adminDropdownItem =
        session.role === "admin"
          ? `
            <li>
              <a class="dropdown-item py-2" href="admin.html">
                <i class="bi bi-speedometer2 me-2 text-primary-blue" aria-hidden="true"></i>Admin Dashboard
              </a>
            </li>
          `
          : "";

      authContainer.className = "d-flex flex-wrap align-items-center gap-2 pt-2 pt-lg-0";
      authContainer.innerHTML = `
        ${themeBtnHtml}
        <div class="dropdown">
          <button
            type="button"
            class="btn btn-outline-secondary cc-icon-btn position-relative"
            id="ccNotifBtn"
            data-bs-toggle="dropdown"
            data-bs-auto-close="outside"
            aria-expanded="false"
            aria-label="Notifications"
            title="Notifications"
          >
            <i class="bi bi-bell-fill" aria-hidden="true"></i>
            ${
              unreadCount > 0
                ? `<span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger cc-notif-badge">${
                    unreadCount > 9 ? "9+" : unreadCount
                  }</span>`
                : ""
            }
          </button>
          <ul class="dropdown-menu dropdown-menu-end shadow border cc-notif-dropdown p-0" aria-labelledby="ccNotifBtn">
            <li class="px-3 py-2 border-bottom d-flex justify-content-between align-items-center">
              <span class="fw-bold small">Notifications (${unreadCount} unread)</span>
              ${
                userNotifications.length
                  ? `<div class="d-flex gap-2">
                      <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" id="ccMarkAllReadBtn">Mark read</button>
                      <button type="button" class="btn btn-link btn-sm p-0 text-danger text-decoration-none" id="ccClearNotifBtn">Clear</button>
                    </div>`
                  : ""
              }
            </li>
            <div class="cc-notif-list">${notifItemsHtml}</div>
          </ul>
        </div>
        <div class="dropdown">
          <button
            class="btn btn-outline-primary cc-btn-outline dropdown-toggle d-flex align-items-center gap-2 px-3"
            type="button"
            id="ccUserMenuBtn"
            data-bs-toggle="dropdown"
            aria-expanded="false"
          >
            <i class="bi bi-person-circle" aria-hidden="true"></i>
            <span class="cc-nav-username">${escapeHtml(session.name)}</span>
            <span class="badge rounded-pill ${roleBadgeClass}">${roleLabel}</span>
          </button>
          <ul class="dropdown-menu dropdown-menu-end shadow-sm border cc-user-dropdown" aria-labelledby="ccUserMenuBtn">
            <li class="px-3 py-2 border-bottom">
              <div class="fw-semibold small">${escapeHtml(session.name)}</div>
              <div class="text-secondary cc-dropdown-email">${escapeHtml(session.email)}</div>
            </li>
            ${adminDropdownItem}
            <li>
              <a class="dropdown-item py-2" href="profile.html">
                <i class="bi bi-person-badge me-2 text-primary-blue" aria-hidden="true"></i>My Profile
              </a>
            </li>
            <li>
              <a class="dropdown-item py-2" href="complaints.html">
                <i class="bi bi-journal-text me-2 text-primary-blue" aria-hidden="true"></i>My Complaints
              </a>
            </li>
            <li>
              <a class="dropdown-item py-2" href="report-issue.html">
                <i class="bi bi-megaphone me-2 text-primary-blue" aria-hidden="true"></i>Report an Issue
              </a>
            </li>
            <li>
              <a class="dropdown-item py-2" href="track-issue.html">
                <i class="bi bi-search me-2 text-primary-blue" aria-hidden="true"></i>Track Complaint
              </a>
            </li>
            <li><hr class="dropdown-divider my-1" /></li>
            <li>
              <button type="button" class="dropdown-item py-2 text-danger" id="ccLogoutBtn">
                <i class="bi bi-box-arrow-right me-2" aria-hidden="true"></i>Logout
              </button>
            </li>
          </ul>
        </div>
      `;

      const logoutBtn = document.getElementById("ccLogoutBtn");
      if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
          clearSession();
          window.location.href = "login.html?loggedOut=1";
        });
      }

      const markAllBtn = document.getElementById("ccMarkAllReadBtn");
      if (markAllBtn) {
        markAllBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          markAllNotificationsRead(session.userId);
        });
      }

      const clearBtn = document.getElementById("ccClearNotifBtn");
      if (clearBtn) {
        clearBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          clearNotifications(session.userId);
        });
      }

      authContainer.querySelectorAll("[data-notif-id]").forEach((el) => {
        el.addEventListener("click", () => {
          markNotificationRead(el.getAttribute("data-notif-id"));
        });
      });
    } else {
      authContainer.className = "d-flex flex-wrap align-items-center gap-2 pt-2 pt-lg-0";
      authContainer.innerHTML = `
        ${themeBtnHtml}
        <a href="login.html" class="btn btn-outline-primary cc-btn-outline px-3">
          <i class="bi bi-box-arrow-in-right me-1" aria-hidden="true"></i>Login
        </a>
        <a href="register.html" class="btn btn-primary cc-btn-primary px-3">
          <i class="bi bi-person-plus me-1" aria-hidden="true"></i>Register
        </a>
      `;
    }

    const themeBtn = document.getElementById("ccThemeToggleBtn");
    if (themeBtn) {
      themeBtn.addEventListener("click", toggleTheme);
    }
  }

  /**
   * Render an inline dismissible Bootstrap alert inside a target container.
   */
  function showAlert(container, message, type = "danger") {
    if (!container) return;
    const iconMap = {
      success: "bi-check-circle-fill",
      danger: "bi-exclamation-triangle-fill",
      warning: "bi-exclamation-circle-fill",
      info: "bi-info-circle-fill",
    };
    const icon = iconMap[type] || "bi-info-circle-fill";
    container.innerHTML = `
      <div class="alert alert-${type} alert-dismissible fade show d-flex align-items-center gap-2 mb-3" role="alert">
        <i class="bi ${icon} flex-shrink-0" aria-hidden="true"></i>
        <div>${escapeHtml(message)}</div>
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
      </div>
    `;
  }

  /**
   * Display a floating Bootstrap 5 toast notification on any page.
   */
  function showToast(message, type = "success") {
    if (!document.body) return;

    let toastContainer = document.getElementById("ccToastContainer");
    if (!toastContainer) {
      toastContainer = document.createElement("div");
      toastContainer.id = "ccToastContainer";
      toastContainer.className = "toast-container position-fixed bottom-0 end-0 p-3 cc-toast-container";
      document.body.appendChild(toastContainer);
    }

    const colorMap = {
      success: "text-bg-success",
      danger: "text-bg-danger",
      warning: "text-bg-warning",
      info: "text-bg-primary",
    };
    const iconMap = {
      success: "bi-check-circle-fill",
      danger: "bi-exclamation-triangle-fill",
      warning: "bi-exclamation-circle-fill",
      info: "bi-info-circle-fill",
    };

    const toastEl = document.createElement("div");
    toastEl.className = `toast align-items-center border-0 ${colorMap[type] || "text-bg-primary"}`;
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    toastEl.setAttribute("aria-atomic", "true");
    toastEl.innerHTML = `
      <div class="d-flex">
        <div class="toast-body d-flex align-items-center gap-2">
          <i class="bi ${iconMap[type] || "bi-info-circle-fill"}" aria-hidden="true"></i>
          <span>${escapeHtml(message)}</span>
        </div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
      </div>
    `;
    toastContainer.appendChild(toastEl);

    if (typeof bootstrap !== "undefined" && bootstrap.Toast) {
      const bsToast = new bootstrap.Toast(toastEl, { delay: 3200 });
      bsToast.show();
      toastEl.addEventListener("hidden.bs.toast", () => toastEl.remove());
    } else {
      toastEl.classList.add("show");
      setTimeout(() => toastEl.remove(), 3200);
    }
  }

  /**
   * Shared Bootstrap validation feedback helper reused across all forms.
   */
  function setFieldValidity(inputEl, isValid, message = "") {
    if (!inputEl) return isValid;
    const container = inputEl.closest(".cc-field-group") || inputEl.parentElement;
    const feedbackEl = container ? container.querySelector(".invalid-feedback") : null;

    if (isValid) {
      inputEl.classList.remove("is-invalid");
      inputEl.classList.add("is-valid");
    } else {
      inputEl.classList.remove("is-valid");
      inputEl.classList.add("is-invalid");
      if (feedbackEl && message) {
        feedbackEl.textContent = message;
      }
    }
    return isValid;
  }

  /**
   * Dynamically synchronize homepage statistics cards with live LocalStorage data.
   */
  function updateHomepageStats() {
    const statsGrid = document.querySelector(".cc-stats-grid");
    if (!statsGrid) return;

    const complaints = getComplaints();
    const users = getUsers();

    const totalCount = complaints.length;
    const resolvedCount = complaints.filter((c) => c.status === "Resolved").length;
    const inProgressCount = complaints.filter((c) => c.status === "In Progress").length;
    const citizenCount = users.filter((u) => u.role === "citizen").length;
    const resolvedRate = totalCount > 0 ? Math.round((resolvedCount / totalCount) * 100) : 0;

    const statNumbers = statsGrid.querySelectorAll(".cc-stat-number");
    const values = [totalCount, resolvedCount, inProgressCount, citizenCount];

    statNumbers.forEach((headingEl, index) => {
      const counterSpan = headingEl.querySelector(".counter[data-target]");
      if (!counterSpan || values[index] === undefined) return;
      counterSpan.setAttribute("data-target", String(values[index]));
      headingEl.innerHTML = `<span class="counter" data-target="${values[index]}">${values[index].toLocaleString("en-US")}</span>`;
    });

    const statPills = statsGrid.querySelectorAll(".cc-stat-pill");
    if (statPills[1]) {
      statPills[1].textContent = `${resolvedRate}% Rate`;
    }
  }

  return {
    STORAGE_KEYS,
    CATEGORIES,
    CATEGORY_ICONS,
    STATUS_FLOW,
    OVERDUE_DAYS,
    DEFAULT_IMAGE,
    seedDemoData,
    getUsers,
    saveUsers,
    getSession,
    setSession,
    clearSession,
    normalizeComplaint,
    getComplaints,
    saveComplaints,
    getWards,
    saveWards,
    findWardByLocality,
    normalizeText,
    textSimilarity,
    haversineMeters,
    findPossibleDuplicates,
    generateComplaintId,
    getVoterId,
    hasUserUpvoted,
    toggleComplaintUpvote,
    getDaysOpen,
    isComplaintOverdue,
    compressImageFile,
    exportComplaintsToCsv,
    escapeHtml,
    formatDate,
    formatDateTime,
    getStatusMeta,
    getCurrentPageName,
    getTheme,
    applyTheme,
    toggleTheme,
    getNotifications,
    addNotification,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    filterAndSortComplaints,
    renderEmptyState,
    showLoadingIndicator,
    syncNavbarAuth,
    setFieldValidity,
    showAlert,
    showToast,
    updateHomepageStats,
  };
})();

window.CityCareApp = CityCareApp;

// Apply saved theme immediately to minimize flash before DOMContentLoaded
CityCareApp.applyTheme(CityCareApp.getTheme());

document.addEventListener("DOMContentLoaded", () => {
  CityCareApp.applyTheme(CityCareApp.getTheme());
  CityCareApp.seedDemoData();
  CityCareApp.syncNavbarAuth();
  CityCareApp.updateHomepageStats();
  initNavbarInteractions();
  initSmoothScrolling();
  initStatCounters();
  initCategoryCards();
  initBackToTopButton();

  const params = new URLSearchParams(window.location.search);
  if (params.get("unauthorized") === "1") {
    CityCareApp.showToast("Admin privileges are required to access that page.", "danger");
  }
});

/**
 * 1. Navbar scroll shadow and Bootstrap mobile menu auto-close on link click.
 */
function initNavbarInteractions() {
  const navbar = document.querySelector(".cc-navbar");
  const navCollapseEl = document.getElementById("mainNavbar");

  if (navbar) {
    const toggleNavbarShadow = () => {
      navbar.classList.toggle("is-scrolled", window.scrollY > 12);
    };

    toggleNavbarShadow();
    window.addEventListener("scroll", toggleNavbarShadow, { passive: true });
  }

  if (navCollapseEl && typeof bootstrap !== "undefined") {
    const navLinks = navCollapseEl.querySelectorAll(".nav-link, .dropdown-item[href]");
    navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        if (navCollapseEl.classList.contains("show")) {
          const bsCollapse = bootstrap.Collapse.getOrCreateInstance(navCollapseEl);
          bsCollapse.hide();
        }
      });
    });
  }
}

/**
 * 2. Smooth scrolling for same-page anchor links.
 */
function initSmoothScrolling() {
  const anchorLinks = document.querySelectorAll('a[href^="#"]');

  anchorLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      const targetId = link.getAttribute("href");
      if (!targetId || targetId === "#") return;

      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;

      event.preventDefault();
      targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

/**
 * 3. Animate statistic numbers when the statistics section enters the viewport.
 */
function initStatCounters() {
  const counters = document.querySelectorAll(".counter[data-target]");
  if (!counters.length) return;

  const animateCounter = (counterEl) => {
    const target = Number(counterEl.getAttribute("data-target"));
    if (!Number.isFinite(target) || target <= 0) return;

    const duration = 1200;
    const startTime = performance.now();

    const updateFrame = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic for natural deceleration
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      const currentValue = Math.round(target * easedProgress);

      counterEl.textContent = currentValue.toLocaleString("en-US");

      if (progress < 1) {
        requestAnimationFrame(updateFrame);
      } else {
        counterEl.textContent = target.toLocaleString("en-US");
      }
    };

    requestAnimationFrame(updateFrame);
  };

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.35 }
    );

    counters.forEach((counter) => observer.observe(counter));
  } else {
    counters.forEach(animateCounter);
  }
}

/**
 * 4. Interactive category cards: highlight on click/keyboard and navigate via Report Now link.
 */
function initCategoryCards() {
  const categoryCards = document.querySelectorAll(".cc-category-card");
  if (!categoryCards.length) return;

  const clearSelected = () => {
    categoryCards.forEach((card) => card.classList.remove("is-selected"));
  };

  categoryCards.forEach((card) => {
    const reportLink = card.querySelector(".cc-btn-category");

    card.addEventListener("click", (event) => {
      // Let direct button clicks navigate normally
      if (event.target.closest("a")) return;

      clearSelected();
      card.classList.add("is-selected");

      if (reportLink) {
        window.location.href = reportLink.getAttribute("href");
      }
    });

    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        clearSelected();
        card.classList.add("is-selected");
        if (reportLink) {
          window.location.href = reportLink.getAttribute("href");
        }
      }
    });
  });
}

/**
 * 5. Back-to-top floating button visibility and click scroll behavior.
 */
function initBackToTopButton() {
  const backToTopBtn = document.getElementById("backToTopBtn");
  if (!backToTopBtn) return;

  const toggleButtonVisibility = () => {
    backToTopBtn.classList.toggle("is-visible", window.scrollY > 360);
  };

  toggleButtonVisibility();
  window.addEventListener("scroll", toggleButtonVisibility, { passive: true });

  backToTopBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}
