import { Event } from "eqty-core";
import { Box, Card, CardContent, Link } from "@/components/ui";
import AntSwitch from "./AntSwitch";
import { useState } from "react";
import { CircleX as Cancel, CircleCheck as CheckCircle } from "lucide-react";
import shortId from "@/utils/shortId";
import { useChainId } from "wagmi";
import { useExplorerUrl } from "@/hooks/useExplorerUrl";
import { cva } from "class-variance-authority";
import { cn } from "@/utils/cn";

interface EventCardProps {
  event: Event;
  anchorTx: string | undefined;
  anchorBlock?: number;
  anchorLookupComplete?: boolean;
  verified: boolean;
  isFirst: boolean;
}

enum DataView {
  BASE64,
  JSON,
}

const railBlock = cva(
  "hidden w-[calc(45%-58px)] truncate border border-separator z-1 bg-surface px-4 py-2 text-xs dark:border-separator dark:bg-surface md:block",
  {
    variants: {
      edge: {
        top: "self-end rounded-t-lg mb-[-2px] border-b-0",
        bottom: "self-start rounded-b-lg shadow-sm mt-[-2px] border-t-0",
      },
    },
  }
);

export default function EventCard(props: EventCardProps) {
  const [dataView, setDataView] = useState<DataView>(
    props.event.mediaType === "application/json" ? DataView.JSON : DataView.BASE64
  );
  const { event, anchorTx, verified } = props;
  const chainId = useChainId();
  const txUrl = useExplorerUrl(chainId, anchorTx ? `tx/${anchorTx}` : "");

  return (
    <Box className="flex flex-col">
      {!props.isFirst && (
        <div className={cn(railBlock({ edge: "top" }))}>
          <strong>Previous: </strong> {shortId(event.previous?.hex ?? "", 30)}
        </div>
      )}
      <Card key={event.hash.base58} className={cn("mb-3 overflow-x-scroll rounded-br-lg rounded-tl-lg border border-separator shadow-sm dark:border-separator dark:bg-surface md:mb-0")}>
        <CardContent className="space-y-2 p-4 pb-0 text-xs text-foreground dark:text-foreground">
          <div>
            <strong>Timestamp: </strong>
            {event.timestamp ? new Date(event.timestamp).toString() : ""}
          </div>
          <div className="truncate">
            <strong>Signed by:</strong> {event.signerAddress ?? ""}
          </div>
          <div className="truncate">
            <strong>Signature:</strong> {event.signature?.hex ?? ""}
          </div>
          <div className="mt-2">
            <strong>Anchor tx: </strong>
            {anchorTx ? (
              <>
                <Link
                  href={txUrl ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-primary"
                >
                  {shortId(anchorTx, 10)}
                </Link>
                {verified ? (
                  <CheckCircle aria-label="Anchor matches" className="ml-1 inline-block h-4 w-4 align-middle text-emerald-600" />
                ) : (
                  <Cancel aria-label="Anchor value mismatch" className="ml-1 inline-block h-4 w-4 align-middle text-red-600" />
                )}
                {props.anchorBlock !== undefined && (
                  <span className="ml-2">Block {props.anchorBlock}</span>
                )}
              </>
            ) : (
              <span className="text-muted dark:text-muted">
                {props.anchorLookupComplete ? "No indexed anchor" : "Not anchored"}
              </span>
            )}
          </div>
          <div className="mt-2">
            <strong>Media type:</strong> {event.mediaType}
          </div>
          <div>
            <strong>Data: </strong>
            <span className="mr-1">base64</span>
            <AntSwitch
              disabled={event.mediaType !== "application/json"}
              checked={dataView === DataView.JSON}
              onChange={(_, checked) => setDataView(checked ? DataView.JSON : DataView.BASE64)}
              className="inline-flex align-middle"
            />
            <span className="ml-1">JSON</span>
            {dataView === DataView.BASE64 && (
              <pre className="base64 mb-0">{event.data.base64}</pre>
            )}
            {dataView === DataView.JSON && (
              <pre className={cn("mt-2 mb-0 overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-surface-secondary p-3 text-[11px] leading-5 text-foreground dark:bg-slate-950 dark:text-foreground")}>
                {JSON.stringify(event.parsedData ? event.parsedData : event.data, null, 2)}
              </pre>
            )}
          </div>
          <Box className="truncate pt-2 md:hidden">
            <strong>Hash:</strong> {shortId(event.hash.hex, 30)}
          </Box>
        </CardContent>
      </Card>
      <div className={cn(railBlock({ edge: "bottom" }))}>
        <strong>Hash:</strong> {shortId(event.hash.hex, 30)}
      </div>
    </Box>
  );
}
