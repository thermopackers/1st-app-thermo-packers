import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axiosInstance from "../axiosInstance";
import InternalNavbar from "../components/InternalNavbar";
import toast from "react-hot-toast";
import { useUserContext } from "../context/UserContext";
import Swal from "sweetalert2";

const emptyRow = {
  dateOfReconciliation: new Date().toISOString().slice(0, 10),
  balanceAsPerCustomer: "",
  balanceAsPerThermoPackers: "",
  letterFile: null, // File object or URL string
  reconcilationDoneBy: "",
  remarks: "",
};

export default function BalanceConfirmation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useUserContext();

  const [customer, setCustomer] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingIndex, setSavingIndex] = useState(null);
  const [editingIndex, setEditingIndex] = useState(null);
  const [rowDrafts, setRowDrafts] = useState({});

  const todayISO = () => new Date().toISOString().slice(0, 10);

  const formatDateIndian = (dateStr) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await axiosInstance.get(`/customers/${id}`);
        setCustomer(res.data);
        const existing = res.data.balanceConfirmations || [];
        setRows(existing);
      } catch (err) {
        console.error(err);
        if (err.response?.status === 404) {
          toast.error("Customer not found");
          navigate("/customers");
        } else {
          toast.error("Failed to load customer");
        }
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [id, navigate]);

  const uploadToCloudinary = async (files) => {
    const validFiles = files.filter((f) => f instanceof File);
    if (validFiles.length === 0) return [];
    const uploads = validFiles.map(async (file) => {
      const data = new FormData();
      data.append("file", file);
      data.append("upload_preset", "todo_uploads");
      data.append("cloud_name", "dcr8k5amk");
      const res = await fetch(
        "https://api.cloudinary.com/v1_1/dcr8k5amk/upload",
        { method: "POST", body: data }
      );
      if (!res.ok) throw new Error("Upload failed");
      const result = await res.json();
      return result.secure_url;
    });
    return Promise.all(uploads);
  };

  const addNewRow = () => {
    const newIndex = rows.length;
    setRows((prev) => [...prev, { ...emptyRow, dateOfReconciliation: todayISO() }]);
    setEditingIndex(newIndex);
    setRowDrafts((prev) => ({
      ...prev,
      [newIndex]: { ...emptyRow, dateOfReconciliation: todayISO() },
    }));
  };

  const startEdit = (index) => {
    setEditingIndex(index);
    setRowDrafts((prev) => ({ ...prev, [index]: { ...rows[index] } }));
  };

  const cancelEdit = (index) => {
    if (!rows[index]?._id) {
      // unsaved new row — remove it
      setRows((prev) => prev.filter((_, i) => i !== index));
    }
    setEditingIndex(null);
    setRowDrafts((prev) => {
      const copy = { ...prev };
      delete copy[index];
      return copy;
    });
  };

  const updateDraft = (index, field, value) => {
    setRowDrafts((prev) => ({
      ...prev,
      [index]: { ...prev[index], [field]: value },
    }));
  };

  const saveRow = async (index) => {
    const draft = rowDrafts[index];
    if (!draft) return;

    if (!draft.dateOfReconciliation) {
      toast.error("Please select reconciliation date");
      return;
    }
    if (draft.balanceAsPerCustomer === "" || draft.balanceAsPerThermoPackers === "") {
      toast.error("Please enter both balances");
      return;
    }

    setSavingIndex(index);
    try {
      let letterUrl = draft.letterFile;
      if (letterUrl instanceof File) {
        toast.loading("Uploading letter...");
        const urls = await uploadToCloudinary([letterUrl]);
        toast.dismiss();
        letterUrl = urls[0] || "";
      }

      const payload = {
        dateOfReconciliation: draft.dateOfReconciliation,
        balanceAsPerCustomer: Number(draft.balanceAsPerCustomer),
        balanceAsPerThermoPackers: Number(draft.balanceAsPerThermoPackers),
        letterFile: letterUrl || "",
        reconcilationDoneBy: draft.reconcilationDoneBy || user?.name || user?.email || "",
        remarks: draft.remarks || "",
      };

      if (draft._id) {
        // update
        await axiosInstance.put(
          `/customers/${id}/balance-confirmation/${draft._id}`,
          payload
        );
        toast.success("Balance confirmation updated");
      } else {
        // create
        await axiosInstance.post(`/customers/${id}/balance-confirmation`, payload);
        toast.success("Balance confirmation saved");
      }

      // refresh
      const res = await axiosInstance.get(`/customers/${id}`);
      setCustomer(res.data);
      setRows(res.data.balanceConfirmations || []);
      setEditingIndex(null);
      setRowDrafts((prev) => {
        const copy = { ...prev };
        delete copy[index];
        return copy;
      });
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.error || "Failed to save");
    } finally {
      setSavingIndex(null);
    }
  };

  const deleteRow = async (row) => {
    if (!row._id) return;
    const confirm = await Swal.fire({
      title: "Delete this entry?",
      text: "This action cannot be undone",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Delete",
      confirmButtonColor: "#dc2626",
    });
    if (!confirm.isConfirmed) return;
    try {
      await axiosInstance.delete(
        `/customers/${id}/balance-confirmation/${row._id}`
      );
      toast.success("Deleted");
      const res = await axiosInstance.get(`/customers/${id}`);
      setCustomer(res.data);
      setRows(res.data.balanceConfirmations || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete");
    }
  };

  const viewFile = (url) => {
    if (!url) return;
    const isImage = url.match(/\.(jpg|jpeg|png|gif|webp)$/i);
    if (isImage) {
      Swal.fire({
        imageUrl: url,
        imageWidth: "80%",
        showCloseButton: true,
        showConfirmButton: false,
        width: "auto",
        maxWidth: "90vw",
      });
    } else {
      window.open(url, "_blank");
    }
  };

  if (loading) return <p className="p-6">Loading...</p>;
  if (!customer) return null;

  return (
    <>
      <InternalNavbar />
      <div className="max-w-7xl mx-auto p-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h1 className="text-2xl font-bold">Balance Confirmation</h1>
            <p className="text-sm text-gray-600 mt-1">
              Customer: <span className="font-semibold">{customer.name}</span>
            </p>
            <p className="text-xs text-gray-500 mt-1">
              (to be done every quarter / every 4 months or semi annually / every 6 months)
            </p>
          </div>
          <button
            onClick={() => navigate(`/customers/edit/${id}`)}
            className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700"
          >
            ← Back to Customer
          </button>
        </div>

        <button
          onClick={addNewRow}
          className="mb-4 bg-teal-600 text-white px-4 py-2 rounded hover:bg-teal-700"
        >
          ➕ Add Balance Confirmation
        </button>

        <div className="overflow-x-auto border rounded">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-100 text-left">
              <tr>
                <th className="px-2 py-2 border">Date of Reconciliation</th>
                <th className="px-2 py-2 border">Balance as per Customer (₹)</th>
                <th className="px-2 py-2 border">Balance as per Thermo Packers (₹)</th>
                <th className="px-2 py-2 border">Upload Letter / A/C Statement</th>
                <th className="px-2 py-2 border">Reconciliation Done By</th>
                <th className="px-2 py-2 border">Remarks</th>
                <th className="px-2 py-2 border">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-6 text-gray-500">
                    No balance confirmations yet.
                  </td>
                </tr>
              )}
              {rows.map((row, index) => {
                const isEditing = editingIndex === index;
                const draft = isEditing ? rowDrafts[index] || row : row;

                return (
                  <tr key={row._id || `new-${index}`} className="align-top">
                    {/* Date */}
                    <td className="px-2 py-2 border">
                      {isEditing ? (
                        <input
                          type="date"
                          value={draft.dateOfReconciliation?.slice(0, 10) || ""}
                          onChange={(e) =>
                            updateDraft(index, "dateOfReconciliation", e.target.value)
                          }
                          className="border p-1 rounded w-full"
                        />
                      ) : (
                        formatDateIndian(row.dateOfReconciliation)
                      )}
                    </td>

                    {/* Customer balance */}
                    <td className="px-2 py-2 border">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={draft.balanceAsPerCustomer}
                          onChange={(e) =>
                            updateDraft(index, "balanceAsPerCustomer", e.target.value)
                          }
                          className="border p-1 rounded w-full"
                        />
                      ) : (
                        `₹${Number(row.balanceAsPerCustomer || 0).toLocaleString("en-IN")}`
                      )}
                    </td>

                    {/* Thermo Packers balance */}
                    <td className="px-2 py-2 border">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={draft.balanceAsPerThermoPackers}
                          onChange={(e) =>
                            updateDraft(index, "balanceAsPerThermoPackers", e.target.value)
                          }
                          className="border p-1 rounded w-full"
                        />
                      ) : (
                        `₹${Number(row.balanceAsPerThermoPackers || 0).toLocaleString("en-IN")}`
                      )}
                    </td>

                    {/* File */}
                    <td className="px-2 py-2 border">
                      {isEditing ? (
                        <div className="flex flex-col gap-1">
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            onChange={(e) =>
                              updateDraft(index, "letterFile", e.target.files[0])
                            }
                            className="text-xs"
                          />
                          {typeof draft.letterFile === "string" && draft.letterFile && (
                            <button
                              type="button"
                              onClick={() => viewFile(draft.letterFile)}
                              className="text-blue-600 underline text-xs"
                            >
                              View current file
                            </button>
                          )}
                        </div>
                      ) : row.letterFile ? (
                        <button
                          type="button"
                          onClick={() => viewFile(row.letterFile)}
                          className="text-blue-600 underline"
                        >
                          📄 View
                        </button>
                      ) : (
                        "-"
                      )}
                    </td>

                    {/* Done by */}
                    <td className="px-2 py-2 border">
                      {isEditing ? (
                        <input
                          type="text"
                          value={draft.reconcilationDoneBy}
                          readOnly
                          className="border p-1 rounded w-full bg-gray-100"
                          placeholder={user?.name || user?.email || ""}
                        />
                      ) : (
                        row.reconcilationDoneBy || "-"
                      )}
                    </td>

                    {/* Remarks */}
                    <td className="px-2 py-2 border">
                      {isEditing ? (
                        <textarea
                          value={draft.remarks}
                          onChange={(e) =>
                            updateDraft(index, "remarks", e.target.value)
                          }
                          className="border p-1 rounded w-full"
                          rows={2}
                        />
                      ) : (
                        row.remarks || "-"
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-2 py-2 border">
                      <div className="flex flex-col gap-1">
                        {isEditing ? (
                          <>
                            <button
                              onClick={() => saveRow(index)}
                              disabled={savingIndex === index}
                              className="bg-green-600 text-white px-2 py-1 rounded text-xs hover:bg-green-700 disabled:opacity-50"
                            >
                              {savingIndex === index ? "Saving..." : "💾 Save"}
                            </button>
                            <button
                              onClick={() => cancelEdit(index)}
                              className="bg-gray-500 text-white px-2 py-1 rounded text-xs hover:bg-gray-600"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => startEdit(index)}
                              className="bg-blue-600 text-white px-2 py-1 rounded text-xs hover:bg-blue-700"
                            >
                              ✏️ Edit
                            </button>
                            {row._id && (
                              <button
                                onClick={() => deleteRow(row)}
                                className="bg-red-600 text-white px-2 py-1 rounded text-xs hover:bg-red-700"
                              >
                                🗑️ Delete
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}