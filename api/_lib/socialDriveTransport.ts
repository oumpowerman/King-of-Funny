import {
  FETCH_TIMEOUT_MS,
  MAX_VIDEO_BYTES,
  assertSafePublicUrl,
} from './socialProxyHelpers.js';

/**
 * Verifies the caller's Google OAuth Bearer token against Google's tokeninfo endpoint
 * so only authenticated Drive users can invoke the server's RapidAPI quota.
 */
export async function verifyGoogleAccessToken(
  accessToken: string
): Promise<boolean> {
  try {
    const res = await fetch('https://oauth2.googleapis.com/tokeninfo', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ access_token: accessToken }).toString(),
    });
    if (!res.ok) return false;
    const info = (await res.json()) as { scope?: string; expires_in?: string };
    const scope = info.scope || '';
    return (
      scope.includes('https://www.googleapis.com/auth/drive.file') ||
      scope.includes('https://www.googleapis.com/auth/drive')
    );
  } catch {
    return false;
  }
}

export async function fetchSafeVideoBuffer(streamUrl: string): Promise<{
  buffer: Buffer;
  contentType: string;
}> {
  let currentUrl = streamUrl;
  let redirects = 0;

  while (redirects <= 5) {
    const safeUrl = await assertSafePublicUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetch(safeUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'video/mp4,video/*,*/*;q=0.8',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        },
      });

      if (
        res.status >= 300 &&
        res.status < 400 &&
        res.headers.get('location')
      ) {
        const location = res.headers.get('location')!;
        currentUrl = new URL(location, safeUrl).toString();
        redirects += 1;
        continue;
      }

      if (!res.ok) {
        throw new Error(`ดาวน์โหลดสตรีมวิดีโอไม่สำเร็จ (HTTP ${res.status})`);
      }

      const contentLengthHeader = res.headers.get('content-length');
      if (contentLengthHeader) {
        const expectedBytes = Number(contentLengthHeader);
        if (!Number.isNaN(expectedBytes) && expectedBytes > MAX_VIDEO_BYTES) {
          throw new Error(
            `ไฟล์วิดีโอมีขนาดใหญ่เกิน ${Math.round(
              MAX_VIDEO_BYTES / (1024 * 1024)
            )} MB`
          );
        }
      }

      const arrayBuf = await res.arrayBuffer();
      if (arrayBuf.byteLength < 1024) {
        throw new Error(
          'ไฟล์วิดีโอที่ดึงได้มีขนาดเล็กผิดปกติหรือถูกบล็อกจากต้นทาง'
        );
      }
      if (arrayBuf.byteLength > MAX_VIDEO_BYTES) {
        throw new Error(
          `ไฟล์วิดีโอมีขนาดใหญ่เกิน ${Math.round(
            MAX_VIDEO_BYTES / (1024 * 1024)
          )} MB`
        );
      }

      const rawType = (res.headers.get('content-type') || '').toLowerCase();
      if (
        rawType.includes('text/html') ||
        rawType.includes('application/json')
      ) {
        throw new Error('ปลายทางส่งกลับมาเป็นหน้าเว็บแทนไฟล์วิดีโอ MP4');
      }

      return {
        buffer: Buffer.from(arrayBuf),
        contentType: rawType.startsWith('video/') ? rawType : 'video/mp4',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('ปลายทางมีการ Redirect เกินกำหนด');
}

export async function uploadBufferToGoogleDrive(params: {
  accessToken: string;
  targetFolderId: string;
  standardFileName: string;
  buffer: Buffer;
  contentType: string;
}): Promise<{ fileId: string; fileName: string; webViewLink: string }> {
  const { accessToken, targetFolderId, standardFileName, buffer, contentType } =
    params;

  const cleanBaseName = standardFileName.replace(/[\\/]/g, '_').trim();
  const finalFileName = cleanBaseName.toLowerCase().endsWith('.mp4')
    ? cleanBaseName
    : `${cleanBaseName}.mp4`;

  const metadata = {
    name: finalFileName,
    mimeType: contentType,
    parents: [targetFolderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append(
    'file',
    new Blob([new Uint8Array(buffer)], { type: contentType }),
    finalFileName
  );

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => '');
    if (uploadRes.status === 401 || uploadRes.status === 403) {
      throw new Error(
        'สิทธิ์ Google Drive หมดอายุหรือยังไม่มีสิทธิ์อัปโหลด — กรุณากดปุ่มเชื่อมต่อ Google Drive ด้านบนใหม่อีกครั้งครับ'
      );
    }
    throw new Error(
      `อัปโหลดขึ้น Google Drive ไม่สำเร็จ (HTTP ${uploadRes.status}: ${errText.slice(
        0,
        120
      )})`
    );
  }

  const uploaded = (await uploadRes.json()) as {
    id: string;
    name?: string;
    webViewLink?: string;
  };

  return {
    fileId: uploaded.id,
    fileName: uploaded.name || finalFileName,
    webViewLink:
      uploaded.webViewLink ||
      `https://drive.google.com/file/d/${uploaded.id}/view?usp=sharing`,
  };
}
