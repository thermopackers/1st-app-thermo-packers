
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
  customerLetterFile: null,
  balanceAsPerThermoPackers: "",
  thermoPackersLetterFile: null,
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

  // Only the accounts role can edit customer-side details.
  const userRoles = Array.isArray(user?.role)
    ? user.role
    : typeof user?.role === "string"
      ? (() => {
          try {
            const parsed = JSON.parse(user.role);
            return Array.isArray(parsed) ? parsed : [parsed];
          } catch {
            return [user.role];
          }
        })()
      : [];

  const isAccountsUser = userRoles.includes("accounts");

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

  const formatCurrency = (value) => {
    if (value === null || value === undefined || value === "") {
      return "-";
    }

    return `₹${Number(value).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const fetchCustomer = async () => {
    const res = await axiosInstance.get(`/customers/${id}`);

    setCustomer(res.data);
    setRows(res.data.balanceConfirmations || []);
  };

  useEffect(() => {
    async function fetchData() {
      try {
        await fetchCustomer();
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
        body: data,
      }
    );

    if (!res.ok) {
      throw new Error("Document upload failed");
    }

    const result = await res.json();

    return result.secure_url;
  };

  const addNewRow = () => {
    if (editingIndex !== null) {
      toast.error("Please save or cancel the current edit first");
      return;
    }

    const newIndex = rows.length;

    const newRow = {
      ...emptyRow,
      dateOfReconciliation: todayISO(),
    };

    setRows((prev) => [...prev, newRow]);

    setEditingIndex(newIndex);

    setRowDrafts((prev) => ({
      ...prev,
      [newIndex]: { ...newRow },
    }));
  };

  const startEdit = (index) => {
    if (editingIndex !== null) {
      toast.error("Please save or cancel the current edit first");
      return;
    }

    setEditingIndex(index);

    setRowDrafts((prev) => ({
      ...prev,
      [index]: { ...rows[index] },
    }));
  };

  const cancelEdit = (index) => {
    if (!rows[index]?._id) {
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
      [index]: {
        ...prev[index],
        [field]: value,
      },
    }));
  };

  const saveRow = async (index) => {
    const draft = rowDrafts[index];

    if (!draft) return;

    if (!draft.dateOfReconciliation) {
      toast.error("Please select reconciliation date");
      return;
    }

    const existingRow = rows[index];
    const isLocked = Boolean(existingRow?.customerBalanceLocked);

    const canEditCustomerSide = isAccountsUser && !isLocked;

    // Validate that at least one balance or supporting document is provided.
    const hasCustomerBalance =
      canEditCustomerSide &&
      draft.balanceAsPerCustomer !== "" &&
      draft.balanceAsPerCustomer !== null &&
      draft.balanceAsPerCustomer !== undefined;

    const hasThermoBalance =
      draft.balanceAsPerThermoPackers !== "" &&
      draft.balanceAsPerThermoPackers !== null &&
      draft.balanceAsPerThermoPackers !== undefined;

    const hasCustomerDocument =
      canEditCustomerSide && Boolean(draft.customerLetterFile);

    const hasThermoDocument =
      Boolean(draft.thermoPackersLetterFile);

    if (
      !hasCustomerBalance &&
      !hasThermoBalance &&
      !hasCustomerDocument &&
      !hasThermoDocument
    ) {
      toast.error("Please enter at least one balance or upload a document");
      return;
    }

    setSavingIndex(index);

    try {
      toast.loading("Saving balance confirmation...", {
        id: "balance-save",
      });

      let customerLetterUrl = draft.customerLetterFile || "";
      let thermoPackersLetterUrl = draft.thermoPackersLetterFile || "";

      // Upload customer document only when Accounts can edit it.
      if (
        canEditCustomerSide &&
        customerLetterUrl instanceof File
      ) {
        customerLetterUrl = await uploadToCloudinary(customerLetterUrl);
      }

      // Thermo Packers document remains independently editable.
      if (thermoPackersLetterUrl instanceof File) {
        thermoPackersLetterUrl = await uploadToCloudinary(
          thermoPackersLetterUrl
        );
      }

      const payload = {
        dateOfReconciliation: draft.dateOfReconciliation,

        balanceAsPerThermoPackers:
          draft.balanceAsPerThermoPackers === "" ||
          draft.balanceAsPerThermoPackers === null
            ? null
            : Number(draft.balanceAsPerThermoPackers),

        thermoPackersLetterFile: thermoPackersLetterUrl || "",

        reconcilationDoneBy:
          draft.reconcilationDoneBy ||
          user?.name ||
          user?.email ||
          "",

        remarks: draft.remarks || "",
      };

      // Never send customer-side fields unless this user is
      // Accounts and the entry has not already been locked.
      if (canEditCustomerSide) {
        payload.balanceAsPerCustomer =
          draft.balanceAsPerCustomer === "" ||
          draft.balanceAsPerCustomer === null
            ? null
            : Number(draft.balanceAsPerCustomer);

        payload.customerLetterFile = customerLetterUrl || "";
      }

      if (draft._id) {
        await axiosInstance.put(
          `/customers/${id}/balance-confirmation/${draft._id}`,
          payload
        );

        toast.success("Balance confirmation updated", {
          id: "balance-save",
        });
      } else {
        await axiosInstance.post(
          `/customers/${id}/balance-confirmation`,
          payload
        );

        toast.success("Balance confirmation saved", {
          id: "balance-save",
        });
      }

      await fetchCustomer();

      setEditingIndex(null);

      setRowDrafts((prev) => {
        const copy = { ...prev };
        delete copy[index];
        return copy;
      });
    } catch (err) {
      console.error(err);

      toast.error(
        err.response?.data?.error || err.message || "Failed to save",
        { id: "balance-save" }
      );
    } finally {
      setSavingIndex(null);
    }
  };

  const deleteRow = async (row) => {
    if (!row._id) return;

    if (row.customerBalanceLocked) {
      toast.error("Locked balance confirmations cannot be deleted");
      return;
    }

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

      await fetchCustomer();
    } catch (err) {
      console.error(err);

      toast.error(
        err.response?.data?.error || "Failed to delete"
      );
    }
  };

  const viewFile = (url) => {
    if (!url) return;

    const isImage = /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(url);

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
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const renderDocument = (url, label = "View Document") => {
    if (!url) {
      return <span className="text-gray-400">Not uploaded</span>;
    }

    return (
      <button
        type="button"
        onClick={() => viewFile(url)}
        className="text-blue-600 hover:text-blue-800 underline text-xs"
      >
        📄 {label}
      </button>
    );
  };

  if (loading) {
    return <p className="p-6">Loading...</p>;
  }

  if (!customer) return null;

  return (
    <>
      <InternalNavbar />

      <div className="max-w-[1800px] mx-auto p-4 md:p-6">

        {/* Header */}
        <div className="flex flex-col md:flex-row
          md:justify-between md:items-center gap-4 mb-6">

          <div>
            <h1 className="text-2xl font-bold">
              Balance Confirmation
            </h1>

            <p className="text-sm text-gray-600 mt-1">
              Customer:{" "}
              <span className="font-semibold">
                {customer.name}
              </span>
            </p>

            <p className="text-xs text-gray-500 mt-1">
              (To be done every quarter / every 4 months or
              semi-annually / every 6 months)
            </p>
          </div>

          <button
            onClick={() => navigate(`/customers/edit/${id}`)}
            className="bg-gray-600 text-white px-4 py-2
              rounded hover:bg-gray-700"
          >
            ← Back to Customer
          </button>
        </div>

        {/* Permission information */}
        <div className="mb-4 rounded-lg border border-blue-200
          bg-blue-50 p-3 text-sm text-blue-800">
          {isAccountsUser ? (
            <>
              You can fill the customer-side balance and supporting
              document. Once both are saved, they become permanently locked.
            </>
          ) : (
            <>
              Customer-side balance and document can only be filled
              by Accounts. You can manage the Thermo Packers-side details.
            </>
          )}
        </div>

        {/* Add */}
        <button
          onClick={addNewRow}
          disabled={editingIndex !== null}
          className="mb-4 bg-teal-600 text-white px-4 py-2
            rounded hover:bg-teal-700 disabled:opacity-50"
        >
          ➕ Add Balance Confirmation
        </button>

        {/* Table */}
        <div className="overflow-x-auto border rounded-lg bg-white">
          <table className="min-w-[1500px] w-full text-sm">

            <thead className="bg-gray-100 text-left">
              <tr>
                <th className="px-3 py-3 border">
                  Date of Reconciliation
                </th>

                <th className="px-3 py-3 border">
                  Balance as per Thermo Packers (₹)
                </th>

                <th className="px-3 py-3 border">
                  Letter / A/C Statement as per Thermo Packers 
                </th>

                <th className="px-3 py-3 border">
                  Balance as per Customer (₹)
                </th>

                <th className="px-3 py-3 border">
                  Letter / A/C Statement as per Customer
                </th>

                <th className="px-3 py-3 border">
                  Remarks
                </th>

                <th className="px-3 py-3 border text-center">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="text-center py-8 text-gray-500"
                  >
                    No balance confirmations yet.
                  </td>
                </tr>
              )}

              {rows.map((row, index) => {
                const isEditing = editingIndex === index;

                const draft = isEditing
                  ? rowDrafts[index] || row
                  : row;

                const isLocked = Boolean(row.customerBalanceLocked);

                const canEditCustomerSide =
                  isAccountsUser && !isLocked;

                return (
                  <tr
                    key={row._id || `new-${index}`}
                    className="align-top hover:bg-gray-50"
                  >

                    {/* Date */}
                    <td className="px-3 py-3 border min-w-[150px]">
                      {isEditing ? (
                        <input
                          type="date"
                          value={
                            draft.dateOfReconciliation?.slice(0, 10) || ""
                          }
                          onChange={(e) =>
                            updateDraft(
                              index,
                              "dateOfReconciliation",
                              e.target.value
                            )
                          }
                          className="border p-2 rounded w-full"
                        />
                      ) : (
                        formatDateIndian(row.dateOfReconciliation)
                      )}
                    </td>

                    {/* Customer balance */}
                    <td className="px-3 py-3 border min-w-[190px]">
                      {isEditing && canEditCustomerSide ? (
                        <input
                          type="number"
                          step="0.01"
                          value={draft.balanceAsPerCustomer ?? ""}
                          onChange={(e) =>
                            updateDraft(
                              index,
                              "balanceAsPerCustomer",
                              e.target.value
                            )
                          }
                          className="border p-2 rounded w-full"
                          placeholder="Enter customer balance"
                        />
                      ) : (
                        <div className="flex flex-col gap-1">
                          <span>
                            {formatCurrency(row.balanceAsPerCustomer)}
                          </span>

                          {isLocked && (
                            <span className="inline-flex w-fit
                              items-center rounded-full border
                              border-green-200 bg-green-50
                              px-2 py-1 text-[10px] font-semibold
                              text-green-700">
                              🔒 Permanently Locked
                            </span>
                          )}

                          {!isAccountsUser && !isLocked &&
                            !row.balanceAsPerCustomer && (
                              <span className="text-xs text-orange-600">
                                Awaiting Accounts
                              </span>
                            )}
                        </div>
                      )}
                    </td>

                    {/* Customer document */}
                    <td className="px-3 py-3 border min-w-[230px]">
                      {isEditing && canEditCustomerSide ? (
                        <div className="flex flex-col gap-2">
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            onChange={(e) =>
                              updateDraft(
                                index,
                                "customerLetterFile",
                                e.target.files?.[0] || null
                              )
                            }
                            className="text-xs w-full"
                          />

                          {typeof draft.customerLetterFile === "string" &&
                            draft.customerLetterFile && (
                              <div>
                                {renderDocument(
                                  draft.customerLetterFile,
                                  "View current document"
                                )}
                              </div>
                            )}

                          {draft.customerLetterFile instanceof File && (
                            <span className="text-xs text-green-700">
                              {draft.customerLetterFile.name}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1">
                          {renderDocument(
                            row.customerLetterFile
                          )}

                          {row.letterFile && (
                            <div className="mt-2 border-t pt-2">
                              <span className="block text-[10px]
                                text-orange-600 mb-1">
                                Legacy document (unclassified)
                              </span>
                              {renderDocument(
                                row.letterFile,
                                "View old document"
                              )}
                            </div>
                          )}

                          {isLocked && (
                            <span className="text-[10px] text-green-700">
                              🔒 Locked
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Thermo Packers balance */}
                    <td className="px-3 py-3 border min-w-[210px]">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={draft.balanceAsPerThermoPackers ?? ""}
                          onChange={(e) =>
                            updateDraft(
                              index,
                              "balanceAsPerThermoPackers",
                              e.target.value
                            )
                          }
                          className="border p-2 rounded w-full"
                          placeholder="Enter Thermo Packers balance"
                        />
                      ) : (
                        formatCurrency(row.balanceAsPerThermoPackers)
                      )}
                    </td>

                    {/* Thermo Packers document */}
                    <td className="px-3 py-3 border min-w-[230px]">
                      {isEditing ? (
                        <div className="flex flex-col gap-2">
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            onChange={(e) =>
                              updateDraft(
                                index,
                                "thermoPackersLetterFile",
                                e.target.files?.[0] || null
                              )
                            }
                            className="text-xs w-full"
                          />

                          {typeof draft.thermoPackersLetterFile === "string" &&
                            draft.thermoPackersLetterFile && (
                              <div>
                                {renderDocument(
                                  draft.thermoPackersLetterFile,
                                  "View current document"
                                )}
                              </div>
                            )}

                          {draft.thermoPackersLetterFile instanceof File && (
                            <span className="text-xs text-green-700">
                              {draft.thermoPackersLetterFile.name}
                            </span>
                          )}
                        </div>
                      ) : (
                        renderDocument(row.thermoPackersLetterFile)
                      )}
                    </td>

                    {/* Remarks */}
                    <td className="px-3 py-3 border min-w-[220px]">
                      {isEditing ? (
                        <textarea
                          value={draft.remarks || ""}
                          onChange={(e) =>
                            updateDraft(index, "remarks", e.target.value)
                          }
                          className="border p-2 rounded w-full"
                          rows={2}
                          placeholder="Enter remarks"
                        />
                      ) : (
                        row.remarks || "-"
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-3 py-3 border min-w-[110px]">
                      <div className="flex flex-col gap-2">

                        {isEditing ? (
                          <>
                            <button
                              onClick={() => saveRow(index)}
                              disabled={savingIndex === index}
                              className="bg-green-600 text-white
                                px-3 py-2 rounded text-xs
                                hover:bg-green-700 disabled:opacity-50"
                            >
                              {savingIndex === index
                                ? "Saving..."
                                : "💾 Save"}
                            </button>

                            <button
                              onClick={() => cancelEdit(index)}
                              disabled={savingIndex === index}
                              className="bg-gray-500 text-white
                                px-3 py-2 rounded text-xs
                                hover:bg-gray-600"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => startEdit(index)}
                              disabled={editingIndex !== null}
                              className="bg-blue-600 text-white
                                px-3 py-2 rounded text-xs
                                hover:bg-blue-700 disabled:opacity-50"
                            >
                              ✏️ Edit
                            </button>

                            {row._id && !isLocked && (
                              <button
                                onClick={() => deleteRow(row)}
                                disabled={editingIndex !== null}
                                className="bg-red-600 text-white
                                  px-3 py-2 rounded text-xs
                                  hover:bg-red-700 disabled:opacity-50"
                              >
                                🗑️ Delete
                              </button>
                            )}

                            {isLocked && (
                              <span className="text-[10px] text-green-700
                                text-center">
                                Customer details locked
                              </span>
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
