import type { Lang } from './types';

/** What the parent reads for each API error code. */
const ERROR_TEXT: Record<string, [string, string]> = {
  OFFLINE: ['Серверот не е достапен. Проверете дали API-то е вклучено и обидете се повторно.', 'The server cannot be reached. Check that the API is running and try again.'],
  BAD_CREDENTIALS: ['Погрешна е-пошта или лозинка.', 'Wrong email or password.'],
  EMAIL_TAKEN: ['Веќе постои сметка со оваа е-пошта. Најавете се.', 'An account with this email already exists. Log in instead.'],
  VALIDATION: ['Проверете ги внесените податоци.', 'Check the information you entered.'],
  WRONG_PASSWORD: ['Сегашната лозинка не е точна.', 'The current password is not correct.'],
  RESET_INVALID: ['Врската е истечена или веќе искористена. Побарајте нова.', 'This link has expired or was already used. Request a new one.'],
  DEMO_ACCOUNT: ['Ова не е достапно во заедничката демо сметка. Регистрирајте своја сметка.', 'This is not available in the shared demo account. Register your own account.'],
  DEMO_UNAVAILABLE: ['Демо сметката не е подготвена. Извршете npm run setup.', 'The demo account is not set up. Run npm run setup.'],
  NO_DEVICE: ['Прво додадете демо чевел во „Уреди“.', 'Add a demo shoe in Device Management first.'],
  HARDWARE_PAIRED: ['Ова дете има поврзан вистински уред. Симулација не е дозволена за да не се измешаат податоците.', 'This child has real hardware paired. Simulation is blocked so the data cannot mix.'],
  NO_SIMULATION: ['Нема активна симулација. Започнете нова.', 'No simulation is active. Start a new one.'],
  PULSE_LIMITS_UNSET: ['Прво поставете граници за пулс во „Профил на дете“.', 'Set pulse limits in Child Profile first.'],
  PULSE_RANGE: ['Долната граница за пулс мора да е помала од горната.', 'The lower pulse limit must be below the upper one.'],
  PAIRING_FAILED: ['Серискиот број или кодот не се точни, или уредот е веќе поврзан.', 'The serial number or code is wrong, or the device is already paired.'],
  ALREADY_PAIRED: ['Детето веќе има поврзан уред. Прво отстранете го.', 'This child already has a device. Remove it first.'],
  MAP_SERVICE_DOWN: ['Услугата за мапи моментално не одговара. Обидете се повторно, или користете готово сценарио.', 'The map service is not responding. Try again, or use a built-in scenario.'],
  NO_ROUTE: ['Нема пешачка рута меѓу овие две точки.', 'There is no walking route between these two points.'],
  ROUTE_TOO_LONG: ['Рутата е подолга од 60 km. Изберете поблиски точки.', 'The route is longer than 60 km. Choose closer points.'],
  AREA_TOO_LARGE: ['Зумирајте поблиску за да се прикажат места.', 'Zoom in to show places.'],
  RATE_LIMITED: ['Премногу обиди. Почекајте малку.', 'Too many attempts. Wait a moment.'],
  SERIAL_TAKEN: ['Уред со овој сериски број веќе постои.', 'A device with this serial number already exists.'],
  DEVICE_IN_USE: ['Уредот е поврзан со дете. Само родителот може да го ослободи.', 'The device is paired with a child. Only the parent can release it.'],
  TOO_MANY: ['Го достигнавте максималниот број.', 'You have reached the maximum number.'],
  ADMIN_WEB: ['Администраторскиот панел е достапен само на веб-страницата.', 'The admin panel is only available on the website.'],
  FORBIDDEN: ['Немате дозвола за ова.', 'You do not have permission for this.'],
  NOT_FOUND: ['Записот не е пронајден.', 'The record was not found.'],
};
export function errorMessage(code: string | null, lang: Lang) {
  const pair = (code && ERROR_TEXT[code]) || ['Нешто тргна наопаку. Обидете се повторно.', 'Something went wrong. Try again.'];
  return pair[lang === 'mk' ? 0 : 1];
}
