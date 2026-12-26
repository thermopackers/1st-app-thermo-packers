
import { useEffect, useState, useCallback } from "react";
import axiosInstance from "../axiosInstance";
import InternalNavbar from "../components/InternalNavbar";
import Swal from "sweetalert2";

const PAGE_LIMIT = 10;

export default function AllBalanceConfirmations() {
  const [records, setRecords] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalRecords: 0,
    limit: PAGE_LIMIT
  });
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({
    balanceAsPerCustomer: "",
    customerLetterFile: "",
      remarks: ""
  });
  const [saving, setSaving] = useState(false);

  const fetchRecords = useCallback(async () => {
    setLoading(true);

    try {
      const res = await axiosInstance.get(
        `/customers/balance-confirmations?page=${page}&limit=${PAGE_LIMIT}`
      );

      setRecords(res.data.records || []);
      setPagination(res.data.pagination || {
        currentPage: 1,
        totalPages: 1,
        totalRecords: 0,
        limit: PAGE_LIMIT
      });
    } catch (err) {
      console.error("Balance confirmations error:", err);

      Swal.fire({
        icon: "error",
        title: "Failed to load",
        text:
          err.response?.data?.error ||
          "Unable to load balance confirmations"
      });
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  };

  const formatCurrency = (value) => {
    if (value === null || value === undefined || value === "") {
      return "-";
    }

    return `₹${Number(value).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  };

  const viewFile = (url) => {
    if (!url) return;

    const isImage = /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(url);

    if (isImage) {
      Swal.fire({
        imageUrl: url,
        imageAlt: "Balance confirmation document",
        showCloseButton: true,
        showConfirmButton: false,
        width: "auto"
      });
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  // Upload a single file to Cloudinary.
  const uploadToCloudinary = async (file) => {
    if (!(file instanceof File)) return file || "";

    const data = new FormData();

    data.append("file", file);
    data.append("upload_preset", "todo_uploads");
    data.append("cloud_name", "dcr8k5amk");

    const res = await fetch(
      "https://api.cloudinary.com/v1_1/dcr8k5amk/upload",
      {
        method: "POST",
        body: data
      }
    );

    if (!res.ok) {
      throw new Error("Document upload failed");
    }

    const result = await res.json();

    return result.secure_url;
  };

const startEditing = (row) => {
  setEditingId(row.entryId);

  setEditData({
    balanceAsPerCustomer: row.balanceAsPerCustomer ?? "",
    customerLetterFile: row.customerLetterFile || "",
    remarks: row.remarks || ""
  });
};

const cancelEditing = () => {
  setEditingId(null);

  setEditData({
    balanceAsPerCustomer: "",
    customerLetterFile: "",
    remarks: ""
  });
};


const saveEditing = async (row) => {
  if (!row.entryId) {
    Swal.fire({
      icon: "error",
      title: "Missing entry ID",
      text: "The balance confirmation entry ID was not returned by the backend."
    });
    return;
  }

  if (
    editData.balanceAsPerCustomer !== "" &&
    !Number.isFinite(Number(editData.balanceAsPerCustomer))
  ) {
    Swal.fire({
      icon: "warning",
      title: "Invalid balance",
      text: "Please enter a valid customer balance."
    });
    return;
  }

  setSaving(true);

  try {
    // Upload selected customer document to Cloudinary.
    let customerLetterUrl = editData.customerLetterFile || "";

    if (customerLetterUrl instanceof File) {
      customerLetterUrl = await uploadToCloudinary(
        customerLetterUrl
      );
    }

    // Update customer balance, document, and remarks.
    await axiosInstance.put(
      `/customers/${row.customerId}/balance-confirmation/${row.entryId}`,
      {
        balanceAsPerCustomer:
          editData.balanceAsPerCustomer === ""
            ? null
            : Number(editData.balanceAsPerCustomer),

        customerLetterFile: customerLetterUrl,

        remarks: editData.remarks || ""
      }
    );

    cancelEditing();
    await fetchRecords();

    Swal.fire({
      icon: "success",
      title: "Updated",
      text: "Balance confirmation updated successfully.",
      timer: 1500,
      showConfirmButton: false
    });
  } catch (err) {
    console.error("Update balance confirmation error:", err);

    Swal.fire({
      icon: "error",
      title: "Update failed",
      text:
        err.response?.data?.error ||
        err.message ||
        "Unable to update balance confirmation."
    });
  } finally {
    setSaving(false);
  }
};


  const DocumentButton = ({ url, label }) => (
    url ? (
      <button
        type="button"
        onClick={() => viewFile(url)}
        className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg text-xs whitespace-nowrap"
      >
        📄 {label}
      </button>
    ) : (
      <span className="text-gray-400 text-xs whitespace-nowrap">
        Not uploaded
      </span>
    )
  );

  return (
    <>
      <InternalNavbar />

      <div className="max-w-[1800px] mx-auto p-4 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              All Balance Confirmations
            </h1>

            <p className="text-sm text-gray-500 mt-2">
              View and manage all customer balance reconciliations.
            </p>

            <p className="text-sm text-blue-700 font-semibold mt-2">
              Total Records: {pagination.totalRecords}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-gray-500">
              Loading balance confirmations...
            </div>
          ) : records.length === 0 ? (
            <div className="p-12 text-center text-gray-500">
              No balance confirmations found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-[1700px] w-full text-sm">
                <thead>
  {/* Role labels above table columns */}
  <tr>
    <th
      colSpan={4}
      className="p-3 border border-green-300 bg-green-100 text-green-900 text-center font-bold"
    >
      ACCOUNTS
    </th>

    <th
      colSpan={4}
      className="p-3 border border-lime-300 bg-lime-100 text-lime-900 text-center font-bold"
    >
      SALES
    </th>

    <th className="p-3 border bg-gray-100"></th>
  </tr>

  {/* Existing column headings */}
  <tr className="bg-gray-100 text-gray-700">
    <th className="p-3 border bg-green-400 text-left">
      Date of Reconciliation
    </th>

    <th className="p-3 border bg-green-400 text-left">
      Customer Name
    </th>

    <th className="p-3 border bg-green-400 text-right">
      Balance as per Thermo Packers (₹)
    </th>

    <th className="p-3 border bg-green-400 text-center">
      Upload Letter / A/C Statement as per Thermo Packers
    </th>

    <th className="p-3 border bg-lime-300 text-right">
      Balance as per Customer (₹)
    </th>

    <th className="p-3 border bg-lime-300 text-left">
      Customer Handled By
    </th>

    <th className="p-3 border bg-lime-300 text-center">
      Upload Letter / A/C Statement as per Customer
    </th>

    <th className="p-3 border bg-lime-300 text-left">
      Remarks
    </th>

    <th className="p-3 border text-center">
      Actions
    </th>
  </tr>
</thead>

                <tbody>
                  {records.map((row) => {
                    const isEditing = editingId === row.entryId;

                    return (
                      <tr
                        key={`${row.customerId}-${row.entryId}`}
                        className="hover:bg-blue-50 transition-colors"
                      >
                        <td className="p-3 border whitespace-nowrap">
                          {formatDate(row.dateOfReconciliation)}
                        </td>

                        <td className="p-3 border font-semibold text-gray-800">
                          {row.customerName || "-"}
                        </td>

                        <td className="p-3 border text-right whitespace-nowrap">
                          {formatCurrency(row.balanceAsPerThermoPackers)}
                        </td>

                        <td className="p-3 border text-center">
                          <DocumentButton
                            url={row.thermoPackersLetterFile}
                            label="View Thermo Packers Document"
                          />
                        </td>

                        <td className="p-3 border text-right">
                          {isEditing ? (
                            <input
                              type="number"
                              step="0.01"
                              value={editData.balanceAsPerCustomer}
                              onChange={(e) =>
                                setEditData((prev) => ({
                                  ...prev,
                                  balanceAsPerCustomer: e.target.value
                                }))
                              }
                              className="w-36 border border-blue-400 rounded-lg px-2 py-2 text-right focus:outline-none focus:ring-2 focus:ring-blue-300"
                              placeholder="Enter balance"
                            />
                          ) : (
                            formatCurrency(row.balanceAsPerCustomer)
                          )}
                        </td>

                        <td className="p-3 border">
                          {row.customerHandledBy || "-"}
                        </td>

                        <td className="p-3 border text-center min-w-[260px]">
                          {isEditing ? (
                            <div className="flex flex-col gap-2">
                              {typeof editData.customerLetterFile === "string" &&
                                editData.customerLetterFile && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      viewFile(editData.customerLetterFile)
                                    }
                                    className="text-blue-600 underline text-xs"
                                  >
                                    View current document
                                  </button>
                                )}

                              <input
                                type="file"
                                accept="image/*,.pdf"
                                onChange={(e) => {
                                  const file = e.target.files?.[0] || null;

                                  if (file) {
                                    setEditData((prev) => ({
                                      ...prev,
                                      customerLetterFile: file
                                    }));
                                  }

                                  // Allow selecting the same file again.
                                  e.target.value = "";
                                }}
                                className="w-full border border-blue-400 rounded-lg px-2 py-2 text-xs"
                              />

                              {editData.customerLetterFile instanceof File && (
                                <p className="text-xs text-green-700 break-all">
                                  Selected: {editData.customerLetterFile.name}
                                </p>
                              )}

                              {editData.customerLetterFile && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditData((prev) => ({
                                      ...prev,
                                      customerLetterFile: ""
                                    }))
                                  }
                                  className="text-red-600 hover:text-red-800 underline text-xs"
                                >
                                  Remove document
                                </button>
                              )}
                            </div>
                          ) : (
                            <DocumentButton
                              url={row.customerLetterFile}
                              label="View Customer Document"
                            />
                          )}
                        </td>

                        {/* Remarks - EDITABLE */}
<td className="px-3 py-3 border min-w-[220px]">
  {isEditing ? (
    <textarea
      value={editData.remarks}
      onChange={(e) =>
        setEditData((prev) => ({
          ...prev,
          remarks: e.target.value
        }))
      }
      rows={3}
      className="w-full min-w-[200px] border border-blue-400 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
      placeholder="Enter remarks"
    />
  ) : (
    <div className="whitespace-pre-wrap break-words">
      {row.remarks || "-"}
    </div>
  )}
</td>

                        <td className="p-3 border text-center">
                          {isEditing ? (
                            <div className="flex flex-col gap-2 min-w-[100px]">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => saveEditing(row)}
                                className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-3 py-2 rounded-lg text-xs"
                              >
                                {saving ? "Saving..." : "Save"}
                              </button>

                              <button
                                type="button"
                                disabled={saving}
                                onClick={cancelEditing}
                                className="bg-gray-500 hover:bg-gray-600 disabled:opacity-50 text-white px-3 py-2 rounded-lg text-xs"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={editingId !== null}
                              onClick={() => startEditing(row)}
                              className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white px-3 py-2 rounded-lg text-xs whitespace-nowrap"
                            >
                              Edit
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!loading && pagination.totalRecords > 0 && (
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 p-4 border-t">
              <p className="text-sm text-gray-600">
                Showing page {pagination.currentPage} of{" "}
                {pagination.totalPages} ({pagination.totalRecords} records)
              </p>

              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((prev) => prev - 1)}
                  className="px-4 py-2 rounded-lg border disabled:opacity-40 hover:bg-gray-100"
                >
                  ← Previous
                </button>

                <span className="px-3 py-2 bg-blue-50 text-blue-700 rounded-lg font-semibold">
                  {pagination.currentPage}
                </span>

                <button
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((prev) => prev + 1)}
                  className="px-4 py-2 rounded-lg border disabled:opacity-40 hover:bg-gray-100"
                >
                  Next →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
