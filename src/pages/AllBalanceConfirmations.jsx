
import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../axiosInstance";
import InternalNavbar from "../components/InternalNavbar";
import Swal from "sweetalert2";

const PAGE_LIMIT = 10;

export default function AllBalanceConfirmations() {
  const navigate = useNavigate();

  const [records, setRecords] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalRecords: 0,
    limit: PAGE_LIMIT
  });
  const [loading, setLoading] = useState(true);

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

  const DocumentButton = ({ url, label }) => (
    url ? (
      <button
        type="button"
        onClick={() => viewFile(url)}
        className="bg-blue-600 hover:bg-blue-700 text-white
          px-3 py-2 rounded-lg text-xs whitespace-nowrap"
      >
        <span className="inline-flex items-center gap-1">
          📄 {label}
        </span>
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

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center
          justify-between gap-4 mb-6">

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

        {/* Table */}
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

                <thead className="bg-gray-100 text-gray-700">
                  <tr>
                    <th className="p-3 border text-left">
                      Date of Reconciliation
                    </th>

                    <th className="p-3 border text-left">
                      Customer Name
                    </th>

                    <th className="p-3 border text-right">
                      Balance as per Thermo Packers (₹)
                    </th>

                    <th className="p-3 border text-center">
                      Upload Letter / A/C Statement as per Thermo Packers
                    </th>

                    <th className="p-3 border text-right">
                      Balance as per Customer (₹)
                    </th>

                    <th className="p-3 border text-left">
                      Customer Handled By
                    </th>

                    <th className="p-3 border text-center">
                      Upload Letter / A/C Statement as per Thermo Packers
                    </th>

                    <th className="p-3 border text-left">
                      Remarks
                    </th>

                    <th className="p-3 border text-center">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {records.map((row) => (
                    <tr
                      key={`${row.customerId}-${row._id}`}
                      className="hover:bg-blue-50 transition-colors"
                    >
                      {/* Date */}
                      <td className="p-3 border whitespace-nowrap">
                        {formatDate(row.dateOfReconciliation)}
                      </td>

                      {/* Customer Name */}
                      <td className="p-3 border font-semibold text-gray-800">
                        {row.customerName || "-"}
                      </td>

                      {/* Customer Balance */}
                      <td className="p-3 border text-right whitespace-nowrap">
                        <div className="flex flex-col items-end gap-1">
                          <span className="font-semibold">
                            {formatCurrency(row.balanceAsPerCustomer)}
                          </span>

                          {row.customerBalanceLocked && (
                            <span className="text-[10px] text-green-700
                              bg-green-50 border border-green-200
                              rounded-full px-2 py-0.5">
                              🔒 Locked
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Customer Document */}
                      <td className="p-3 border text-center">
                        <DocumentButton
                          url={row.customerLetterFile}
                          label="View Customer Document"
                        />
                      </td>

                      {/* Thermo Packers Balance */}
                      <td className="p-3 border text-right whitespace-nowrap">
                        {formatCurrency(row.balanceAsPerThermoPackers)}
                      </td>

                      {/* Customer Handled By */}
                      <td className="p-3 border">
                        {row.customerHandledBy || "-"}
                      </td>

                      {/* Thermo Packers Document */}
                      <td className="p-3 border text-center">
                        <DocumentButton
                          url={row.thermoPackersLetterFile}
                          label="View Thermo Packers Document"
                        />
                      </td>

                      {/* Remarks */}
                      <td className="p-3 border max-w-[250px]
                        whitespace-normal break-words">
                        {row.remarks || "-"}
                      </td>

                      {/* Actions */}
                      <td className="p-3 border text-center">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `/customers/${row.customerId}/balance-confirmation`
                            )
                          }
                          className="bg-indigo-600 hover:bg-indigo-700
                            text-white px-3 py-2 rounded-lg text-xs
                            whitespace-nowrap"
                        >
                          View / Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>

              </table>
            </div>
          )}

          {/* Backend Pagination */}
          {!loading && pagination.totalRecords > 0 && (
            <div className="flex flex-col sm:flex-row
              justify-between items-center gap-4 p-4 border-t">

              <p className="text-sm text-gray-600">
                Showing page {pagination.currentPage} of{" "}
                {pagination.totalPages} ({pagination.totalRecords} records)
              </p>

              <div className="flex items-center gap-2">

                <button
                  disabled={page <= 1}
                  onClick={() => setPage((prev) => prev - 1)}
                  className="px-4 py-2 rounded-lg border
                    disabled:opacity-40 hover:bg-gray-100"
                >
                  ← Previous
                </button>

                <span className="px-3 py-2 bg-blue-50 text-blue-700
                  rounded-lg font-semibold">
                  {pagination.currentPage}
                </span>

                <button
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((prev) => prev + 1)}
                  className="px-4 py-2 rounded-lg border
                    disabled:opacity-40 hover:bg-gray-100"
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
