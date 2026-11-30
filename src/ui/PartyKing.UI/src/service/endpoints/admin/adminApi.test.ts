import { axios } from '@/service/request';
import { adminApi } from './adminApi';

vi.mock('@/service/request', () => ({ axios: { delete: vi.fn(), get: vi.fn(), put: vi.fn() } }));

describe('adminApi', () => {
  it('cancels the deletion a guest asked for, with the cookies', async () => {
    vi.mocked(axios.delete).mockResolvedValue(undefined);

    await adminApi.cancelSessionDeletion('session-1');

    expect(axios.delete).toHaveBeenCalledWith('/admin/sessions/session-1/deletion-request', {
      withCredentials: true,
    });
  });

  it('reads and changes the site settings, with the cookies', async () => {
    vi.mocked(axios.get).mockResolvedValue({ plotWindowTimeoutSeconds: 60 });
    vi.mocked(axios.put).mockResolvedValue({ plotWindowTimeoutSeconds: 0 });

    expect(await adminApi.getSettings()).toEqual({ plotWindowTimeoutSeconds: 60 });
    await adminApi.changeSettings({ plotWindowTimeoutSeconds: 0 });

    expect(axios.get).toHaveBeenCalledWith('/admin/settings', { withCredentials: true });
    expect(axios.put).toHaveBeenCalledWith('/admin/settings', { plotWindowTimeoutSeconds: 0 }, { withCredentials: true });
  });
});
