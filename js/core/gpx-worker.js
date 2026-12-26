/* Read a watch file (GPX, TCX, FIT) locally without occupying the page thread. The FIT reader is only loaded for a FIT file. */
importScripts('/js/core/gpx.js?v=300.2');
importScripts('/js/core/activity-file.js?v=1');

/* The message is the file itself, or { contenu, trace: true } when the page may keep the trace (N3): each part then comes with its own. */
self.onmessage = ({ data }) => {
    const trace = data?.trace === true, contenu = trace ? data.contenu : data;
    const input = typeof contenu === 'string' ? contenu : new Uint8Array(contenu);
    if (trace && !self.TitanTrace) importScripts('/js/core/trace.js?v=1');
    if (typeof input !== 'string' && self.TitanActivityFile.estFit(input) && !self.TitanFit) importScripts('/js/core/fit.js?v=1');
    self.postMessage(self.TitanActivityFile.lire(input, { maxChars: self.TitanGpx.WEB_MAX_CHARS, trace }));
};
