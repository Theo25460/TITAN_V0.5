/* Read a watch file (GPX, TCX, FIT) locally without occupying the page thread. The FIT reader is only loaded for a FIT file. */
importScripts('/js/core/gpx.js?v=300.2');
importScripts('/js/core/activity-file.js?v=1');

self.onmessage = ({ data }) => {
    const bytes = new Uint8Array(data);
    if (self.TitanActivityFile.estFit(bytes) && !self.TitanFit) importScripts('/js/core/fit.js?v=1');
    self.postMessage(self.TitanActivityFile.lire(bytes, { maxChars: self.TitanGpx.WEB_MAX_CHARS }));
};
