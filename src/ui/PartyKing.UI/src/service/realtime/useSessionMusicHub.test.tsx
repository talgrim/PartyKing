import { act, renderHook } from '@testing-library/react';
import { mutate } from 'swr';
import { useSessionMusicHub } from '@/service/realtime/useSessionMusicHub';
import {
  MUSIC_QUEUE_HUB_TOPICS,
  RESISTANCE_HUB_TOPICS,
  RESISTANCE_JOIN_HUB_TOPICS,
  RESISTANCE_TV_HUB_TOPICS,
  resistancePresenceKey,
  resistanceKey,
  resistanceClaimableSeatsKey,
  resistanceLobbyKey,
  resistanceSummaryKey,
  resistanceGameMasterKey,
  SESSION_HUB_TOPICS,
  SessionHubTopic,
} from '@/service/realtime/sessionMusicEvents';

vi.mock('swr', () => ({ mutate: vi.fn() }));

type Handler = (...args: unknown[]) => void;

const hub = vi.hoisted(() => ({
  urls: [] as string[],
  handlers: new Map<string, Handler>(),
  reconnected: undefined as Handler | undefined,
}));

vi.mock('@microsoft/signalr', () => {
  class HubConnectionBuilder {
    withUrl(url: string) {
      hub.urls.push(url);
      return this;
    }
    withAutomaticReconnect() {
      return this;
    }
    configureLogging() {
      return this;
    }
    build() {
      return {
        state: 'Connected',
        on: (name: string, handler: Handler) => hub.handlers.set(name, handler),
        onreconnecting: vi.fn(),
        onclose: vi.fn(),
        onreconnected: (handler: Handler) => {
          hub.reconnected = handler;
        },
        start: vi.fn().mockResolvedValue(undefined),
        stop: vi.fn().mockResolvedValue(undefined),
      };
    }
  }
  return {
    HubConnectionBuilder,
    HubConnectionState: { Disconnected: 'Disconnected', Connected: 'Connected' },
    LogLevel: { Warning: 'Warning' },
  };
});

const SESSION = 'session-1';
const mutated = () => vi.mocked(mutate).mock.calls.map(([key]) => key);

/** Mounts the hook and lets the connection start; the pushes are then sent through `hub.handlers`. */
const mountHub = async (topics?: readonly SessionHubTopic[], options?: { presence?: boolean }) => {
  const rendered = renderHook(() => useSessionMusicHub(SESSION, true, undefined, topics, options));
  await act(async () => {});
  return rendered;
};

const push = (name: string, ...args: unknown[]) => {
  act(() => hub.handlers.get(name)!(...args));
};

const wait = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

describe('useSessionMusicHub, Resistance pushes', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(mutate).mockClear();
    hub.urls.length = 0;
    hub.handlers.clear();
    hub.reconnected = undefined;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('refetches only the game, the summary and the game master on ResistanceChanged', async () => {
    await mountHub(RESISTANCE_HUB_TOPICS);

    push('ResistanceChanged');
    await wait(1000);

    expect(mutated()).toEqual([resistanceKey(SESSION), resistanceSummaryKey(SESSION), resistanceGameMasterKey(SESSION)]);
  });

  it('shows an action within a third of a second', async () => {
    await mountHub(RESISTANCE_HUB_TOPICS);

    push('ResistanceChanged');
    await wait(350);

    expect(mutated()).toEqual([resistanceKey(SESSION), resistanceSummaryKey(SESSION), resistanceGameMasterKey(SESSION)]);
  });

  it('refetches only the lobby on ResistanceLobbyChanged', async () => {
    await mountHub(RESISTANCE_HUB_TOPICS);

    push('ResistanceLobbyChanged');
    await wait(1000);

    expect(mutated()).toEqual([resistanceLobbyKey(SESSION), resistanceClaimableSeatsKey(SESSION)]);
  });

  it('turns ResistanceOpened and ResistanceLobbyChanged of one opening into one lobby fetch', async () => {
    await mountHub(RESISTANCE_HUB_TOPICS);

    push('ResistanceOpened');
    push('ResistanceChanged');
    push('ResistanceLobbyChanged');
    await wait(1000);

    expect(mutated().filter((key) => (key as string[])[0] === 'resistance-lobby')).toHaveLength(1);
    expect(mutated().filter((key) => (key as string[])[0] === 'resistance')).toHaveLength(1);
  });

  it('turns a burst of actions into one game, summary and game master fetch and no lobby fetch', async () => {
    await mountHub(RESISTANCE_HUB_TOPICS);

    for (let i = 0; i < 5; i++) {
      push('ResistanceChanged');
    }
    await wait(1000);

    expect(mutated()).toEqual([resistanceKey(SESSION), resistanceSummaryKey(SESSION), resistanceGameMasterKey(SESSION)]);
  });

  it('fetches the lobby within a moment, not at the pace of the game', async () => {
    await mountHub(RESISTANCE_HUB_TOPICS);

    push('ResistanceLobbyChanged');
    await wait(300);

    expect(mutated()).toEqual([resistanceLobbyKey(SESSION), resistanceClaimableSeatsKey(SESSION)]);
  });

  it('asks the server for the topics it was given', async () => {
    await mountHub(MUSIC_QUEUE_HUB_TOPICS);

    expect(hub.urls[0]).toContain('topics=music,slideshow,ringo,resistanceLobby');
    expect(hub.urls[0]).not.toMatch(/resistance(,|$)/);
  });

  it('asks for every topic by default', async () => {
    await mountHub();

    expect(hub.urls[0]).toContain(`topics=${SESSION_HUB_TOPICS.join(',')}`);
  });

  it('fetches again after a reconnect only what its topics feed (the lobby page)', async () => {
    await mountHub(RESISTANCE_JOIN_HUB_TOPICS);

    act(() => hub.reconnected!());

    expect(mutated()).toEqual([resistanceLobbyKey(SESSION), resistanceClaimableSeatsKey(SESSION)]);
  });

  it('fetches the game and the lobby again after a reconnect of the board', async () => {
    await mountHub(RESISTANCE_HUB_TOPICS);

    act(() => hub.reconnected!());

    expect(mutated()).toEqual([
      resistanceKey(SESSION),
      resistanceSummaryKey(SESSION),
      resistanceGameMasterKey(SESSION),
      resistanceLobbyKey(SESSION),
      resistanceClaimableSeatsKey(SESSION),
    ]);
  });

  it('leaves a pending fetch undone when the page goes away', async () => {
    const { unmount } = await mountHub(RESISTANCE_HUB_TOPICS);

    push('ResistanceChanged');
    push('ResistanceLobbyChanged');
    unmount();
    await wait(1000);

    expect(mutated()).toEqual([]);
  });

  it('asks for the presence topic only when it is the TV view', async () => {
    await mountHub(RESISTANCE_TV_HUB_TOPICS);
    await mountHub(RESISTANCE_HUB_TOPICS);

    expect(hub.urls[0]).toContain('topics=resistance,resistanceLobby,resistancePresence');
    expect(hub.urls[1]).not.toContain('resistancePresence');
  });

  it('announces a player page as presence, and a connection without the option as nothing', async () => {
    await mountHub(RESISTANCE_HUB_TOPICS, { presence: true });
    await mountHub(RESISTANCE_TV_HUB_TOPICS);

    expect(hub.urls[0]).toContain('&presence=1');
    expect(hub.urls[1]).not.toContain('presence=1');
  });

  it('puts the pushed list of online players into the cache without a fetch', async () => {
    await mountHub(RESISTANCE_TV_HUB_TOPICS);

    const presence = { onlinePlayerIds: ['p1', 'p2'] };
    push('ResistancePresenceChanged', presence);

    expect(mutate).toHaveBeenCalledWith(resistancePresenceKey(SESSION), presence, { revalidate: false });
  });

  it('fetches who is online again after a reconnect of the TV view only', async () => {
    await mountHub(RESISTANCE_TV_HUB_TOPICS);

    act(() => hub.reconnected!());

    expect(mutated()).toContainEqual(resistancePresenceKey(SESSION));
  });
});
