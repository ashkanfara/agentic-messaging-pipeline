// Chunking for the catalogue. The synthetic catalogue entries are already
// short (one fact each), so this mostly passes them through — but it
// splits any entry that exceeds maxChars on sentence boundaries, so the
// pipeline behaves correctly if the catalogue grows to include longer
// policy documents rather than single-fact rows.

export function chunkEntries(entries, { maxChars = 240 } = {}) {
  const chunks = [];
  for (const entry of entries) {
    if (entry.text.length <= maxChars) {
      chunks.push({ id: entry.id, topic: entry.topic, text: entry.text });
      continue;
    }
    const sentences = entry.text.match(/[^.!?]+[.!?]+/g) ?? [entry.text];
    let current = "";
    let part = 0;
    for (const sentence of sentences) {
      if ((current + sentence).length > maxChars && current.length > 0) {
        chunks.push({ id: `${entry.id}#${part}`, topic: entry.topic, text: current.trim() });
        current = "";
        part += 1;
      }
      current += sentence;
    }
    if (current.trim()) {
      chunks.push({ id: `${entry.id}#${part}`, topic: entry.topic, text: current.trim() });
    }
  }
  return chunks;
}
