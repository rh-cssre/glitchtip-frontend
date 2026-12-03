import { DownReason } from "./uptime.interfaces";

export const reasonTextConversions: Record<DownReason, string> = {
  [DownReason.UNKNOWN]: $localize`Unknown error`,
  [DownReason.TIMEOUT]: $localize`Timeout`,
  [DownReason.STATUS]: $localize`Wrong status code`,
  [DownReason.BODY]: $localize`Expected response not found`,
  [DownReason.SSL]: $localize`SSL error`,
  [DownReason.NETWORK]: $localize`Network error`,
};

export function reasonText(reason: DownReason | null) {
  return (
    (reason !== null && reasonTextConversions[reason]) ||
    reasonTextConversions[DownReason.UNKNOWN]
  );
}
