(() => {
  function requestFile(request) {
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
        else reject(new Error('Asset unavailable: ' + request.path));
      };
      window.parent.postMessage(request, '*', [port2]);
    });
  }

  Object.defineProperty(window, 'assets', {
    value: Object.freeze({
      read(path) {
        return requestFile({ type: 'read_asset', path });
      },
      readConsumed(source, kind, path) {
        return requestFile({ type: 'read_consumed_file', source, kind, path });
      },
    }),
  });
})();
