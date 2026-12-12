
import React, { useState } from "react";
import axiosInstance from "../axiosInstance";
import toast from "react-hot-toast";

const dailyFollowUpOptions = [
  "No Response / Call Not Answered",
  "Number Unreachable / Switched Off",
  "Follow-up Requested – Call Scheduled for Later",
  "Other (Mention comments in Box)",
];

const closeLeadOptions = [
  "Invalid or Irrelevant Inquiry",
  "Customer Not Interested",
  "Quotation Rejected – Price Too High",
  "Delivery Location Not Feasible",
  "Order Fulfilled by Another Vendor",
  "**Order Confirmed – Proceeding with Processing**",
  "Other (Mention comments in Box)",
];

const SCHEDULED_FOLLOW_UP_STATUS =
  "Follow-up Requested – Call Scheduled for Later";

export default function SalesFollowUpForm({
  taskId,
  onFollowUpSubmitted,
  task,
}) {
  const [dailyStatus, setDailyStatus] = useState("");
  const [closeStatus, setCloseStatus] = useState("");
  const [comment, setComment] = useState("");
  const [scheduledFollowUpDate, setScheduledFollowUpDate] = useState("");
  const [loading, setLoading] = useState(false);

  const needsScheduledDate =
    !closeStatus && dailyStatus === SCHEDULED_FOLLOW_UP_STATUS;

  const today = new Date();
  const minimumDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!dailyStatus && !closeStatus) {
      toast.error("Please select at least one response.");
      return;
    }

    if (needsScheduledDate && !scheduledFollowUpDate) {
      toast.error("Please select the follow-up date.");
      return;
    }

    if (needsScheduledDate && scheduledFollowUpDate < minimumDate) {
      toast.error("Follow-up date cannot be in the past.");
      return;
    }

    const finalStatus = closeStatus || dailyStatus;
    const source = closeStatus ? "close" : "daily";

    setLoading(true);

    try {
      const response = await axiosInstance.post(
        `/todos/${taskId}/follow-up`,
        {
          status: finalStatus,
          comment,
          source,
          scheduledFollowUpDate: needsScheduledDate
            ? scheduledFollowUpDate
            : null,
        }
      );

      toast.success(
        needsScheduledDate
          ? "Follow-up submitted and reminder scheduled successfully."
          : "Follow-up submitted successfully."
      );

      onFollowUpSubmitted?.(response.data);

      setDailyStatus("");
      setCloseStatus("");
      setComment("");
      setScheduledFollowUpDate("");
    } catch (err) {
      console.error("Failed to submit follow-up", err);
      toast.error(
        err?.response?.data?.message || "Failed to submit follow-up."
      );
    } finally {
      setLoading(false);
    }
  };

  const sendWhatsAppMessage = () => {
    if (!task?.customerPhone) {
      toast.error("No customer phone number available");
      return;
    }

    const productList = (task.products || [])
      .map((p) => `${p.name} (${p.unit})`)
      .join("%0A- ");

    const imageUrls = (task.images || [])
      .filter(
        (url) =>
          !url.endsWith(".webm") &&
          !url.endsWith(".mp3")
      )
      .slice(0, 3);

    let message =
      `Hello! This is regarding your inquiry about our products:%0A%0A- ${productList}%0A%0APlease let me know if you have any questions.`;

    if (imageUrls.length > 0) {
      message += "%0A%0AImages:%0A";
      imageUrls.forEach((url, index) => {
        message += `${index + 1}. ${url}%0A`;
      });
    }

    window.open(
      `https://wa.me/${task.customerPhone}?text=${message}`,
      "_blank"
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-gray-300 shadow-sm p-6 rounded-lg space-y-5"
    >
      <h3 className="text-lg font-bold text-indigo-700 mb-2">
        Follow-up Task
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Daily Follow-Up Section */}
        <div>
          <label className="block font-semibold text-gray-800 mb-1">
            Submit Daily Follow Up
          </label>

          <select
            className="w-full border border-gray-300 rounded p-2"
            value={dailyStatus}
            onChange={(e) => {
              setDailyStatus(e.target.value);
              setCloseStatus("");
              setScheduledFollowUpDate("");
            }}
          >
            <option value="">-- Choose an option --</option>
            {dailyFollowUpOptions.map((option, index) => (
              <option key={index} value={option}>
                {option.replace(/\*\*/g, "")}
              </option>
            ))}
          </select>
        </div>

        {/* Close Sales Lead Section */}
        <div>
          <label className="block font-semibold text-gray-800 mb-1">
            Close the Sales Lead
          </label>

          <select
            className="w-full border border-gray-300 rounded p-2"
            value={closeStatus}
            onChange={(e) => {
              setCloseStatus(e.target.value);
              setDailyStatus("");
              setScheduledFollowUpDate("");
            }}
          >
            <option value="">-- Choose an option --</option>
            {closeLeadOptions.map((option, index) => (
              <option key={index} value={option}>
                {option.replace(/\*\*/g, "")}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Scheduled Follow-Up Date */}
      {needsScheduledDate && (
        <div className="border border-indigo-200 bg-indigo-50 rounded-lg p-4">
          <label className="block font-semibold text-indigo-800 mb-2">
            Schedule Customer Follow-Up Date *
          </label>

          <input
            type="date"
            min={minimumDate}
            value={scheduledFollowUpDate}
            onChange={(e) =>
              setScheduledFollowUpDate(e.target.value)
            }
            required
            className="w-full border border-indigo-300 rounded p-2 bg-white"
          />

          <p className="text-sm text-indigo-700 mt-2">
            You will receive an automatic in-app reminder on this date.
          </p>
        </div>
      )}

      {/* Comment Box */}
      <div>
        <label className="block font-medium text-gray-700 mt-4 mb-1">
          Other (Mention comments in Box)
        </label>

        <textarea
          rows={3}
          className="w-full border border-gray-300 rounded p-2 resize-none"
          placeholder="Add additional comments here..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={loading}
          className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700 disabled:opacity-50 mt-4"
        >
          {loading ? "Submitting..." : "Submit"}
        </button>

        {task?.customerPhone && (
          <button
            type="button"
            onClick={sendWhatsAppMessage}
            className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 mt-4"
          >
            📱 Send to WhatsApp
          </button>
        )}
      </div>
    </form>
  );
}
