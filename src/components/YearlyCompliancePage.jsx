import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Swal from "sweetalert2";
import axiosInstance from "../axiosInstance";
import InternalNavbar from "./InternalNavbar";

function buildYears({ earliestStartYear, includeFutureYears = 0 } = {}) {
  const now = new Date();
  const currentFYStartYear =
    now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;

  const first = earliestStartYear ?? currentFYStartYear - 3;
  const last = currentFYStartYear + includeFutureYears;

  const years = [];
  for (let y = first; y <= last; y++) {
    years.push({
      label: `${y}-${String(y + 1).slice(-2)}`,
      startYear: y,
      periodLabel: `1 April ${y} – 31 March ${y + 1}`,
    });
  }
  return years.reverse(); // newest first
}

export default function YearlyCompliancePage({
  type, // "labourWelfareFund" | "annualReturn"
  title,
  emoji,
  subtitle,
}) {
  const [docs, setDocs] = useState({}); // label -> doc
  const [loading, setLoading] = useState(true);
  const [uploadingLabel, setUploadingLabel] = useState(null);
  const [filingDates, setFilingDates] = useState({}); // label -> "YYYY-MM-DD"

const years = buildYears({ includeFutureYears: 1 });

  const fetchDocs = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axiosInstance.get(`/compliance-docs/${type}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const map = {};
      const dates = {};
      res.data.forEach((d) => {
        map[d.financialYear] = d;
        if (d.filingDate) {
          dates[d.financialYear] = new Date(d.filingDate).toISOString().slice(0, 10);
        }
      });
      setDocs(map);
      setFilingDates(dates);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, [type]);

  const handleUpload = async (year, file) => {
    if (!file) return;
    const filingDate = filingDates[year.label];
    if (!filingDate) {
      Swal.fire({
        icon: "warning",
        title: "Filing date required",
        text: "Please select the Date of Filing before uploading.",
        confirmButtonColor: "#2563eb",
      });
      return;
    }
    setUploadingLabel(year.label);
    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("file", file);
      formData.append("financialYear", year.label);
      formData.append("periodLabel", year.periodLabel);
      formData.append("startYear", year.startYear);
      formData.append("fileName", file.name);
      formData.append("filingDate", filingDate);

      const res = await axiosInstance.post(`/compliance-docs/${type}/upload`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
      });

      setDocs((prev) => ({ ...prev, [year.label]: res.data }));
      Swal.fire({
        icon: "success",
        title: "Uploaded!",
        text: `Document for ${year.label} saved.`,
        confirmButtonColor: "#2563eb",
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: "error",
        title: "Upload failed",
        text: err?.response?.data?.message || "Something went wrong",
        confirmButtonColor: "#2563eb",
      });
    } finally {
      setUploadingLabel(null);
    }
  };

  const handleFilingDateChange = (year, value) => {
    setFilingDates((prev) => ({ ...prev, [year.label]: value }));
    const doc = docs[year.label];
    if (doc) {
      const token = localStorage.getItem("token");
      axiosInstance
        .patch(
          `/compliance-docs/${type}/${doc._id}/filing-date`,
          { filingDate: value },
          { headers: { Authorization: `Bearer ${token}` } }
        )
        .then((res) => {
          setDocs((prev) => ({ ...prev, [year.label]: res.data }));
        })
        .catch((err) => {
          console.error(err);
          Swal.fire({
            icon: "error",
            title: "Could not save filing date",
            text: err?.response?.data?.message || "Something went wrong",
            confirmButtonColor: "#2563eb",
          });
        });
    }
  };

  const handleDelete = async (year, doc) => {
    const confirm = await Swal.fire({
      icon: "warning",
      title: "Delete document?",
      text: `Delete document for ${year.label}?`,
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Delete",
    });
    if (!confirm.isConfirmed) return;

    try {
      const token = localStorage.getItem("token");
      await axiosInstance.delete(`/compliance-docs/${type}/${doc._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setDocs((prev) => {
        const copy = { ...prev };
        delete copy[year.label];
        return copy;
      });
      Swal.fire({ icon: "success", title: "Deleted", timer: 1200, showConfirmButton: false });
    } catch (err) {
      console.error(err);
      Swal.fire({ icon: "error", title: "Delete failed", confirmButtonColor: "#2563eb" });
    }
  };

  return (
    <>
      <InternalNavbar />
      <main className="min-h-screen py-10 pt-24 px-4 bg-gradient-to-br from-blue-50 via-white to-purple-50">
        <div className="max-w-5xl mx-auto">
          <motion.h1
            className="text-3xl md:text-4xl font-bold text-center mb-2 text-gray-900"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {emoji} {title}
          </motion.h1>
          <p className="text-center text-gray-600 mb-8">{subtitle}</p>

          {loading ? (
            <div className="text-center text-gray-500">Loading…</div>
          ) : (
            <div className="space-y-4">
              {years.map((year) => {
                const doc = docs[year.label];
                const isUploading = uploadingLabel === year.label;
                return (
                  <motion.div
                    key={year.label}
                    className="glass-card p-5"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="text-xl font-bold text-gray-900">
                            FY {year.label}
                          </span>
                          {doc ? (
                            <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                              Uploaded
                            </span>
                          ) : (
                            <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
                              Pending
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mt-1">{year.periodLabel}</p>
                      </div>

                      <div className="flex flex-col gap-1 md:w-64">
                        <label className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">
                          Date of Filing
                        </label>
                        <input
                          type="date"
                          value={filingDates[year.label] || ""}
                          onChange={(e) => handleFilingDateChange(year, e.target.value)}
                          className="w-full text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    <div className="mt-4">
                      {doc ? (
                        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                          <a
                            href={doc.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 text-sm text-blue-600 hover:underline truncate border border-gray-200 rounded-lg px-3 py-2 bg-white"
                            title={doc.fileName}
                          >
                            📄 {doc.fileName || "View Document"}
                          </a>
                          <label className="cursor-pointer text-center text-xs font-medium px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700">
                            Replace
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png"
                              className="hidden"
                              onChange={(e) => handleUpload(year, e.target.files[0])}
                            />
                          </label>
                          <button
                            onClick={() => handleDelete(year, doc)}
                            className="text-xs font-medium px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600"
                          >
                            Delete
                          </button>
                        </div>
                      ) : (
                        <label
                          className={`block cursor-pointer text-center text-sm font-medium px-4 py-2 rounded-lg ${
                            isUploading
                              ? "bg-gray-300 text-gray-600"
                              : "bg-green-600 text-white hover:bg-green-700"
                          }`}
                        >
                          {isUploading ? "Uploading…" : "⬆ Upload Document"}
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            className="hidden"
                            disabled={isUploading}
                            onChange={(e) => handleUpload(year, e.target.files[0])}
                          />
                        </label>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </>
  );
}