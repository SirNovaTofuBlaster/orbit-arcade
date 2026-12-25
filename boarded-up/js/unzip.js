// Packed model data, unpacked by the browser itself.
export const unzip = (url) => fetch(url).then((r) => { if (!r.ok) throw Error(`${url} ${r.status}`); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); });
