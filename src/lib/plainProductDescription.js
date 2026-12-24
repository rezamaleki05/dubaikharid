// Metadata/JSON-LD only. Stored Markdown and visible rich content stay untouched.
export function plainProductDescription(value) {
  return String(value || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/```[^\n]*\n?([\s\S]*?)```/g, '$1')
    .replace(/!?\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/!?\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/^\s*\[[^\]]+\]:\s*\S+.*$/gm, '')
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s*|[-+*]\s+|[\d۰-۹]+[.)]\s+)/gm, '')
    .replace(/(?:\*\*|__|~~|`)/g, '')
    .replace(/(^|\s)\*([^*]+)\*(?=\s|[،,.!?؟]|$)/g, '$1$2')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|amp|quot|apos|lt|gt);/gi, x=>({'&nbsp;':' ','&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>'}[x.toLowerCase()]))
    .replace(/\s+/g, ' ').trim();
}
export function productSnippet(value, maximum = 220) {
  const text=plainProductDescription(value);if(text.length<=maximum)return text;
  const slice=text.slice(0,maximum);const boundary=slice.lastIndexOf(' ');
  return (boundary>maximum*.7?slice.slice(0,boundary):slice).trim();
}
