// Splits a script line into caption-sized pieces. The recorder and the page both use this,
// so every piece on screen has exactly one recording.
const splitLine = s => (s.match(/[^.!?]+[.!?]+["”’)]*|[^.!?]+$/g) || [s]).map(p => p.trim()).filter(Boolean).reduce((a, p) => {
  const l = a.length - 1, q = l >= 0 ? a[l] : '';
  const glue = /^[,;:a-z]/.test(p) || /(^|\s|\.)([A-Z]|Dr|Mr|Ms|Mrs)\.$/.test(q) || (p.length < 34 && q.length + p.length < 125) || (q.length < 30 && q.length + p.length < 140);
  if (l >= 0 && glue) a[l] += (/[A-Z]\.$/.test(q) && /^[A-Z]\./.test(p) || /^[,;:]/.test(p) ? '' : ' ') + p; else a.push(p);
  return a;
}, []);
if (typeof module !== 'undefined') module.exports = { splitLine };
