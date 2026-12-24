import { signal } from '@preact/signals';
/** Changes with the hour so a long-lived tab still follows the day. */
export const clockHour = signal(new Date().getHours());
