/**
 * Why a system reading's program gave no answer, such as `timed out at its
 * 20000 ms limit`, from the fields Node's `execFile` puts on its error.
 * The readings set their limit as an `AbortSignal.timeout`, which ends the
 * program with an ABORT_ERR, not with the `killed` flag of execFile's own
 * `timeout`; any abort there is the limit.
 * Its stderr is never read in: it may name other programs' paths, which the
 * app does not keep (`folderHolders`).
 */
export function execFailure(caught: unknown, timeoutMs: number, elapsedMs: number): string {
  const failed = (caught ?? {}) as { code?: unknown; signal?: unknown };
  // i18n-exempt: printed by a test run of this repository's own, never shown in the app
  const after = `after ${Math.round(elapsedMs)} ms`;
  // i18n-exempt: printed by a test run of this repository's own, never shown in the app
  return failed.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER"
    ? `listed past its output limit ${after}`
    : failed.code === "ABORT_ERR"
      ? `timed out at its ${timeoutMs} ms limit`
      : typeof failed.code === "string"
        ? `could not start (${failed.code})`
        : typeof failed.signal === "string"
          ? `ended by ${failed.signal} ${after}`
          : typeof failed.code === "number"
            ? `exited ${failed.code} ${after}`
            : `failed ${after}`;
}
