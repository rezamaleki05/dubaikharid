// Ranking is pure: callers supply public, priced, purchasable candidates.
const text = value => String(value || '').trim().toLocaleLowerCase('en-US');
const words = value => new Set(text(value).split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 1));
function overlap(left, right) {
  const a = words(left), b = words(right);
  return [...a].filter(word => b.has(word)).length;
}
function priceScore(a, b) {
  a = Number(a); b = Number(b);
  return a > 0 && b > 0 ? Math.max(0, 12 - Math.abs(Math.log2(a / b)) * 8) : 0;
}
export function rankSimilarLaptops(current, candidates, limit = 8) {
  const source = current.units || [];
  return candidates.filter(candidate => candidate.identity !== current.identity && candidate.availableCount > 0)
    .map(candidate => {
      const sameBrand = text(candidate.brand) === text(current.brand);
      const similarity = Math.max(0, ...source.flatMap(a => candidate.units.filter(b => b.available).map(b =>
        overlap(a.cpu, b.cpu) * 3 + overlap(a.ram, b.ram) * 2 + overlap(a.storage, b.storage) * 2 + overlap(a.gpu, b.gpu) * 3)));
      const sameSeries = sameBrand && text(candidate.series) && text(candidate.series) === text(current.series);
      return { candidate, score: (sameBrand ? 30 : 0) + (sameSeries ? 20 : 0) + similarity + priceScore(current.lowPriceToman || source[0]?.priceToman, candidate.lowPriceToman), relevant: sameBrand || similarity >= 8 };
    }).filter(x => x.relevant).sort((a,b) => b.score - a.score || a.candidate.slug.localeCompare(b.candidate.slug)).slice(0,limit).map(x => x.candidate);
}
export function rankSimilarProducts(current, candidates, limit = 8) {
  const compatibility = new Set(current.compatibleModelIds || []);
  return candidates.filter(p => p.id !== current.id && p.available === true && p.status === 'active')
    .filter(p => {
      if (current.accessoryCategory) return p.accessoryCategory === current.accessoryCategory && (p.compatibleModelIds || []).some(id => compatibility.has(id));
      return !p.accessoryCategory && Boolean(current.categoryId) && p.categoryId === current.categoryId;
    })
    .map(p => ({p,score:(p.brandId && p.brandId === current.brandId ? 30 : 0) + overlap(current.name, p.name) * 3 + priceScore(current.priceToman,p.priceToman)}))
    .sort((a,b) => b.score-a.score || a.p.id.localeCompare(b.p.id)).slice(0,limit).map(x=>x.p);
}
