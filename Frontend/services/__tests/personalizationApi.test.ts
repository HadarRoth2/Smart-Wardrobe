import {
  logOutfitWear,
  logSingleItemWear,
  getRecentWearLogs,
  getUserStyleProfiles,
} from '../personalizationApi';
import { apiClient } from '../apiClient';

jest.mock('../apiClient', () => ({
  apiClient: jest.fn(),
}));

describe('Personalization API Client (EPIC-3 Sub-Task 3.1)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('logOutfitWear sends correct POST payload and parses response', async () => {
    const mockResponseData = {
      status: 'success',
      logged_items_count: 3,
      logs: [
        {
          id: 'log-1',
          user_id: 'user-123',
          clothing_item_id: 'item-top',
          outfit_id: 'outfit-abc',
          worn_at: '2026-08-30T15:00:00Z',
          created_at: '2026-08-30T15:00:00Z',
        },
        {
          id: 'log-2',
          user_id: 'user-123',
          clothing_item_id: 'item-bot',
          outfit_id: 'outfit-abc',
          worn_at: '2026-08-30T15:00:00Z',
          created_at: '2026-08-30T15:00:00Z',
        },
        {
          id: 'log-3',
          user_id: 'user-123',
          clothing_item_id: 'item-sho',
          outfit_id: 'outfit-abc',
          worn_at: '2026-08-30T15:00:00Z',
          created_at: '2026-08-30T15:00:00Z',
        },
      ],
    };

    (apiClient as jest.Mock).mockResolvedValue({
      ok: true,
      status: 201,
      json: jest.fn().mockResolvedValue(mockResponseData),
    });

    const itemIds = ['item-top', 'item-bot', 'item-sho'];
    const result = await logOutfitWear(itemIds, 'outfit-abc', 'streetwear');

    expect(apiClient).toHaveBeenCalledWith('/api/personalization/wear-logs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        clothing_item_ids: itemIds,
        outfit_id: 'outfit-abc',
        style_category: 'streetwear',
      }),
    });

    expect(result.status).toBe('success');
    expect(result.logged_items_count).toBe(3);
    expect(result.logs.length).toBe(3);
  });

  it('logSingleItemWear sends single item payload to wear-logs endpoint', async () => {
    const mockResponseData = {
      status: 'success',
      logged_items_count: 1,
      logs: [
        {
          id: 'log-single',
          user_id: 'user-123',
          clothing_item_id: 'item-single-1',
          outfit_id: null,
          worn_at: '2026-08-30T15:30:00Z',
          created_at: '2026-08-30T15:30:00Z',
        },
      ],
    };

    (apiClient as jest.Mock).mockResolvedValue({
      ok: true,
      status: 201,
      json: jest.fn().mockResolvedValue(mockResponseData),
    });

    const result = await logSingleItemWear('item-single-1', 'casual');

    expect(apiClient).toHaveBeenCalledWith('/api/personalization/wear-logs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        clothing_item_id: 'item-single-1',
        style_category: 'casual',
      }),
    });

    expect(result.logged_items_count).toBe(1);
    expect(result.logs[0].clothing_item_id).toBe('item-single-1');
  });

  it('getRecentWearLogs queries wear-logs endpoint with limit param', async () => {
    const mockLogs = [
      {
        id: 'log-1',
        user_id: 'user-123',
        clothing_item_id: 'item-1',
        worn_at: '2026-08-30T10:00:00Z',
        created_at: '2026-08-30T10:00:00Z',
      },
    ];

    (apiClient as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue(mockLogs),
    });

    const result = await getRecentWearLogs(10);

    expect(apiClient).toHaveBeenCalledWith('/api/personalization/wear-logs?limit=10', {
      method: 'GET',
    });
    expect(result).toEqual(mockLogs);
  });

  it('getUserStyleProfiles queries profiles endpoint', async () => {
    const mockProfiles = [
      {
        id: 'prof-1',
        user_id: 'user-123',
        style_category: 'casual',
        centroid_embedding: [0.1, 0.2],
        interaction_count: 5,
        last_updated_at: '2026-08-30T12:00:00Z',
      },
    ];

    (apiClient as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue(mockProfiles),
    });

    const result = await getUserStyleProfiles();

    expect(apiClient).toHaveBeenCalledWith('/api/personalization/profiles', {
      method: 'GET',
    });
    expect(result).toEqual(mockProfiles);
  });

  it('throws error with status and message when backend returns non-ok response', async () => {
    (apiClient as jest.Mock).mockResolvedValue({
      ok: false,
      status: 500,
      text: jest.fn().mockResolvedValue('Internal Database Error'),
    });

    await expect(logSingleItemWear('bad-item-id')).rejects.toThrow(
      'Failed to log single item wear (500): Internal Database Error'
    );
  });
});
