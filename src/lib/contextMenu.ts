/**
 * Системное контекстное меню WebView («Перезагрузить», «Проверить элемент») не должно появляться, как в WinForms.
 * Оно ещё и ломало вход в сервисное меню: ПКМ по «Получить состояние сервиса» открывала системное меню,
 * кнопка получала MouseLeave и счётчик нажатий сбрасывался.
 *
 * Оставляем системное меню только в полях ввода (Вырезать/Копировать/Вставить, как у TextBox)
 * и в dev-режиме по Shift+ПКМ — для инспектора. Собственные меню (ContextMenuStrip → UI SDK Menu) работают как раньше.
 */
export function suppressNativeContextMenu() {
  document.addEventListener("contextmenu", (e) => {
    if (e.defaultPrevented) return; // меню UI SDK уже обработало событие
    const t = e.target as HTMLElement | null;
    if (t?.closest("input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable=true]")) return;
    if (import.meta.env.DEV && e.shiftKey) return;
    e.preventDefault();
  });
}
