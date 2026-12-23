// Update the page in place, so a button never vanishes under a click and scroll positions stay put.
export function patch(el, html) { if (el.$html === html) return; el.$html = html; const t = document.createElement('template'); t.innerHTML = html; kids(el, t.content); }
function kids(a, b) {
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => {
    const o = x[i];
    if (!o) a.appendChild(n); else if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || o.dataset?.k !== n.dataset?.k) a.replaceChild(n, o); else if (o.nodeType === 3) { if (o.data !== n.data) o.data = n.data; } else if (o.nodeType === 1) {
      for (const t of [...o.attributes]) if (!n.hasAttribute(t.name)) o.removeAttribute(t.name); for (const t of n.attributes) if (o.getAttribute(t.name) !== t.value) o.setAttribute(t.name, t.value);
      if (o.nodeName === 'INPUT') { if (document.activeElement !== o && !o.value) o.value = n.value; } else if (o.nodeName === 'SELECT') { if (document.activeElement !== o) { kids(o, n); o.value = [...n.options].find((q) => q.defaultSelected)?.value ?? o.value; } } else kids(o, n);
    }
  });
  for (let i = x.length - 1; i >= y.length; i--) x[i].remove();
}
