/** Client-safe ticket types and image rules shared by the member chat and the admin inbox. */
export const SUPPORT_BUCKET = "support-images";
export const SUPPORT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type SupportImageType = (typeof SUPPORT_IMAGE_TYPES)[number];
export const SUPPORT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const SUPPORT_MAX_IMAGES = 3;
export const SUPPORT_TICKET_STATUSES = ["open", "in_progress", "closed"] as const;
export type SupportTicketStatus = (typeof SUPPORT_TICKET_STATUSES)[number];

export const TICKET_STATUS_LABEL: Record<SupportTicketStatus, string> = {
  open: "Open",
  in_progress: "In Progress",
  closed: "Closed",
};

export type SupportImage = { path: string; url: string };

export type SupportChatMessage = {
  id: string;
  uid: string;
  ticketId: string;
  sender: "user" | "admin";
  body: string;
  images: SupportImage[];
  createdAt: string;
};

export type SupportTicket = {
  id: string;
  ticketNo: string;
  sessionId: string;
  uid: string;
  status: SupportTicketStatus;
  topic: string;
  lastMessage: string;
  lastSender: "user" | "admin";
  lastAt: string;
  unread: number;
  createdAt: string;
  closedAt: string | null;
  nickname: string;
  phone: string;
};

export function isSupportImageType(value: string): value is SupportImageType {
  return SUPPORT_IMAGE_TYPES.some((type) => type === value);
}

/** Returns why an image is refused, or null when it may be uploaded. */
export function supportImageProblem(type: string, size: number): "type" | "size" | "empty" | null {
  if (!isSupportImageType(type)) return "type";
  if (size <= 0) return "empty";
  if (size > SUPPORT_IMAGE_MAX_BYTES) return "size";
  return null;
}

/** Verify image file signatures rather than trusting an uploaded MIME label. */
export function supportImageHeaderType(bytes: Uint8Array): SupportImageType | null {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return "image/png";
  if (bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70 &&
      bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80) return "image/webp";
  return null;
}

const EXTENSION: Record<SupportImageType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export function supportImageFolder(owner: { uid: string } | "admin") {
  return owner === "admin" ? "admin" : `u/${owner.uid.replace(/[^A-Za-z0-9_-]/g, "_")}`;
}

export function supportImagePath(owner: { uid: string } | "admin", id: string, type: SupportImageType) {
  return `${supportImageFolder(owner)}/${id}.${EXTENSION[type]}`;
}

/** True only for a path this owner could have been issued by the upload step. */
export function ownsSupportImagePath(owner: { uid: string } | "admin", path: string) {
  const folder = supportImageFolder(owner);
  if (!path.startsWith(`${folder}/`)) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/.test(path.slice(folder.length + 1));
}

/** A member may only keep seeing a conversation whose ticket is still active. */
export function conversationReset(previousTicketId: string, currentTicketId: string | null) {
  return previousTicketId !== "" && previousTicketId !== (currentTicketId ?? "");
}
