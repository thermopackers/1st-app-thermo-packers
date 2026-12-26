// src/utils/media.js
export const CLOUDINARY_CLOUD_NAME = "dcr8k5amk";
export const CLOUDINARY_UPLOAD_PRESET = "PF_upload_preset";

// Normalize a YouTube URL into an embeddable URL
export const getYouTubeEmbedUrl = (url) => {
  if (!url) return "";
  const trimmed = String(url).trim();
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