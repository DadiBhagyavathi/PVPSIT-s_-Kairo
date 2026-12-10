const NAPKIN_API_BASE = 'https://api.napkin.ai';

export function resolveNapkinToken(clientToken) {
  const fromClient = String(clientToken || '').trim();
  if (fromClient) return fromClient;
  return String(process.env.NAPKIN_API_KEY || '').trim();
}

export async function createNapkinVisual({ content, context, format = 'svg', language = 'en-US', styleId, token }) {
  const apiToken = resolveNapkinToken(token);
  if (!apiToken) {
    throw new Error('Napkin AI API token is not configured. Add NAPKIN_API_KEY in .env or paste your token in Visual Studio.');
  }

  const body = {
    format,
    content: String(content || '').trim(),
    ...(context ? { context: String(context).trim() } : {}),
    language,
    ...(styleId ? { style_id: styleId } : {}),
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${NAPKIN_API_BASE}/v1/visual`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || data.error || `Napkin AI API returned HTTP ${res.status}`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function getNapkinVisualStatus(requestId, token) {
  const apiToken = resolveNapkinToken(token);
  if (!apiToken) {
    throw new Error('Napkin AI API token is missing.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${NAPKIN_API_BASE}/v1/visual/${encodeURIComponent(requestId)}/status`, {
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiToken}`,
        Accept: 'application/json',
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || data.error || `Napkin AI status failed (${res.status})`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchNapkinVisualFile(requestId, fileId, token) {
  const apiToken = resolveNapkinToken(token);
  if (!apiToken) {
    throw new Error('Napkin AI API token is missing.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(
      `${NAPKIN_API_BASE}/v1/visual/${encodeURIComponent(requestId)}/file/${encodeURIComponent(fileId)}`,
      {
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiToken}`,
        },
      }
    );
    if (!res.ok) {
      throw new Error(`Napkin AI file download failed (${res.status})`);
    }
    const contentType = res.headers.get('content-type') || 'image/svg+xml';
    const arrayBuffer = await res.arrayBuffer();
    return {
      contentType,
      buffer: Buffer.from(arrayBuffer),
    };
  } finally {
    clearTimeout(timer);
  }
}
