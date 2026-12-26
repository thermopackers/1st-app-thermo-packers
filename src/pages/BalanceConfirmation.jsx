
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

  // User role detection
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

    if (!result.secure_url) {
      throw new Error("Cloudinary did not return a document URL");
    }

    return result.secure_url;
  };

  const addNewRow = () => {
    if (!isAccountsUser) {
      toast.error("Only Accounts users can add balance confirmations");
      return;
    }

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
    if (!isAccountsUser) {
      toast.error("Only Accounts users can edit customer-side details");
      return;
    }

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
  const customerFields = [
    "balanceAsPerCustomer",
    "customerLetterFile",
    "remarks"
  ];

  const newEntryFields = [
    "dateOfReconciliation",
    "balanceAsPerThermoPackers",
    "thermoPackersLetterFile"
  ];

  if (!isAccountsUser) return;

  if (customerFields.includes(field)) {
    // Existing customer-side permissions remain unchanged.
  } else if (
    newEntryFields.includes(field) &&
    !rows[index]?._id
  ) {
    // Thermo Packers-side fields are editable only for new entries.
  } else {
    return;
  }

  setRowDrafts((prev) => ({
    ...prev,
    [index]: {
      ...prev[index],
      [field]: value
    }
  }));
};

  const saveRow = async (index) => {
    if (!isAccountsUser) {
      toast.error("Only Accounts users can save customer-side details");
      return;
    }

    const draft = rowDrafts[index];

    if (!draft) return;

    // Validate customer-side information.
    const hasCustomerBalance =
      draft.balanceAsPerCustomer !== "" &&
      draft.balanceAsPerCustomer !== null &&
      draft.balanceAsPerCustomer !== undefined;

    const hasCustomerDocument = Boolean(draft.customerLetterFile);

    if (!hasCustomerBalance && !hasCustomerDocument) {
      toast.error(
        "Please enter customer balance or upload a customer document"
      );
      return;
    }

    if (
      hasCustomerBalance &&
      !Number.isFinite(Number(draft.balanceAsPerCustomer))
    ) {
      toast.error("Please enter a valid customer balance");
      return;
    }

    setSavingIndex(index);

    try {
      toast.loading("Saving customer balance confirmation...", {
        id: "balance-save",
      });

    let customerLetterUrl = draft.customerLetterFile || "";
let thermoPackersLetterUrl = draft.thermoPackersLetterFile || "";

if (customerLetterUrl instanceof File) {
  toast.loading("Uploading customer document...", {
    id: "balance-save",
  });

  customerLetterUrl = await uploadToCloudinary(customerLetterUrl);
}

if (thermoPackersLetterUrl instanceof File) {
  toast.loading("Uploading Thermo Packers document...", {
    id: "balance-save",
  });

  thermoPackersLetterUrl = await uploadToCloudinary(
    thermoPackersLetterUrl
  );
}

const payload = {
  balanceAsPerCustomer:
    draft.balanceAsPerCustomer === "" ||
    draft.balanceAsPerCustomer === null
      ? null
      : Number(draft.balanceAsPerCustomer),

  customerLetterFile: customerLetterUrl || "",
  remarks: draft.remarks || ""
};

// Include Thermo Packers-side fields only for NEW entries.
if (!draft._id) {
  payload.dateOfReconciliation =
    draft.dateOfReconciliation || todayISO();

  payload.balanceAsPerThermoPackers =
    draft.balanceAsPerThermoPackers === "" ||
    draft.balanceAsPerThermoPackers === null
      ? null
      : Number(draft.balanceAsPerThermoPackers);

  payload.thermoPackersLetterFile =
    thermoPackersLetterUrl || "";
}

      if (draft._id) {
        await axiosInstance.put(
          `/customers/${id}/balance-confirmation/${draft._id}`,
          payload
        );

        toast.success("Customer balance confirmation updated", {
          id: "balance-save",
        });
      } else {
        await axiosInstance.post(
          `/customers/${id}/balance-confirmation`,
         payload
        );

        toast.success("Customer balance confirmation saved", {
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
        err.response?.data?.error ||
          err.message ||
          "Failed to save",
        { id: "balance-save" }
      );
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
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-6">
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
            className="bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700"
          >
            ← Back to Customer
          </button>
        </div>

       {/* Permission information */}
<div
  className={`mb-4 rounded-lg border p-3 text-sm ${
    isAccountsUser
      ? "border-green-300 bg-green-100 text-green-900"
      : userRoles.includes("sales")
        ? "border-lime-300 bg-lime-100 text-lime-900"
        : "border-blue-200 bg-blue-50 text-blue-800"
  }`}
>
  {isAccountsUser ? (
    <>
      You can edit customer-side balance, supporting documents and remarks.
      Thermo Packers-side balance, document and reconciliation date
      are read-only.
    </>
  ) : (
    <>
      Customer-side details can only be managed by Accounts.
      All reconciliation details are read-only for your role.
    </>
  )}
</div>

        {/* Add */}
        {isAccountsUser && (
          <button
            onClick={addNewRow}
            disabled={editingIndex !== null}
            className="mb-4 bg-teal-600 text-white px-4 py-2 rounded hover:bg-teal-700 disabled:opacity-50"
          >
            ➕ Add Balance Confirmation
          </button>
        )}

        {/* Table */}
        <div className="overflow-x-auto border rounded-lg bg-white">
          <table className="min-w-[1500px] w-full text-sm">

           <thead>
  {/* Role labels above table columns */}
  <tr>
    <th colSpan={3} className="px-3 py-2 bg-green-100 text-green-900 text-center border border-green-300 font-bold">
      ACCOUNTS
    </th>

    <th colSpan={3} className="px-3 py-2 bg-lime-100 text-lime-900 text-center border border-lime-300 font-bold">
      SALES
    </th>

    <th className="px-3 py-2 bg-gray-100 border"></th>
  </tr>

  {/* Existing column headings */}
  <tr className="bg-gray-100 text-left">
                <th className="px-3 py-3 bg-green-400 border">
                  Date of Reconciliation
                </th>

                <th className="px-3 py-3 bg-green-400 border">
                  Balance as per Thermo Packers (₹)
                </th>

                <th className="px-3 py-3 bg-green-400 border">
                  Letter / A/C Statement as per Thermo Packers
                </th>

                <th className="px-3 py-3 bg-lime-300 border">
                  Balance as per Customer (₹)
                </th>

                <th className="px-3 py-3 bg-lime-300 border">
                  Letter / A/C Statement as per Customer
                </th>

                <th className="px-3 py-3 bg-lime-300 border">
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
                  <td colSpan={7} className="text-center py-8 text-gray-500">
                    No balance confirmations yet.
                  </td>
                </tr>
              )}

              {rows.map((row, index) => {
                const isEditing = editingIndex === index;

                const draft = isEditing
                  ? rowDrafts[index] || row
                  : row;

                return (
                  <tr
                    key={row._id || `new-${index}`}
                    className="align-top hover:bg-gray-50"
                  >

                {/* Date of Reconciliation */}
<td className="px-3 py-3 border min-w-[150px]">
  {isEditing && isAccountsUser && !row._id ? (
    <input
      type="date"
      value={draft.dateOfReconciliation || todayISO()}
      onChange={(e) =>
        updateDraft(index, "dateOfReconciliation", e.target.value)
      }
      className="border p-2 rounded w-full"
    />
  ) : (
    <>
      {formatDateIndian(row.dateOfReconciliation)}
      <span className="block text-[10px] text-gray-500 mt-1">
        🔒 Read only
      </span>
    </>
  )}
</td>

                  {/* Thermo Packers balance */}
<td className="px-3 py-3 border min-w-[210px]">
  {isEditing && isAccountsUser && !row._id ? (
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
    <>
      {formatCurrency(row.balanceAsPerThermoPackers)}
      <span className="block text-[10px] text-gray-500 mt-1">
        🔒 Read only
      </span>
    </>
  )}
</td>

                   {/* Thermo Packers document */}
<td className="px-3 py-3 border min-w-[230px]">
  {isEditing && isAccountsUser && !row._id ? (
    <div className="flex flex-col gap-2">
      <input
        type="file"
        accept="image/*,.pdf"
        onChange={(e) => {
          const file = e.target.files?.[0];

          if (file) {
            updateDraft(index, "thermoPackersLetterFile", file);
          }
        }}
        className="block w-full text-xs border rounded-lg p-2 bg-white"
      />

      {draft.thermoPackersLetterFile instanceof File && (
        <div className="bg-green-50 border border-green-200 rounded p-2">
          <p className="text-xs text-green-800 break-all">
            Selected: {draft.thermoPackersLetterFile.name}
          </p>

          <button
            type="button"
            onClick={() =>
              updateDraft(index, "thermoPackersLetterFile", null)
            }
            className="text-xs text-red-600 underline mt-1"
          >
            Remove selected file
          </button>
        </div>
      )}
    </div>
  ) : (
    <>
      {renderDocument(row.thermoPackersLetterFile)}
      <span className="block text-[10px] text-gray-500 mt-1">
        🔒 Read only
      </span>
    </>
  )}
</td>

                    {/* Customer balance - EDITABLE BY ACCOUNTS */}
                    <td className="px-3 py-3 border min-w-[190px]">
                      {isEditing && isAccountsUser ? (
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
                        formatCurrency(row.balanceAsPerCustomer)
                      )}
                    </td>

                 
{/* Customer document - LOCAL FILE UPLOAD */}
<td className="px-3 py-3 border min-w-[260px]">
  {isEditing && isAccountsUser ? (
    <div className="flex flex-col gap-3">

      {typeof draft.customerLetterFile === "string" &&
        draft.customerLetterFile && (
          <div>
            <p className="text-xs text-gray-600 mb-1">
              Current document:
            </p>
            {renderDocument(
              draft.customerLetterFile,
              "View current document"
            )}
          </div>
        )}

      <label className="block text-xs font-medium text-gray-700">
        Choose document from computer
      </label>

      <input
        type="file"
        accept="image/*,.pdf"
        onChange={(e) => {
          const file = e.target.files?.[0];

          if (file) {
            updateDraft(index, "customerLetterFile", file);
          }
        }}
        className="block w-full text-xs border rounded-lg p-2 bg-white"
      />

      {draft.customerLetterFile instanceof File && (
        <div className="bg-green-50 border border-green-200 rounded p-2">
          <p className="text-xs text-green-800 break-all">
            Selected file: {draft.customerLetterFile.name}
          </p>
          <button
            type="button"
            onClick={() =>
              updateDraft(
                index,
                "customerLetterFile",
                row.customerLetterFile || ""
              )
            }
            className="text-xs text-red-600 underline mt-1"
          >
            Remove selected file
          </button>
        </div>
      )}

      {draft.customerLetterFile &&
        typeof draft.customerLetterFile === "string" && (
          <button
            type="button"
            onClick={() =>
              updateDraft(index, "customerLetterFile", "")
            }
            className="text-xs text-red-600 underline text-left"
          >
            Remove current document
          </button>
        )}
    </div>
  ) : (
    <div className="flex flex-col gap-1">
      {renderDocument(row.customerLetterFile)}

      {row.letterFile && (
        <div className="mt-2 border-t pt-2">
          <span className="block text-[10px] text-orange-600 mb-1">
            Legacy document (unclassified)
          </span>
          {renderDocument(row.letterFile, "View old document")}
        </div>
      )}
    </div>
  )}
</td>


                  {/* Remarks - EDITABLE BY ACCOUNTS */}
<td className="px-3 py-3 border min-w-[220px]">
  {isEditing && isAccountsUser ? (
    <textarea
      value={draft.remarks ?? ""}
      onChange={(e) =>
        updateDraft(index, "remarks", e.target.value)
      }
      rows={3}
      placeholder="Enter remarks"
      className="w-full min-w-[200px] border border-blue-400 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 resize-y"
    />
  ) : (
    <div className="whitespace-pre-wrap break-words">
      {row.remarks || "-"}
    </div>
  )}

  {!isAccountsUser && (
    <span className="block text-[10px] text-gray-500 mt-1">
      🔒 Read only
    </span>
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
                              className="bg-green-600 text-white px-3 py-2 rounded text-xs hover:bg-green-700 disabled:opacity-50"
                            >
                              {savingIndex === index
                                ? "Uploading / Saving..."
                                : "💾 Save"}
                            </button>

                            <button
                              onClick={() => cancelEdit(index)}
                              disabled={savingIndex === index}
                              className="bg-gray-500 text-white px-3 py-2 rounded text-xs hover:bg-gray-600 disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            {isAccountsUser && (
                              <button
                                onClick={() => startEdit(index)}
                                disabled={editingIndex !== null}
                                className="bg-blue-600 text-white px-3 py-2 rounded text-xs hover:bg-blue-700 disabled:opacity-50"
                              >
                                ✏️ Edit
                              </button>
                            )}

                            {row._id && isAccountsUser && (
                              <button
                                onClick={() => deleteRow(row)}
                                disabled={editingIndex !== null}
                                className="bg-red-600 text-white px-3 py-2 rounded text-xs hover:bg-red-700 disabled:opacity-50"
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
