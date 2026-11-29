const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const DRIVE_SCOPE =
  'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.readonly';
const FOLDER_NAME = 'Lumina Reader Books';

const TOKEN_STORAGE_KEY = 'lumina_gdrive_token';
const TOKEN_EXPIRY_KEY = 'lumina_gdrive_expiry';

export const isGoogleDriveConfigured = Boolean(
  GOOGLE_CLIENT_ID && !GOOGLE_CLIENT_ID.includes('your-google-oauth-client-id')
);

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: TokenResponse) => void;
          }) => {
            requestAccessToken: (opts?: { prompt?: string }) => void;
          };
        };
      };
    };
  }
}

export function getStoredDriveToken(): string | null {
  const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
  const expiry = Number(sessionStorage.getItem(TOKEN_EXPIRY_KEY) || '0');
  if (token && Date.now() < expiry - 60_000) {
    return token;
  }
  return null;
}

export function clearDriveToken(): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_EXPIRY_KEY);
}

export function requestDriveAccessToken(interactive = true): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!isGoogleDriveConfigured || !GOOGLE_CLIENT_ID) {
      reject(new Error('Google Drive Client ID is not configured in .env'));
      return;
    }

    const existing = getStoredDriveToken();
    if (existing) {
      resolve(existing);
      return;
    }

    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error('Google Sign-In script has not finished loading yet. Please try again.'));
      return;
    }

    const client = oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: DRIVE_SCOPE,
      callback: (resp: TokenResponse) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Google Drive authorization failed'));
          return;
        }
        const expiresInMs = (resp.expires_in ?? 3600) * 1000;
        sessionStorage.setItem(TOKEN_STORAGE_KEY, resp.access_token);
        sessionStorage.setItem(TOKEN_EXPIRY_KEY, String(Date.now() + expiresInMs));
        resolve(resp.access_token);
      },
    });

    client.requestAccessToken({ prompt: interactive ? 'consent' : '' });
  });
}

async function getOrCreateAppFolder(accessToken: string): Promise<string> {
  const query = encodeURIComponent(
    `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!searchRes.ok) {
    if (searchRes.status === 401) clearDriveToken();
    throw new Error('Failed to check Google Drive folder.');
  }

  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id as string;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  if (!createRes.ok) {
    throw new Error('Could not create "Lumina Reader Books" folder in Google Drive.');
  }

  const folder = await createRes.json();
  return folder.id as string;
}

export async function uploadBookToDrive(
  accessToken: string,
  fileName: string,
  mimeType: string,
  buffer: ArrayBuffer
): Promise<string> {
  const folderId = await getOrCreateAppFolder(accessToken);

  const metadata = {
    name: fileName,
    parents: [folderId],
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', new Blob([buffer], { type: mimeType }));

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    }
  );

  if (!uploadRes.ok) {
    if (uploadRes.status === 401) clearDriveToken();
    const errText = await uploadRes.text();
    throw new Error(`Google Drive upload failed: ${errText}`);
  }

  const result = await uploadRes.json();
  return result.id as string;
}

export async function downloadBookFromDrive(
  accessToken: string,
  fileId: string
): Promise<ArrayBuffer> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    if (res.status === 401) clearDriveToken();
    throw new Error('Could not download book from Google Drive. Try reconnecting Google Drive.');
  }

  return res.arrayBuffer();
}

export async function deleteBookFromDrive(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok && res.status !== 404) {
    if (res.status === 401) clearDriveToken();
    throw new Error('Failed to remove file from Google Drive.');
  }
}

export interface DriveEbookFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  modifiedTime: string;
  format: 'pdf' | 'epub';
}

export async function listDriveEbooks(
  accessToken: string,
  searchTerm = ''
): Promise<DriveEbookFile[]> {
  const safeSearch = searchTerm.trim().replace(/'/g, "\\'");
  const baseFilter =
    "(mimeType='application/pdf' or mimeType='application/epub+zip' or name contains '.pdf' or name contains '.epub') and trashed=false";
  const q = safeSearch ? `${baseFilter} and name contains '${safeSearch}'` : baseFilter;

  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,size,modifiedTime)',
    orderBy: 'modifiedTime desc',
    pageSize: '60',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      clearDriveToken();
    }
    throw new Error(
      res.status === 403
        ? 'Please reconnect Google Drive to grant read access to your existing books.'
        : 'Could not list files from Google Drive.'
    );
  }

  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType?: string;
      size?: string;
      modifiedTime?: string;
    }>;
  };

  return (data.files ?? [])
    .map((f): DriveEbookFile | null => {
      const lower = f.name.toLowerCase();
      const format = lower.endsWith('.epub') || f.mimeType === 'application/epub+zip'
        ? 'epub'
        : lower.endsWith('.pdf') || f.mimeType === 'application/pdf'
        ? 'pdf'
        : null;
      if (!format) return null;
      return {
        id: f.id,
        name: f.name,
        mimeType: f.mimeType || (format === 'pdf' ? 'application/pdf' : 'application/epub+zip'),
        size: Number(f.size || 0),
        modifiedTime: f.modifiedTime || '',
        format,
      };
    })
    .filter((item): item is DriveEbookFile => item !== null);
}
