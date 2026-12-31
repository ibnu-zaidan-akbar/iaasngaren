import { v2 as cloudinary } from "cloudinary";

const delivery = { type: "authenticated", resource_type: "video" };
const derived = "c_limit,h_1280,w_1280,vc_h264,ac_aac,q_auto";
const now = () => Math.floor(Date.now() / 1000);
function credentials() {
  const { CLOUDINARY_CLOUD_NAME: cloud_name, CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret } = process.env;
  if (!cloud_name || !api_key || !api_secret) throw Error("Missing video configuration");
  return { cloud_name, api_key, api_secret };
}
function publicId(ticket) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(ticket)) throw Error("Invalid ticket");
  return "ngaren/team/" + ticket;
}

export function signUpload(ticket) {
  const { cloud_name, api_key, api_secret } = credentials();
  const params = {
    public_id: publicId(ticket), timestamp: now(), type: delivery.type,
    overwrite: "false", asset_folder: "ngaren/team",
    eager: derived, eager_async: "true",
  };
  return {
    ticket, url: "https://api.cloudinary.com/v1_1/" + cloud_name + "/video/upload",
    fields: { ...params, api_key, signature: cloudinary.utils.api_sign_request(params, api_secret) },
  };
}

export async function playback(ticket) {
  const id = publicId(ticket);
  const creds = credentials();
  try {
    const asset = await cloudinary.api.resource(id, { ...creds, ...delivery, media_metadata: true, timeout: 2500 });
    if (Array.isArray(asset?.derived) && asset.derived.some(d => d?.transformation === derived && d?.format === "mp4")) {
      return cloudinary.url(id, {
        ...creds, ...delivery, format: "mp4",
        raw_transformation: derived, sign_url: true, secure: true,
      });
    }
  } catch {
    // Fall back to the original authenticated download URL if eager is still processing or unavailable.
  }
  return cloudinary.utils.private_download_url(id, "mp4", {
    ...creds, ...delivery, expires_at: now() + 600, attachment: false,
  });
}

export async function inspect(ticket) {
  const id = publicId(ticket);
  const asset = await cloudinary.api.resource(id, { ...credentials(), ...delivery, media_metadata: true, timeout: 15000 });
  if (asset.public_id !== id || asset.type !== delivery.type || asset.resource_type !== "video" ||
      asset.format !== "mp4" || asset.has_video !== true || !(asset.width > 0 && asset.height > 0) ||
      !Number.isInteger(asset.bytes) || asset.bytes < 1 || asset.bytes > 60000000 ||
      !Number.isFinite(asset.duration) || asset.duration <= 0 || asset.duration > 600) return null;
  return { size_bytes: asset.bytes, seconds: asset.duration };
}

export async function removeVideo(ticket) {
  const result = await cloudinary.uploader.destroy(publicId(ticket), {
    ...credentials(), ...delivery, invalidate: true, timeout: 10000,
  });
  if (!["ok", "not found"].includes(result.result)) throw Error("Cleanup failed");
}
