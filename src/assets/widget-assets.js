Object.defineProperty(window, 'assets', {
  value: Object.freeze({
    read(path) {
      return new Promise((resolve, reject) => {
        const { port1, port2 } = new MessageChannel();
        const timeout = setTimeout(() => {
          port1.close();
          reject(new Error('The wallet did not respond to the asset request'));
        }, 15_000);
        port1.onmessage = ({ data }) => {
          clearTimeout(timeout);
          port1.close();
          if (data instanceof ArrayBuffer) resolve(data);
          else reject(new Error('Asset unavailable: ' + path));
        };
        window.parent.postMessage({ type: 'read_asset', path }, '*', [port2]);
      });
    },
  }),
});
