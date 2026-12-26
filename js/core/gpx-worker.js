/* Read a watch file (GPX, TCX, FIT) locally without occupying the page thread. The FIT reader is only loaded for a FIT file. */
importScripts('/js/core/gpx.js?v=300.2');
importScripts('/js/core/activity-file.js?v=1');

self.onmessage = ({ data }) => {
    const input = typeof data === 'string' ? data : new Uint8Array(data);
    if (typeof input !== 'string' && self.TitanActivityFile.estFit(input) && !self.TitanFit) importScripts('/js/core/fit.js?v=1');
    self.postMessage(self.TitanActivityFile.lire(input, { maxChars: self.TitanGpx.WEB_MAX_CHARS }));
};
