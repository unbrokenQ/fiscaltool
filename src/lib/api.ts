import type { J } from "./json";
import type { FiscalRoute } from "./fiscalRoutes";
import { postJson } from "./http";
import { progress } from "@/ui/host";
import { showError } from "@/ui/window";
import { devlog } from "./devlog";

export { fiscalRoutes, type FiscalRoute } from "./fiscalRoutes";

let serverUrl = "";
let token: string | null = null;
let isExecuting = false;
let fmNumberProvider: () => string = () => "";

export interface RequestOptions {
  showError?: boolean;
  throwError?: boolean;
  isBackground?: boolean;
  doNotUseFmNumber?: boolean;
}

export const RequestHelper = {
  get serverUrl() { return serverUrl; },
  init(url: string) { serverUrl = url; },
  setAuthToken(t: string | null) { token = t; },
  /** MainForm.Instance.FmNumber — выбранный ФМ на вкладке «Сервис» ("" = по умолчанию). */
  setFmNumberProvider(p: () => string) { fmNumberProvider = p; },
  terminate() { token = null; },
};

/**
 * Порт RequestHelper.MakeRequest. Возвращает ответ или null; ошибки показывает окном «Ошибка»,
 * пока не задан throwError/isBackground. Пока выполняется запрос, следующие возвращают null.
 */
export async function makeRequest(command: FiscalRoute, request: J | null = null, opts: RequestOptions = {}): Promise<J | null> {
  const { showError: show = true, throwError = false, isBackground = false, doNotUseFmNumber = false } = opts;
  try {
    if (isExecuting) { devlog.dropped(command); return null; }
    isExecuting = true;
    if (!isBackground) progress.show();
    try {
      const req: J = request ? { ...request } : {};
      if (token != null) req["_authToken"] = token;
      const fmNumber = fmNumberProvider();
      if (fmNumber && !doNotUseFmNumber && !("fmNumber" in req) && !("registrationNumber" in req)) req["fmNumber"] = fmNumber;

      const url = serverUrl.replace(/\/+$/, "") + "/fiscal/" + command;
      const trace = devlog.request(command, req);
      let res: { status: number; text: string };
      try { res = await postJson(url, JSON.stringify(req)); }
      catch (e) { trace.fail(e); throw e; }
      if (res.status !== 200) trace.fail(new Error(`HTTP ${res.status}`));
      if (res.status === 200) {
        let result: J;
        try { result = JSON.parse(res.text); }
        catch { trace.fail(new Error("невалидный JSON: " + res.text.slice(0, 200))); throw new Error("Некорректный ответ сервиса"); }
        trace.ok(result);
        if (Number(result.status) !== 0) {
          if (show) throw new Error(String(result.errorMessage ?? ""));
          return isBackground ? result : null;
        }
        return result;
      }
      throw new Error("Ошибка связи " + res.status);
    } finally {
      if (!isBackground) progress.hide();
      isExecuting = false;
    }
  } catch (e) {
    if (throwError || isBackground) throw e;
    await showError(e);
    return null;
  }
}
