import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../axiosInstance";
import Swal from "sweetalert2";
import { motion } from "framer-motion";
import InternalNavbar from "../components/InternalNavbar";

const CLOUDINARY_CLOUD_NAME = "dcr8k5amk";
const CLOUDINARY_UPLOAD_PRESET = "PF_upload_preset"; // ⚠️ create an UNSIGNED upload preset with this name in Cloudinary

const DOC_FIELDS = [
  { key: "gstCertificate", label: "GST Certificate", icon: "🧾" },
  { key: "panCard", label: "PAN Card", icon: "🪪" },
  { key: "cancelCheque", label: "Cancel Cheque", icon: "🏦" },
  { key: "msmeCertificate", label: "MSME Certificate", icon: "📜" },
];

export default function ImportantDocuments() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState({
    gstCertificate: null,
    panCard: null,
    cancelCheque: null,
    msmeCertificate: null,
  });
  const [uploading, setUploading] = useState({});
  const [loading, setLoading] = useState(true);

  // Fetch existing documents
  useEffect(() => {
    const fetchDocuments = async () => {
      try {
        const res = await axiosInstance.get("/important-documents");
        if (res.data) {
          setDocuments({
            gstCertificate: res.data.gstCertificate || null,
            panCard: res.data.panCard || null,
            cancelCheque: res.data.cancelCheque || null,
            msmeCertificate: res.data.msmeCertificate || null,
          });
        }
      } catch (err) {
        console.error("Failed to fetch important documents:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDocuments();
  }, []);

  const uploadToCloudinary = async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`,
      {
        method: "POST",
        body: formData,
      }
    );

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData?.error?.message || "Cloudinary upload failed");
    }

    const data = await res.json();
    return data.secure_url;
  };

  const handleFileChange = async (key, file) => {
    if (!file) return;

    // Validate file type: PDF or image
    const isPdf = file.type === "application/pdf";
    const isImage = file.type.startsWith("image/");
    if (!isPdf && !isImage) {
      Swal.fire({
        title: "Invalid File",
        text: "Only PDF or image files are allowed.",
        icon: "warning",
        confirmButtonColor: "#2563eb",
      });
      return;
    }

    setUploading((prev) => ({ ...prev, [key]: true }));

    try {
      const url = await uploadToCloudinary(file);

      // Save URL to backend
      await axiosInstance.put("/important-documents", {
        [key]: url,
      });

      setDocuments((prev) => ({ ...prev, [key]: url }));

      Swal.fire({
        title: "Uploaded!",
        text: "Document uploaded successfully.",
        icon: "success",
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error("Upload error:", err);
      Swal.fire({
        title: "Upload Failed",
        text: err.message || "Could not upload the document.",
        icon: "error",
        confirmButtonColor: "#2563eb",
      });
    } finally {
      setUploading((prev) => ({ ...prev, [key]: false }));
    }
  };

  const handleView = (url) => {
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-white">
        <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <>
    <InternalNavbar />
      <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-blue-50 to-white">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <button
            onClick={() => navigate(-1)}
            className="glass-btn inline-flex items-center gap-2 px-4 py-2 rounded-xl text-gray-700 font-medium"
          >
            ← Back
          </button>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl font-bold text-gray-900 mb-2 text-center"
        >
          📁 Important Documents
        </motion.h1>
        <p className="text-center text-gray-600 mb-8">
          Upload GST Certificate, PAN Card, Cancel Cheque and MSME Certificate
          (PDF or Image)
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {DOC_FIELDS.map(({ key, label, icon }) => {
            const url = documents[key];
            const isUploading = uploading[key];

            return (
              <motion.div
                key={key}
                className="glass-card p-6 rounded-2xl"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-2xl">{icon}</span>
                  <h3 className="text-lg font-semibold text-gray-900">
                    {label}
                  </h3>
                </div>

                <div className="space-y-3">
                  <label className="block">
                    <input
                      type="file"
                      accept="application/pdf,image/*"
                      className="hidden"
                      id={`file-${key}`}
                      onChange={(e) =>
                        handleFileChange(key, e.target.files?.[0])
                      }
                      disabled={isUploading}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        document.getElementById(`file-${key}`)?.click()
                      }
                      disabled={isUploading}
                      className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white px-4 py-3 rounded-xl font-semibold transition-all duration-300 disabled:opacity-60"
                    >
                      {isUploading
                        ? "Uploading..."
                        : url
                        ? "Replace Document"
                        : "Upload Document"}
                    </button>
                  </label>

                  {url && (
                    <button
                      type="button"
                      onClick={() => handleView(url)}
                      className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white px-4 py-3 rounded-xl font-semibold transition-all duration-300"
                    >
                      👁️ Click to View File
                    </button>
                  )}

                  {url && (
                    <p className="text-xs text-gray-500 truncate">
                      {url}
                    </p>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
    </>

  );
}