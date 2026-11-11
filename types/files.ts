/* File limits that the Convex functions and the attachment UI share */

export const MAX_ATTACHMENTS = 10

/* The web client checks this limit. The server does not, because the Expo app uploads larger images. */
export const MAX_FILE_SIZE = 2 * 1024 * 1024
