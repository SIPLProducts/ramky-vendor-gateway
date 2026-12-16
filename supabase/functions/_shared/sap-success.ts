function collectMessages(value: any, output: any[] = []): any[] {
  if (Array.isArray(value)) {
    for (const item of value) collectMessages(item, output);
  } else if (value && typeof value === "object") {
    if ("MSGTYP" in value || "MSGTYPE" in value || "TYPE" in value || "MESSAGE" in value || "MSG_TEXT" in value) output.push(value);
    for (const key of ["MESSAGES", "MESSAGE_ROWS", "RETURN", "ET_RETURN", "MSG", "DATA", "data", "result", "sapResponse"]) {
      if (value[key] !== undefined) collectMessages(value[key], output);
    }
  }
  return output;
}

/** Empty responses and transport-only acceptance are never success. */
export function assertExplicitSapSuccess(response: any, operation: string): void {
  const messages = collectMessages(response);
  if (messages.length) {
    const failed = messages.find((message) => {
      const type = String(message.MSGTYP ?? message.MSGTYPE ?? message.TYPE ?? message.type ?? "").toUpperCase();
      return type !== "S";
    });
    if (failed) throw new Error(`${operation} failed: ${failed.MSG_TEXT ?? failed.MESSAGE ?? failed.message ?? "SAP returned an unsuccessful message."}`);
    return;
  }
  if (response?.success === true || response?.ok === true || response?.SUCCESS === true) return;
  throw new Error(`${operation} returned no explicit all-success SAP confirmation.`);
}
