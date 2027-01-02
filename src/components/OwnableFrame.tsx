import allInlineModule from 'all-inline';
import type { PackageAssetIO } from '@ownables/core';
import React, { RefObject, useLayoutEffect, useRef } from 'react';
import { useService } from '@/hooks/useService';
import widgetAssets from '@/assets/widget-assets.js?raw';

type AllInline = (
  doc: Document,
  resolver: (filename: string, encoding: 'data-uri' | 'text') => Promise<string>
) => Promise<void>;

type WidgetPackageAssets = PackageAssetIO & {
  getAssetAsDataUri(cid: string, name: string): Promise<string>;
};

const allInline =
  typeof allInlineModule === 'function'
    ? allInlineModule
    : (allInlineModule as { default: AllInline }).default;

async function generateWidgetHTML(
  packageService: WidgetPackageAssets,
  packageCid: string
): Promise<string> {
  const html = await packageService.getAssetAsText(packageCid, 'index.html');
  const doc = new DOMParser().parseFromString(html, 'text/html');

  await allInline(
    doc,
    async (filename: string, encoding: 'data-uri' | 'text') => {
      filename = filename.replace(/^.\//, '');
      return encoding === 'data-uri'
        ? packageService.getAssetAsDataUri(packageCid, filename)
        : packageService.getAssetAsText(packageCid, filename);
    }
  );

  const assetBridge = doc.createElement('script');
  assetBridge.textContent = widgetAssets;
  doc.head.prepend(assetBridge);
  return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
}

export interface OwnableFrameProps {
  id: string;                 // stable per ownable
  packageCid: string;         // read only at mount
  isDynamic: boolean;         // read only at mount
  iframeRef: RefObject<HTMLIFrameElement | null>;
  onLoad: () => void;         // can be stable or not, does not trigger re-render
}

function OwnableFrameInner(props: OwnableFrameProps) {
  const packages = useService('packages');
  const ownables = useService('ownables');

  // Freeze initial values so later prop changes are ignored
  const init = useRef({
    packageCid: props.packageCid,
  });

  // Set srcdoc exactly once on mount
  useLayoutEffect(() => {
    const iframe = props.iframeRef.current;
    if (!packages || !iframe) return;
    let cancelled = false;
    const { packageCid } = init.current;
    const readAsset = async (event: MessageEvent) => {
      const port = event.ports[0];
      if (event.source !== iframe.contentWindow || !port ||
          !['read_asset', 'read_consumed_file'].includes(event.data?.type)) return;
      const path = event.data.path;
      try {
        if (typeof path !== 'string' || path.length > 512 ||
            path.split('/').some(part => !part || part === '.' || part === '..')) {
          port.postMessage(null);
          return;
        }
        let data;
        if (event.data.type === 'read_consumed_file') {
          const { source, kind } = event.data;
          if (!ownables || typeof source !== 'string' || source.length > 256 ||
              (kind !== 'assets' && kind !== 'attachments')) {
            port.postMessage(null);
            return;
          }
          const bytes = await ownables.readConsumedFile(props.id, source, kind, path);
          data = bytes && Uint8Array.from(bytes).buffer;
        } else {
          data = await packages.getAsset(packageCid, path, (reader, blob) => reader.readAsArrayBuffer(blob));
        }
        if (data instanceof ArrayBuffer) port.postMessage(data, [data]);
        else port.postMessage(null);
      } catch {
        port.postMessage(null);
      } finally {
        port.close();
      }
    };
    window.addEventListener('message', readAsset);
    (async () => {
      const html = await generateWidgetHTML(packages, packageCid);
      if (!cancelled) iframe.srcdoc = html;
    })();
    return () => {
      cancelled = true;
      window.removeEventListener('message', readAsset);
    };
    // empty deps, intentional one-time init
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packages, ownables]);

  return (
    <iframe
      id={props.id}
      title={`Ownable ${props.id}`}
      aria-label="Ownable widget"
      ref={props.iframeRef}
      sandbox="allow-scripts"
      onLoad={props.onLoad}
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        border: 'none',
      }}
    />
  );
}

// Never re-render after first mount for a given id.
// If you need a fresh frame, change the React key or the id.
const OwnableFrame = React.memo(OwnableFrameInner, (prev, next) => prev.id === next.id);

export default OwnableFrame;
