import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFlags: Record<string, { enabled: boolean; value: unknown }> = {
  show_demo_button: { enabled: false, value: 'control' },
  parkour_physics_variant: { enabled: true, value: 'secret_coyote' },
  max_platforms_allowed: { enabled: true, value: 4 },
  window_fling_force: { enabled: true, value: 0.45 },
  hazard_lasers_enabled: { enabled: true, value: true },
};

const mockClient = {
  loadingState: { source: 'SERVER', error: null },
  init: vi.fn(async () => {}),
  identify: vi.fn(async () => {}),
  getFlags: vi.fn(async () => {}),
  getAllFlags: () => mockFlags,
  hasFeature: (key: string) => Boolean(mockFlags[key]?.enabled),
  getValue: (key: string) => mockFlags[key]?.value ?? null,
  getExperimentFlag: (key: string) =>
    mockFlags[key] ? { enabled: mockFlags[key].enabled, value: mockFlags[key].value } : null,
  trackEvent: vi.fn(() => {}),
  flushEvents: vi.fn(async () => {}),
  stopListening: vi.fn(() => {}),
  close: vi.fn(async () => {}),
};

vi.mock('@flagsmith/flagsmith', () => ({
  default: mockClient,
  createFlagsmithInstance: () => mockClient,
}));

describe('Flagsmith Track 01 Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('uses DQBHRkhsB7vqL4yxGwmzyN default key, evaluates show_demo_button live, and reads variant/knobs', async () => {
    const { flagsmithService } = await import('../src/game/flagsmith');
    await flagsmithService.setDisabledForTest(false);
    await flagsmithService.init();

    const st = flagsmithService.getState();
    expect(mockClient.init).toHaveBeenCalledWith(
      expect.objectContaining({
        environmentID: 'DQBHRkhsB7vqL4yxGwmzyN',
        enableAnalytics: true,
        enableEvents: true,
      }),
    );
    expect(st.connectedToServer).toBe(true);
    expect(st.showDemoButton).toBe(false);
    expect(st.physicsVariant).toBe('secret_coyote');
    expect(st.maxPlatformsAllowed).toBe(4);
    expect(st.hazardLasersEnabled).toBe(true);
  });

  it('reveals cohort ONLY after 1-5 rating submission, matches 115ms copy, and stops emitting events when disabled', async () => {
    const { flagsmithService, VARIANT_DETAILS } = await import('../src/game/flagsmith');
    expect(VARIANT_DETAILS.secret_coyote.shortTag).toBe('ASSIST 115MS');
    expect(VARIANT_DETAILS.secret_coyote.mechanics.join(' ')).toContain('115ms coyote');

    await flagsmithService.setDisabledForTest(false);
    await flagsmithService.resetPlayerIdentity();

    expect(flagsmithService.getState().cohortRevealed).toBe(false);
    await flagsmithService.trackFairnessRating({
      levelId: '1-1',
      rating: 5,
      deaths: 0,
      timeMs: 4200,
    });
    expect(mockClient.trackEvent).toHaveBeenCalledWith(
      'fairness_rating',
      expect.objectContaining({ value: 5 }),
    );
    expect(mockClient.flushEvents).toHaveBeenCalled();
    expect(flagsmithService.getState().cohortRevealed).toBe(true);

    vi.clearAllMocks();
    await flagsmithService.setDisabledForTest(true);
    const disabled = flagsmithService.getState();
    expect(disabled.connectedToServer).toBe(false);
    expect(disabled.maxPlatformsAllowed).toBe(2);
    expect(disabled.windowFlingForce).toBe(0);
    expect(disabled.hazardLasersEnabled).toBe(false);

    // Disabled / offline test mode must NEVER send polluted experiment events
    flagsmithService.trackCourseClear({
      levelId: '1-1',
      timeMs: 3000,
      deaths: 0,
      coins: 5,
      totalCoins: 5,
      windowMode: 'simulated',
    });
    expect(mockClient.trackEvent).not.toHaveBeenCalled();

    await flagsmithService.setDisabledForTest(false);
  });
});
