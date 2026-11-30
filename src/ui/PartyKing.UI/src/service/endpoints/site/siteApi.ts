import { axios } from '@/service/request';
import { SiteSettingsDto } from './types';

// The axios response interceptor unwraps `response.data`, so these resolve to the payload itself.
const unwrap = <T>(promise: Promise<unknown>) => promise as Promise<T>;

export const siteApi = {
  /** The settings of the whole site; public. */
  getSettings: () => unwrap<SiteSettingsDto>(axios.get('/site/settings')),
};
