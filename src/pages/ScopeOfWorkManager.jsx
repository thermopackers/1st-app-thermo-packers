import React, { useEffect, useMemo, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../axiosInstance";
import InternalNavbar from "../components/InternalNavbar";
import Swal from "sweetalert2";
import toast from "react-hot-toast";
import { motion } from "framer-motion";

const ScopeOfWorkManager = () => {
  const navigate = useNavigate();
  const [scopes, setScopes] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
const [newScopeName, setNewScopeName] = useState("");
const [newScopeDescription, setNewScopeDescription] = useState("");
const [newScopeMedia, setNewScopeMedia] = useState([]);        // NEW
const [newScopeYoutube, setNewScopeYoutube] = useState("");    // NEW
const [uploadingNew, setUploadingNew] = useState(false);       // NEW
const [saving, setSaving] = useState(false);
const CLOUDINARY_CLOUD_NAME = "dcr8k5amk";
const CLOUDINARY_UPLOAD_PRESET = "PF_upload_preset";

// Upload a single file to Cloudinary (unsigned preset)
const uploadToCloudinary = async (file) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

  // PDFs / docs must use "raw"; images can use "image"
  const isImage = file.type.startsWith("image/");
  const resourceType = isImage ? "image" : "raw";

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`,
    { method: "POST", body: formData }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || "Upload failed");
  }

  return res.json(); // { secure_url, public_id, ... }
};

// Normalize a YouTube URL into an embeddable URL
const getYouTubeEmbedUrl = (url) => {
  if (!url) return "";
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([\w-]{11})/,
    /(?:youtu\.be\/)([\w-]{11})/,
    /(?:youtube\.com\/embed\/)([\w-]{11})/,
    /(?:youtube\.com\/shorts\/)([\w-]{11})/,
  ];
  for (const p of patterns) {
    const m = trimmed.match(p);
    if (m) return `https://www.youtube.com/embed/${m[1]}`;
  }
  return "";
};

  // ---------- FETCH ----------
  const fetchAll = async () => {
    try {
      setLoading(true);
      const [scopesRes, usersRes] = await Promise.all([
        axiosInstance.get("/scope-of-work"),
        axiosInstance.get("/users/all"),
      ]);
      setScopes(scopesRes.data || []);
      setUsers(usersRes.data || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

const handleCreate = async () => {
  if (!newScopeName.trim()) return;

  try {
    setSaving(true);

    await axiosInstance.post("/scope-of-work", {
      name: newScopeName.trim(),
      description: newScopeDescription.trim(),
      media: newScopeMedia,
      youtubeUrl: newScopeYoutube.trim(),
    });

    toast.success("Scope of work added");

    setNewScopeName("");
    setNewScopeDescription("");
    setNewScopeMedia([]);
    setNewScopeYoutube("");

    fetchAll();
  } catch (err) {
    toast.error(err.response?.data?.message || "Failed to add");
  } finally {
    setSaving(false);
  }
};

// NEW: handle file selection for the "new scope" form
const handleNewFiles = async (e) => {
  const files = Array.from(e.target.files || []);
  if (files.length === 0) return;

  try {
    setUploadingNew(true);
    const uploaded = [];
    for (const file of files) {
      const data = await uploadToCloudinary(file);
      uploaded.push({
        url: data.secure_url,
        publicId: data.public_id,
        name: file.name,
        type: file.type.startsWith("image/") ? "image" : "pdf",
      });
    }
    setNewScopeMedia((prev) => [...prev, ...uploaded]);
    toast.success(`${uploaded.length} file(s) uploaded`);
  } catch (err) {
    toast.error(err.message || "Upload failed");
  } finally {
    setUploadingNew(false);
    e.target.value = ""; // allow re-selecting same file
  }
};

// NEW: remove a file from "new scope" form
const removeNewMedia = (idx) => {
  setNewScopeMedia((prev) => prev.filter((_, i) => i !== idx));
};

const handleRename = async (scope) => {
  // hold uploads made inside the modal
  let tempMedia = [...(scope.media || [])];

  const { value } = await Swal.fire({
    title: "Edit Scope of Work",
    html: `
      <div style="text-align:left; margin-top:15px; max-height:60vh; overflow-y:auto; padding-right:4px;">
        <label style="font-size:13px; font-weight:600; display:block; margin-bottom:6px;">
          Scope of Work Name
        </label>

        <input
          id="swal-scope-name"
          class="swal2-input"
          placeholder="Enter scope name"
          style="width:85%; margin:0 0 16px;"
        />

        <label style="font-size:13px; font-weight:600; display:block; margin-bottom:6px;">
          Description
        </label>

        <textarea
          id="swal-scope-description"
          class="swal2-textarea"
          placeholder="Enter scope description..."
          style="width:85%; height:100px; margin:0 0 16px;"
        ></textarea>

        <label style="font-size:13px; font-weight:600; display:block; margin-bottom:6px;">
          YouTube Video Link
        </label>

        <input
          id="swal-scope-youtube"
          class="swal2-input"
          placeholder="https://youtube.com/watch?v=..."
          style="width:85%; margin:0 0 16px;"
        />

        <label style="font-size:13px; font-weight:600; display:block; margin-bottom:6px;">
          PDFs / Photos
        </label>

        <input
          id="swal-scope-files"
          type="file"
          accept="application/pdf,image/*"
          multiple
          style="width:85%; margin:0 0 10px; font-size:12px;"
        />

        <div id="swal-media-list" style="width:85%;"></div>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: "Save Changes",
    confirmButtonColor: "#4f46e5",
    cancelButtonColor: "#6b7280",
    focusConfirm: false,
    didOpen: () => {
      document.getElementById("swal-scope-name").value = scope.name || "";
      document.getElementById("swal-scope-description").value =
        scope.description || "";
      document.getElementById("swal-scope-youtube").value =
        scope.youtubeUrl || "";

      const renderMedia = () => {
        const box = document.getElementById("swal-media-list");
        if (!box) return;
        if (tempMedia.length === 0) {
          box.innerHTML = `<p style="font-size:11px;color:#9ca3af;font-style:italic;">No files attached.</p>`;
          return;
        }
        box.innerHTML = tempMedia
          .map(
            (m, i) => `
            <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;background:#f3f4f6;border-radius:8px;margin-bottom:6px;">
              <span style="font-size:11px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${
                m.type === "image" ? "🖼️" : "📄"
              } ${m.name || "file"}</span>
              <button type="button" data-idx="${i}" class="swal-remove-media" style="color:#ef4444;font-weight:700;background:none;border:none;cursor:pointer;">✕</button>
            </div>`
          )
          .join("");

        box.querySelectorAll(".swal-remove-media").forEach((btn) => {
          btn.onclick = () => {
            const idx = Number(btn.getAttribute("data-idx"));
            tempMedia.splice(idx, 1);
            renderMedia();
          };
        });
      };
      renderMedia();

      const fileInput = document.getElementById("swal-scope-files");
      fileInput.onchange = async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        Swal.showLoading();
        try {
          for (const file of files) {
            const data = await uploadToCloudinary(file);
            tempMedia.push({
              url: data.secure_url,
              publicId: data.public_id,
              name: file.name,
              type: file.type.startsWith("image/") ? "image" : "pdf",
            });
          }
          Swal.hideLoading();
          renderMedia();
          toast.success("File(s) uploaded");
        } catch (err) {
          Swal.hideLoading();
          toast.error(err.message || "Upload failed");
        }
        e.target.value = "";
      };
    },
    preConfirm: () => {
      const name = document.getElementById("swal-scope-name").value.trim();
      const description = document
        .getElementById("swal-scope-description")
        .value.trim();
      const youtubeUrl = document
        .getElementById("swal-scope-youtube")
        .value.trim();

      if (!name) {
        Swal.showValidationMessage("Scope name is required");
        return false;
      }

      return { name, description, youtubeUrl, media: tempMedia };
    },
  });

  if (!value) return;

  try {
    await axiosInstance.put(`/scope-of-work/${scope._id}`, {
      name: value.name,
      description: value.description,
      youtubeUrl: value.youtubeUrl,
      media: value.media,
    });

    toast.success("Scope of work updated successfully");

    fetchAll();
  } catch (err) {
    toast.error(
      err.response?.data?.message || "Failed to update scope of work"
    );
  }
};

  const handleDelete = async (scope) => {
    const confirm = await Swal.fire({
      title: `Delete "${scope.name}"?`,
      text: "This will remove this scope of work from all users.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      confirmButtonText: "Yes, delete",
    });
    if (!confirm.isConfirmed) return;
    try {
      await axiosInstance.delete(`/scope-of-work/${scope._id}`);
      toast.success("Deleted");
      fetchAll();
    } catch (err) {
      toast.error("Failed to delete");
    }
  };

  // ---------- ASSIGN (with optional position) ----------
  const assignToUser = async (userId, scopeName, position = null) => {
    try {
      await axiosInstance.post("/scope-of-work/assign", {
        userId,
        scopeName,
        position,
      });

      setUsers((prev) =>
        prev.map((u) => {
          if (u._id !== userId) return u;
          if ((u.scopeOfWork || []).includes(scopeName)) return u;

          const arr = [...(u.scopeOfWork || [])];
          if (position === null || position === undefined) {
            arr.push(scopeName);
          } else {
            while (arr.length < position) arr.push("");
            if (position >= arr.length) arr.push(scopeName);
            else arr.splice(position, 0, scopeName);
          }
          // trim trailing empty
          while (arr.length > 0 && arr[arr.length - 1] === "") arr.pop();
          return { ...u, scopeOfWork: arr };
        })
      );
      toast.success(`Assigned "${scopeName}"`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to assign");
    }
  };

  // ---------- UNASSIGN ----------
  const unassignFromUser = async (userId, scopeName) => {
    const confirm = await Swal.fire({
      title: "Remove Responsibility?",
      text: `Remove "${scopeName}" from this user?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      confirmButtonText: "Remove",
    });
    if (!confirm.isConfirmed) return;

    try {
      await axiosInstance.post("/scope-of-work/unassign", {
        userId,
        scopeName,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u._id === userId
            ? {
                ...u,
                scopeOfWork: (u.scopeOfWork || []).filter(
                  (s) => s !== scopeName
                ),
              }
            : u
        )
      );
      toast.success("Removed");
    } catch (err) {
      toast.error("Failed to unassign");
    }
  };

  // ---------- COMPUTED ----------
  const usersWithAnyScope = users.filter(
    (u) => (u.scopeOfWork || []).filter(Boolean).length > 0
  );

  // How many responsibility columns to render
  const maxResponsibilityCount = useMemo(() => {
    const dataMax = users.reduce(
      (max, u) => Math.max(max, (u.scopeOfWork || []).length),
      0
    );
    return Math.max(2, dataMax); // always at least 1st & 2nd
  }, [users]);

  // Green shades cycling for arbitrary number of columns
  const positionStyles = [
    {
      header: "bg-lime-200 text-lime-900",
      cell: "bg-lime-100/70",
      chip: "bg-lime-200 text-lime-900 border-lime-400",
      dot: "bg-lime-600",
      remove: "text-lime-800",
    },
    {
      header: "bg-green-800 text-green-50",
      cell: "bg-green-800/90",
      chip: "bg-green-900 text-green-50 border-green-700",
      dot: "bg-green-300",
      remove: "text-green-300",
    },
    {
      header: "bg-emerald-700 text-emerald-50",
      cell: "bg-emerald-700/80",
      chip: "bg-emerald-800 text-emerald-50 border-emerald-600",
      dot: "bg-emerald-200",
      remove: "text-emerald-100",
    },
    {
      header: "bg-teal-700 text-teal-50",
      cell: "bg-teal-700/80",
      chip: "bg-teal-800 text-teal-50 border-teal-600",
      dot: "bg-teal-200",
      remove: "text-teal-100",
    },
    {
      header: "bg-green-600 text-green-50",
      cell: "bg-green-600/80",
      chip: "bg-green-700 text-green-50 border-green-500",
      dot: "bg-green-200",
      remove: "text-green-100",
    },
  ];

  const getStyle = (pos) => positionStyles[pos % positionStyles.length];

  const ordinal = (n) => {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-white">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
          <p className="text-blue-700 font-semibold">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <InternalNavbar />
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white py-8 px-4">
        <div className="max-w-7xl mx-auto">
          {/* HEADER */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                📋 Scope of Work Manager
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Create, edit, delete scope of works and assign them to
                employees at any priority level
              </p>
            </div>
            <button
              onClick={() => navigate(-1)}
              className="glass-btn px-4 py-2 rounded-xl text-gray-700 font-medium"
            >
              ← Back
            </button>
          </div>

          {/* MASTER LIST */}
          <div className="bg-white rounded-2xl shadow-md p-5 sm:p-6 mb-6">
            <h2 className="text-lg font-bold text-gray-800 mb-4">
              🗂️ Master List of Scope of Works ({scopes.length})
            </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">

  {/* Scope Name */}
  <input
    type="text"
    placeholder="Enter scope of work name..."
    value={newScopeName}
    onChange={(e) => setNewScopeName(e.target.value)}
    onKeyDown={(e) => {
      if (e.key === "Enter") handleCreate();
    }}
    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-400 outline-none"
  />

  {/* Scope Description */}
  <textarea
    placeholder="Enter scope description..."
    value={newScopeDescription}
    onChange={(e) => setNewScopeDescription(e.target.value)}
    rows={2}
    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-400 outline-none resize-y"
  />

</div>

{/* NEW: YouTube link */}
<div className="mb-3">
  <label className="block text-xs font-semibold text-gray-600 mb-1">
    YouTube Video Link (optional)
  </label>
  <input
    type="text"
    placeholder="https://youtube.com/watch?v=..."
    value={newScopeYoutube}
    onChange={(e) => setNewScopeYoutube(e.target.value)}
    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-400 outline-none"
  />
</div>

{/* NEW: Media upload */}
<div className="mb-3">
  <label className="block text-xs font-semibold text-gray-600 mb-1">
    Upload PDFs / Photos (multiple)
  </label>
  <input
    type="file"
    accept="application/pdf,image/*"
    multiple
    onChange={handleNewFiles}
    disabled={uploadingNew}
    className="w-full text-xs border border-gray-300 rounded-lg px-3 py-2 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold cursor-pointer"
  />
  {uploadingNew && (
    <p className="text-[11px] text-indigo-600 mt-1">Uploading...</p>
  )}

  {newScopeMedia.length > 0 && (
    <div className="mt-2 flex flex-wrap gap-2">
      {newScopeMedia.map((m, i) => (
        <div
          key={i}
          className="flex items-center gap-2 bg-indigo-50 border border-indigo-200 rounded-lg px-2 py-1 text-[11px]"
        >
          <span className="truncate max-w-[120px]">
            {m.type === "image" ? "🖼️" : "📄"} {m.name}
          </span>
          <button
            onClick={() => removeNewMedia(i)}
            className="text-red-500 font-bold"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  )}
</div>

<div className="flex justify-end mb-5">
  <button
    onClick={handleCreate}
    disabled={saving || uploadingNew || !newScopeName.trim()}
    className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-5 py-2.5 rounded-lg font-semibold text-sm transition"
  >
    {saving ? "Adding..." : "+ Add Scope of Work"}
  </button>
</div>

           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">

  {scopes.length === 0 && (
    <p className="text-sm text-gray-400 italic col-span-full">
      No scope of works yet. Add your first one above.
    </p>
  )}

  {scopes.map((s) => {
    const usage = users.reduce(
      (count, u) =>
        (u.scopeOfWork || []).includes(s.name)
          ? count + 1
          : count,
      0
    );

    return (
      <motion.div
        key={s._id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 hover:shadow-md transition-shadow"
      >

        {/* Scope Header */}
        <div className="flex items-start justify-between gap-2">

          <div className="min-w-0">
            <h3 className="font-bold text-indigo-900 text-sm break-words">
              {s.name}
            </h3>

            <span className="inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-indigo-200 text-indigo-700">
              {usage} user{usage === 1 ? "" : "s"}
            </span>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">

            <button
              onClick={() => handleRename(s)}
              title="Edit scope and description"
              className="text-indigo-600 hover:text-indigo-800 text-sm"
            >
              ✏️
            </button>

            <button
              onClick={() => handleDelete(s)}
              title="Delete"
              className="text-red-500 hover:text-red-700 text-sm"
            >
              ✕
            </button>

          </div>
        </div>

            {/* Description */}
        <div className="mt-3 pt-3 border-t border-indigo-200">

          <p className="text-[11px] font-semibold text-indigo-700 mb-1">
            DESCRIPTION
          </p>

          <p className="text-xs text-gray-600 whitespace-pre-wrap break-words leading-relaxed">
            {s.description || "No description added yet."}
          </p>

          {/* NEW: YouTube video preview */}
          {s.youtubeUrl && getYouTubeEmbedUrl(s.youtubeUrl) && (
            <div className="mt-3">
              <p className="text-[11px] font-semibold text-indigo-700 mb-1">
                YOUTUBE VIDEO
              </p>
              <div className="rounded-lg overflow-hidden border border-indigo-200 aspect-video">
                <iframe
                  src={getYouTubeEmbedUrl(s.youtubeUrl)}
                  title="YouTube video"
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          )}

          {/* NEW: Attached media */}
          {Array.isArray(s.media) && s.media.length > 0 && (
            <div className="mt-3">
              <p className="text-[11px] font-semibold text-indigo-700 mb-1">
                ATTACHMENTS ({s.media.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {s.media.map((m, i) => (
                  <a
                    key={i}
                    href={m.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 bg-white border border-indigo-200 rounded-lg px-2.5 py-1.5 text-[11px] text-indigo-700 hover:bg-indigo-100 transition"
                  >
                    <span>{m.type === "image" ? "🖼️" : "📄"}</span>
                    <span className="truncate max-w-[140px]">
                      {m.name || "View file"}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}

        </div>

      </motion.div>
    );
  })}

</div>
          </div>

          {/* RESPONSIBILITY TABLE */}
          <div className="bg-white rounded-2xl shadow-md overflow-hidden">
            <div className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">📊 Responsibility Overview</h2>
                <p className="text-xs text-indigo-100 mt-0.5">
                  Users and their {maxResponsibilityCount} priority level(s)
                </p>
              </div>
           
            </div>

            <div className="overflow-x-auto">
              {usersWithAnyScope.length === 0 ? (
                <div className="text-center py-14 px-4">
                  <div className="text-5xl mb-3 opacity-60">📭</div>
                  <p className="text-sm text-gray-600 font-medium">
                    No responsibilities assigned yet.
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    Use the assign panel below to assign scope of work to users.
                  </p>
                </div>
              ) : (
                <table className="w-full text-sm text-left">
                  <thead className="bg-gray-100 text-gray-700 uppercase text-xs">
                    <tr>
                      <th className="px-4 py-3 w-12">#</th>
                      <th className="px-4 py-3 min-w-[200px]">User</th>
                      {Array.from({ length: maxResponsibilityCount }).map(
                        (_, i) => (
                          <th
                            key={i}
                            className={`px-4 py-3 min-w-[180px] ${getStyle(i).header}`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className={`w-2 h-2 rounded-full ${getStyle(i).dot}`}
                              />
                              {ordinal(i + 1)} Responsibility
                            </span>
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {[...usersWithAnyScope]
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((u, idx) => (
                        <tr
                          key={u._id}
                          className="border-b hover:bg-gray-50 transition-colors"
                        >
                          <td className="px-4 py-3 text-gray-500">{idx + 1}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              {u.profilePicture ? (
                                <img
                                  src={u.profilePicture}
                                  alt=""
                                  className="w-9 h-9 rounded-full object-cover border flex-shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                                  {u.name?.charAt(0)?.toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-semibold text-gray-800 truncate">
                                  {u.name}
                                </p>
                                <p className="text-[11px] text-gray-500 capitalize truncate">
                                  {u.designation || "—"}
                                </p>
                              </div>
                            </div>
                          </td>

                          {Array.from({ length: maxResponsibilityCount }).map(
                            (_, i) => {
                              const scopeName = (u.scopeOfWork || [])[i] || "";
                              const style = getStyle(i);
                              return (
                                <td
                                  key={i}
                                  className={`px-4 py-3 ${style.cell}`}
                                >
                                  {scopeName ? (
                                    <span
                                      className={`inline-flex items-center gap-1.5 border px-2.5 py-1 rounded-full text-xs font-semibold max-w-full shadow-sm ${style.chip}`}
                                    >
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${style.dot}`}
                                      />
                                      <span className="truncate">
                                        {scopeName}
                                      </span>
                                      <button
                                        onClick={() =>
                                          unassignFromUser(u._id, scopeName)
                                        }
                                        className={`ml-1 font-bold flex-shrink-0 ${style.remove} hover:text-red-500`}
                                        title="Remove"
                                      >
                                        ✕
                                      </button>
                                    </span>
                                  ) : (
                                    <span className="text-gray-400 text-xs italic">
                                      —
                                    </span>
                                  )}
                                </td>
                              );
                            }
                          )}
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>

            {usersWithAnyScope.length > 0 && (
              <div className="bg-gray-50 border-t px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
                <span>
                  Showing <strong>{usersWithAnyScope.length}</strong> user(s)
                  with responsibilities
                </span>
              
              </div>
            )}
          </div>

          {/* ASSIGN PANEL */}
          <AssignPanel
            scopes={scopes}
            users={users}
            onAssign={assignToUser}
            disabled={saving}
            maxResponsibilityCount={maxResponsibilityCount}
          />
        </div>
      </div>
    </>
  );
};

// ============ ASSIGN PANEL ============
const AssignPanel = ({
  scopes,
  users,
  onAssign,
  maxResponsibilityCount,
}) => {
  const [selectedScope, setSelectedScope] = useState("");
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState(""); // "" = auto (push to end)

  const scopeUsage = {};
  users.forEach((u) => {
    (u.scopeOfWork || []).forEach((s) => {
      if (s) scopeUsage[s] = (scopeUsage[s] || 0) + 1;
    });
  });

  const selectedUsage = selectedScope ? scopeUsage[selectedScope] || 0 : 0;

  const visibleUsers = users.filter((u) => {
    if (!search.trim()) return true;
    return (
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      (u.designation || "").toLowerCase().includes(search.toLowerCase())
    );
  });

  const ordinal = (n) => {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };

  // Provide slots 0..max+2 so admins can always go one step beyond the current max
  const positionOptions = Array.from(
    { length: Math.max(maxResponsibilityCount, 2) + 2 },
    (_, i) => i
  );

  return (
    <div className="bg-white rounded-2xl shadow-md p-5 sm:p-6 mt-6">
      <h2 className="text-lg font-bold text-gray-800 mb-1">
        ➕ Assign Scope of Work to Users
      </h2>
      <p className="text-xs text-gray-500 mb-4">
        Choose a priority level to insert at a specific position, or leave as
        “Auto” to append to the end.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Select Scope of Work
          </label>
          <select
            value={selectedScope}
            onChange={(e) => setSelectedScope(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 outline-none"
          >
            <option value="">— Choose —</option>
            {scopes.map((s) => {
              const used = scopeUsage[s.name] || 0;
              return (
                <option key={s._id} value={s.name}>
                  {s.name} ({used} user{used === 1 ? "" : "s"})
                </option>
              );
            })}
          </select>
        </div>

     

        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Search User
          </label>
          <input
            type="text"
            placeholder="Name or designation..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            disabled={!selectedScope}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
          />
        </div>
      </div>

      {!selectedScope && (
        <p className="text-sm text-gray-500 italic text-center py-4">
          Select a scope of work above to see users you can assign it to.
        </p>
      )}

      {selectedScope && (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-2 text-[11px] text-gray-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
              Already assigned ({selectedUsage} user
              {selectedUsage === 1 ? "" : "s"})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-gray-300" />
              Available to assign
            </span>
            <span className="ml-auto font-medium">
              Showing {visibleUsers.length} user(s)
            </span>
          </div>

          <div className="max-h-96 overflow-y-auto border border-gray-200 rounded-xl divide-y">
            {visibleUsers.length === 0 && (
              <p className="text-sm text-gray-500 italic text-center py-6">
                No matching users.
              </p>
            )}

            {visibleUsers.map((u) => {
              const hasIt = (u.scopeOfWork || []).includes(selectedScope);

              return (
                <div
                  key={u._id}
                  className={`flex items-center justify-between px-3 py-2 transition-colors ${
                    hasIt
                      ? "bg-green-50 border-l-4 border-green-500"
                      : "hover:bg-gray-50"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {u.profilePicture ? (
                      <img
                        src={u.profilePicture}
                        alt=""
                        className="w-8 h-8 rounded-full object-cover border flex-shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-8 h-8 rounded-full text-white flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                          hasIt ? "bg-green-600" : "bg-indigo-600"
                        }`}
                      >
                        {u.name?.charAt(0)?.toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-800 truncate flex items-center gap-1.5">
                        {u.name}
                        {hasIt && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-green-700 bg-green-200 px-1.5 py-0.5 rounded-full">
                            ✓ Assigned
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-gray-500 truncate">
                        {u.designation || "—"} •{" "}
                        {(u.scopeOfWork || []).filter(Boolean).length} total
                        assigned
                      </p>
                    </div>
                  </div>

                  {hasIt ? (
                    <span className="text-[11px] font-semibold text-green-700 bg-green-100 px-2.5 py-1 rounded-full flex-shrink-0">
                      Already has it
                    </span>
                  ) : (
                    <button
                      onClick={() =>
                        onAssign(
                          u._id,
                          selectedScope,
                          position === "" ? null : Number(position)
                        )
                      }
                      className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition flex-shrink-0"
                    >
                      Assign
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default ScopeOfWorkManager;