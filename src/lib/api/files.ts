// Files the backend keeps private: verification documents, dispute evidence and support
// attachments (BRDRS-BACKEND vendorFiles.ts). They upload with uploadPrivateFile and are sent as
// their key; they come back as a signed link that lasts about 5 minutes, or null when the file
// service couldn't make one. Files uploaded before this keep their plain public link.

export type FileLink = {
  name: string;
  url: string | null;
  isPrivate: boolean;
  expiresIn: number | null; // seconds, private files only
  sizeBytes?: number;
};

export type NewFile = { name: string; objectKey: string; sizeBytes?: number };

// The backend reuses a signed link for up to 60% of its life, so a screen showing private files
// refetches every minute to keep its links openable.
export const signedLinkRefresh = 60_000;
