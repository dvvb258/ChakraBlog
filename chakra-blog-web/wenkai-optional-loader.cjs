/**
 * Rewrites `font-display: swap` to `optional` on LXGW WenKai Screen CSS
 * before Next.js bundles it, preventing FOUT glyph swaps on cold loads.
 *
 * @param {string} source
 * @returns {string}
 */
module.exports = function wenkaiOptionalLoader(source) {
  return source.replace(/font-display\s*:\s*swap\s*;/gi, 'font-display: optional;')
}
