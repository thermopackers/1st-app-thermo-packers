import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Swal from "sweetalert2";
import axiosInstance from "../axiosInstance";
import InternalNavbar from "../components/InternalNavbar";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// Build FY list dynamically based on the current date.
function buildFinancialYears({ earliestStartYear, includeFutureYears = 0 } = {}) {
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
      months: Array.from({ length: 12 }, (_, i) => {
        const monthIndex = (3 + i) % 12; // start April
        const year = monthIndex >= 3 ? y : y + 1;
        return {
          month: `${MONTH_NAMES[monthIndex]} ${year}`,
          monthKey: `${year}-${String(monthIndex + 1).padStart(2, "0")}`,
        };
      }),
    });
  }
  return years.reverse(); // newest first
}

export default function TaxCompliances() {
  const [receipts, setReceipts] = useState({}); // key: `${fy}__${monthKey}` -> doc
  const [loading, setLoading] = useState(true);
  const [uploadingKey, setUploadingKey] = useState(null);
  const [openFY, setOpenFY] = useState(null);
  const [filingDates, setFilingDates] = useState({}); // key: `${fy}__${monthKey}` -> "YYYY-MM-DD"

  const financialYears = buildFinancialYears({ includeFutureYears: 0 });

  const fetchReceipts = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axiosInstance.get("/tax-compliances", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const map = {};
      const dates = {};
      res.data.forEach((d) => {
        const key = `${d.financialYear}__${d.monthKey}`;
        map[key] = d;
        if (d.filingDate) {
          dates[key] = new Date(d.filingDate).toISOString().slice(0, 10);
        }
      });
      setReceipts(map);
      setFilingDates(dates);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReceipts();
    // default open current FY (dynamic)
    const now = new Date();
    const y = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    setOpenFY(`${y}-${String(y + 1).slice(-2)}`);
  }, []);

  const handleUpload = async (fy, monthObj, file) => {
    if (!file) return;
    const key = `${fy}__${monthObj.monthKey}`;
    const filingDate = filingDates[key];
    if (!filingDate) {
      Swal.fire({
        icon: "warning",
        title: "Filing date required",
        text: "Please select the Date of Filing before uploading.",
        confirmButtonColor: "#2563eb",
      });
      return;
    }
    setUploadingKey(key);
    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("file", file);
      formData.append("financialYear", fy);
      formData.append("month", monthObj.month);
      formData.append("monthKey", monthObj.monthKey);
      formData.append("fileName", file.name);
      formData.append("filingDate", filingDate);

      const res = await axiosInstance.post("/tax-compliances/upload", formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
      });

      setReceipts((prev) => ({ ...prev, [key]: res.data }));
      Swal.fire({
        icon: "success",
        title: "Uploaded!",
        text: `Receipt for ${monthObj.month} saved.`,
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
      setUploadingKey(null);
    }
  };

  const handleFilingDateChange = (fy, monthObj, value) => {
    const key = `${fy}__${monthObj.monthKey}`;
    setFilingDates((prev) => ({ ...prev, [key]: value }));

    const doc = receipts[key];
    if (doc) {
      const token = localStorage.getItem("token");
      axiosInstance
        .patch(
          `/tax-compliances/${doc._id}/filing-date`,
          { filingDate: value },
          { headers: { Authorization: `Bearer ${token}` } }
        )
        .then((res) => {
          setReceipts((prev) => ({ ...prev, [key]: res.data }));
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

  const handleDelete = async (fy, monthObj, doc) => {
    const confirm = await Swal.fire({
      icon: "warning",
      title: "Delete receipt?",
      text: `Delete receipt for ${monthObj.month}?`,
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Delete",
    });
    if (!confirm.isConfirmed) return;

    try {
      const token = localStorage.getItem("token");
      await axiosInstance.delete(`/tax-compliances/${doc._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setReceipts((prev) => {
        const copy = { ...prev };
        delete copy[`${fy}__${monthObj.monthKey}`];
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
        <div className="max-w-6xl mx-auto">
          <motion.h1
            className="text-3xl md:text-4xl font-bold text-center mb-2 text-gray-900"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            🧾 Tax & Other Compliances
          </motion.h1>
          <p className="text-center text-gray-600 mb-8">
            Monthly GST Return Payment Receipts — upload, replace, or download per month
          </p>

          {loading ? (
            <div className="text-center text-gray-500">Loading…</div>
          ) : (
            <div className="space-y-6">
              {financialYears.map((fy) => {
                const isOpen = openFY === fy.label;
                return (
                  <motion.div
                    key={fy.label}
                    className="glass-card p-0 overflow-hidden"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <button
                      onClick={() => setOpenFY(isOpen ? null : fy.label)}
                      className="w-full flex items-center justify-between px-6 py-4 bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-semibold text-lg"
                    >
                      <span>📅 FY {fy.label}</span>
                      <span className="text-2xl">{isOpen ? "−" : "+"}</span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-6 bg-white/60">
                            {fy.months.map((m) => {
                              const key = `${fy.label}__${m.monthKey}`;
                              const doc = receipts[key];
                              const isUploading = uploadingKey === key;
                              return (
                                <div
                                  key={m.monthKey}
                                  className="rounded-xl border border-gray-200 bg-white shadow-sm p-4 flex flex-col gap-3 hover:shadow-md transition"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-semibold text-gray-800">{m.month}</span>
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

                                  {/* ✅ Date of Filing picker */}
                                  <div className="flex flex-col gap-1">
                                    <label className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">
                                      Date of Filing
                                    </label>
                                    <input
                                      type="date"
                                      value={filingDates[key] || ""}
                                      onChange={(e) =>
                                        handleFilingDateChange(fy.label, m, e.target.value)
                                      }
                                      className="w-full text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                  </div>

                                  {doc ? (
                                    <div className="flex flex-col gap-2">
                                      <a
                                        href={doc.fileUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-sm text-blue-600 hover:underline truncate"
                                        title={doc.fileName}
                                      >
                                        📄 {doc.fileName || "View Receipt"}
                                      </a>
                                      <div className="flex gap-2">
                                        <label className="flex-1 cursor-pointer text-center text-xs font-medium px-3 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700">
                                          Replace
                                          <input
                                            type="file"
                                            accept=".pdf,.jpg,.jpeg,.png"
                                            className="hidden"
                                            onChange={(e) => handleUpload(fy.label, m, e.target.files[0])}
                                          />
                                        </label>
                                        <button
                                          onClick={() => handleDelete(fy.label, m, doc)}
                                          className="flex-1 text-xs font-medium px-3 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600"
                                        >
                                          Delete
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <label
                                      className={`cursor-pointer text-center text-sm font-medium px-3 py-2 rounded-lg ${
                                        isUploading
                                          ? "bg-gray-300 text-gray-600"
                                          : "bg-green-600 text-white hover:bg-green-700"
                                      }`}
                                    >
                                      {isUploading ? "Uploading…" : "⬆ Upload Receipt"}
                                      <input
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        className="hidden"
                                        disabled={isUploading}
                                        onChange={(e) => handleUpload(fy.label, m, e.target.files[0])}
                                      />
                                    </label>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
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