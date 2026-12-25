async function readAll(response, onBytes) {
  const reader = response.body.getReader();
  const parts = [];
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    parts.push(next.value);
    onBytes(next.value.length);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

export async function downloadAll(urls, totalBytes, onShare) {
  let loaded = 0;
  let shown = 0;
  const onBytes = (count) => {
    loaded += count;
    const percent = Math.min(100, Math.floor((loaded / totalBytes) * 100));
    if (percent === shown) return;
    shown = percent;
    onShare(percent / 100);
  };
  return Promise.all(urls.map(async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return readAll(response, onBytes);
  }));
}
