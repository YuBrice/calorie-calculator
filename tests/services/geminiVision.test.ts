import { describe, expect, it, vi } from 'vitest';
import {
  GEMINI_INTERACTIONS_ENDPOINT,
  GeminiVisionError,
  analyzeFoodPhoto,
  testGeminiApiConnection,
} from '../../src/services';

function createJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('geminiVision service', () => {
  it('sends exact Gemini Interactions v1 request and extracts trailing model_output steps', async () => {
    const payload = {
      summary: '雞腿便當一份',
      perPackageServings: 3, // Should be ignored in 'meal' mode
      items: [
        {
          name: '滷雞腿',
          servingLabel: '1 隻 (約 160g)',
          servings: 1,
          calories: 285.6,
          protein: 24.44,
          carbs: -2.5,
          fat: 18.76,
          confidence: 'high',
          note: '含滷汁',
        },
        {
          name: '白飯',
          servingLabel: '1 碗',
          servings: 1.5,
          calories: 420.2,
          protein: 8.15,
          carbs: 92.34,
          fat: 0.94,
          confidence: 'medium',
        },
      ],
    };

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      createJsonResponse({
        id: 'interaction-123',
        steps: [
          {
            type: 'model_output',
            content: [{ type: 'text', text: '{"summary":"stale","items":[]}' }],
          },
          {
            type: 'thought',
            content: [{ type: 'text', text: 'internal reasoning' }],
          },
          {
            type: 'model_output',
            content: [{ type: 'text', text: JSON.stringify(payload).slice(0, 40) }],
          },
          {
            type: 'model_output',
            content: [
              { type: 'image', data: 'ignored' },
              { type: 'text', text: JSON.stringify(payload).slice(40) },
            ],
          },
        ],
      }),
    );

    const result = await analyzeFoodPhoto({
      apiKey: '  AIzaTestKey123  ',
      model: 'gemini-4-hydrogen',
      mode: 'meal',
      imageBase64: 'ZmFrZS1qcGVn',
      mimeType: 'image/jpeg',
      userNote: '飯只吃一半',
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(GEMINI_INTERACTIONS_ENDPOINT);
    expect(url).not.toContain('generateContent');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({
      'Content-Type': 'application/json',
      'x-goog-api-key': 'AIzaTestKey123',
    });

    const parsedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(parsedBody.model).toBe('gemini-4-hydrogen');
    expect(parsedBody.store).toBe(false);
    expect(typeof parsedBody.system_instruction).toBe('string');
    expect(parsedBody.input).toEqual([
      {
        type: 'text',
        text: expect.stringContaining('飯只吃一半'),
      },
      {
        type: 'image',
        data: 'ZmFrZS1qcGVn',
        mime_type: 'image/jpeg',
      },
    ]);
    expect(parsedBody.response_format).toEqual({
      type: 'text',
      mime_type: 'application/json',
      schema: expect.objectContaining({
        type: 'object',
        required: ['summary', 'items'],
      }),
    });

    expect(result.mode).toBe('meal');
    expect(result.summary).toBe('雞腿便當一份');
    expect(result.perPackageServings).toBeUndefined();
    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toMatchObject({
      name: '滷雞腿',
      servingLabel: '1 隻 (約 160g)',
      servings: 1,
      calories: 286,
      protein: 24.4,
      carbs: 0, // Clamped from negative
      fat: 18.8,
      confidence: 'high',
      note: '含滷汁',
    });
    expect(result.items[1]).toMatchObject({
      name: '白飯',
      servings: 1.5,
      calories: 420,
      protein: 8.2,
      carbs: 92.3,
      fat: 0.9,
      confidence: 'medium',
    });
    expect(result.totalCalories).toBe(706);
    expect(result.totalProtein).toBe(32.6);
    expect(result.totalCarbs).toBe(92.3);
    expect(result.totalFat).toBe(19.7);
  });

  it('preserves positive perPackageServings in label mode and handles code-fenced JSON', async () => {
    const labelPayload = {
      summary: '無糖豆漿營養標示（本包裝含 2 份）',
      perPackageServings: 2,
      items: [
        {
          name: '無糖豆漿',
          servingLabel: '1 份 (200ml)',
          servings: 1,
          calories: 82.4,
          protein: 7.6,
          carbs: 3.2,
          fat: 4.1,
          confidence: 'high',
        },
      ],
    };

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      createJsonResponse({
        steps: [
          {
            type: 'model_output',
            content: [
              {
                type: 'text',
                text: `\`\`\`json\n${JSON.stringify(labelPayload)}\n\`\`\``,
              },
            ],
          },
        ],
      }),
    );

    const result = await analyzeFoodPhoto({
      apiKey: 'AIzaLabelKey',
      model: 'gemini-4-argon',
      mode: 'label',
      imageBase64: 'YWJj',
      mimeType: 'image/jpeg',
      fetchImpl: fetchMock,
    });

    expect(result.mode).toBe('label');
    expect(result.perPackageServings).toBe(2);
    expect(result.totalCalories).toBe(82);
    expect(result.totalProtein).toBe(7.6);
    expect(result.totalCarbs).toBe(3.2);
    expect(result.totalFat).toBe(4.1);
  });

  it('throws MISSING_KEY without invoking fetch when apiKey is blank', async () => {
    const fetchMock = vi.fn<typeof fetch>();

    await expect(
      analyzeFoodPhoto({
        apiKey: '   ',
        model: 'gemini-4-hydrogen',
        mode: 'meal',
        imageBase64: 'YWJj',
        mimeType: 'image/jpeg',
        fetchImpl: fetchMock,
      }),
    ).rejects.toMatchObject({
      name: 'GeminiVisionError',
      code: 'MISSING_KEY',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [401, 'AUTH_ERROR'],
    [403, 'AUTH_ERROR'],
    [429, 'RATE_LIMIT'],
    [504, 'TIMEOUT'],
    [500, 'API_ERROR'],
  ] as const)(
    'maps HTTP %i to GeminiVisionError code %s',
    async (status, expectedCode) => {
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(
          createJsonResponse({ error: { message: 'upstream error' } }, status),
        );

      try {
        await analyzeFoodPhoto({
          apiKey: 'AIzaTestKey',
          model: 'gemini-3.5-flash-lite',
          mode: 'meal',
          imageBase64: 'YWJj',
          mimeType: 'image/jpeg',
          fetchImpl: fetchMock,
        });
        expect.unreachable('Expected analyzeFoodPhoto to reject');
      } catch (error) {
        expect(error).toBeInstanceOf(GeminiVisionError);
        const visionError = error as GeminiVisionError;
        expect(visionError.code).toBe(expectedCode);
        expect(visionError.status).toBe(status);
        if (expectedCode === 'AUTH_ERROR') {
          expect(visionError.message).toContain('HTTP Referrer');
        }
        if (expectedCode === 'RATE_LIMIT') {
          expect(visionError.message).toContain('額度');
        }
      }
    },
  );

  it('maps network rejection to NETWORK_ERROR and invalid payloads to INVALID_RESPONSE', async () => {
    const networkFetch = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(
      analyzeFoodPhoto({
        apiKey: 'AIzaTestKey',
        model: 'gemini-4-hydrogen',
        mode: 'meal',
        imageBase64: 'YWJj',
        mimeType: 'image/jpeg',
        fetchImpl: networkFetch,
      }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

    const badJsonFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      createJsonResponse({
        steps: [
          {
            type: 'model_output',
            content: [{ type: 'text', text: '{not-json' }],
          },
        ],
      }),
    );

    await expect(
      analyzeFoodPhoto({
        apiKey: 'AIzaTestKey',
        model: 'gemini-4-hydrogen',
        mode: 'meal',
        imageBase64: 'YWJj',
        mimeType: 'image/jpeg',
        fetchImpl: badJsonFetch,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });

    const missingTrailingOutputFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        createJsonResponse({
          steps: [
            {
              type: 'model_output',
              content: [{ type: 'text', text: '{"summary":"x","items":[]}' }],
            },
            {
              type: 'thought',
              content: [{ type: 'text', text: 'trailing thought only' }],
            },
          ],
        }),
      );

    await expect(
      analyzeFoodPhoto({
        apiKey: 'AIzaTestKey',
        model: 'gemini-4-hydrogen',
        mode: 'meal',
        imageBase64: 'YWJj',
        mimeType: 'image/jpeg',
        fetchImpl: missingTrailingOutputFetch,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('throws NO_FOOD_DETECTED when parsed items array is empty', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      createJsonResponse({
        steps: [
          {
            type: 'model_output',
            content: [
              {
                type: 'text',
                text: JSON.stringify({ summary: '未見食物', items: [] }),
              },
            ],
          },
        ],
      }),
    );

    await expect(
      analyzeFoodPhoto({
        apiKey: 'AIzaTestKey',
        model: 'gemini-4-hydrogen',
        mode: 'meal',
        imageBase64: 'YWJj',
        mimeType: 'image/jpeg',
        fetchImpl: fetchMock,
      }),
    ).rejects.toMatchObject({ code: 'NO_FOOD_DETECTED' });
  });

  it('supports testGeminiApiConnection success and auth/rate-limit errors', async () => {
    const okFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      createJsonResponse({
        steps: [
          {
            type: 'model_output',
            content: [{ type: 'text', text: 'OK' }],
          },
        ],
      }),
    );

    const res = await testGeminiApiConnection({
      apiKey: '  AIzaConnKey  ',
      model: 'gemini-3.5-flash-lite',
      fetchImpl: okFetch,
    });

    expect(res).toEqual({ ok: true, model: 'gemini-3.5-flash-lite' });
    const [url, init] = okFetch.mock.calls[0];
    expect(url).toBe(GEMINI_INTERACTIONS_ENDPOINT);
    expect(init?.headers).toEqual({
      'Content-Type': 'application/json',
      'x-goog-api-key': 'AIzaConnKey',
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      model: 'gemini-3.5-flash-lite',
      store: false,
      input: 'Reply OK',
    });

    const forbiddenFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(createJsonResponse({}, 403));

    await expect(
      testGeminiApiConnection({
        apiKey: 'AIzaBadKey',
        model: 'gemini-4-hydrogen',
        fetchImpl: forbiddenFetch,
      }),
    ).rejects.toMatchObject({ code: 'AUTH_ERROR', status: 403 });

    const rateLimitFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(createJsonResponse({}, 429));

    await expect(
      testGeminiApiConnection({
        apiKey: 'AIzaQuotaKey',
        model: 'gemini-4-hydrogen',
        fetchImpl: rateLimitFetch,
      }),
    ).rejects.toMatchObject({ code: 'RATE_LIMIT', status: 429 });
  });
});
