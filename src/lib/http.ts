import { isTauri } from "./native";

/** Аналог HttpClient из Helper.CreateHttpClient: POST JSON, таймаут 100 с, Accept-Language текущей культуры. */
export async function postJson(url: string, body: string): Promise<{ status: number; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 100_000);
  try {
    const doFetch: typeof fetch = isTauri ? (await import("@tauri-apps/plugin-http")).fetch : window.fetch.bind(window);
    const res = await doFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8", "Accept-Language": "ru-RU" },
      body,
      signal: controller.signal,
    });
    return { status: res.status, text: await res.text() };
  } catch (e) {
    if (controller.signal.aborted) throw new Error("Превышено время ожидания ответа сервиса");
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Не удалось подключиться к сервису ${new URL(url).host}: ${msg}`);
  } finally {
    clearTimeout(timer);
  }
}
