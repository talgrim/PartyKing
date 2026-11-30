import useSWR from 'swr';
import { siteApi } from './siteApi';

export const siteSettingsKey = 'site-settings';

/** The settings of the whole site (what a game inherits); undefined until the first answer is in. */
export const useSiteSettings = () =>
  useSWR(siteSettingsKey, siteApi.getSettings, { revalidateOnFocus: false });
