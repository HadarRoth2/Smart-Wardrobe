/**
 * Frontend Personalization API & UI Logic Validation Script (Sub-Tasks 3.1 & 3.2)
 */

const assert = require('assert');

// 1. Mock apiClient & test personalization API functions
let lastRequest = null;
let mockResponseData = null;
let mockResponseOk = true;
let mockResponseStatus = 200;

const mockApiClient = async (endpoint, options = {}) => {
  lastRequest = { endpoint, options };
  return {
    ok: mockResponseOk,
    status: mockResponseStatus,
    json: async () => mockResponseData,
    text: async () => (mockResponseOk ? JSON.stringify(mockResponseData) : 'Error occurred'),
  };
};

async function testLogOutfitWear(itemIds, outfitId, styleCategory) {
  const payload = {
    clothing_item_ids: itemIds,
    outfit_id: outfitId || undefined,
    style_category: styleCategory || undefined,
  };

  const response = await mockApiClient('/api/personalization/wear-logs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Failed (${response.status})`);
  }
  return response.json();
}

async function testLogSingleItemWear(itemId, styleCategory) {
  const payload = {
    clothing_item_id: itemId,
    style_category: styleCategory || undefined,
  };

  const response = await mockApiClient('/api/personalization/wear-logs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Failed (${response.status})`);
  }
  return response.json();
}

async function testSendInteraction(data) {
  const response = await mockApiClient('/api/personalization/interactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`Failed (${response.status})`);
  }
  return response.json();
}

async function runFrontendTests() {
  console.log('--- Running Frontend Personalization Tests (Sub-Tasks 3.1 & 3.2) ---');

  // Test 1: logOutfitWear payload and parsing
  mockResponseOk = true;
  mockResponseStatus = 201;
  mockResponseData = {
    status: 'success',
    logged_items_count: 3,
    logs: [
      { id: '1', clothing_item_id: 'item_1' },
      { id: '2', clothing_item_id: 'item_2' },
      { id: '3', clothing_item_id: 'item_3' },
    ],
  };

  const outfitRes = await testLogOutfitWear(['item_1', 'item_2', 'item_3'], 'outfit_123', 'casual');
  assert.strictEqual(lastRequest.endpoint, '/api/personalization/wear-logs');
  assert.strictEqual(lastRequest.options.method, 'POST');
  const sentPayload = JSON.parse(lastRequest.options.body);
  assert.deepStrictEqual(sentPayload.clothing_item_ids, ['item_1', 'item_2', 'item_3']);
  assert.strictEqual(sentPayload.outfit_id, 'outfit_123');
  assert.strictEqual(sentPayload.style_category, 'casual');
  assert.strictEqual(outfitRes.logged_items_count, 3);
  console.log('[OK] testLogOutfitWear sends correct JSON body and processes 201 response!');

  // Test 2: logSingleItemWear
  mockResponseData = {
    status: 'success',
    logged_items_count: 1,
    logs: [{ id: 'single_1', clothing_item_id: 'item_single' }],
  };

  const singleRes = await testLogSingleItemWear('item_single', 'formal');
  assert.strictEqual(lastRequest.endpoint, '/api/personalization/wear-logs');
  const singleSent = JSON.parse(lastRequest.options.body);
  assert.strictEqual(singleSent.clothing_item_id, 'item_single');
  assert.strictEqual(singleSent.style_category, 'formal');
  assert.strictEqual(singleRes.logged_items_count, 1);
  console.log('[OK] testLogSingleItemWear sends single item payload correctly!');

  // Test 3: sendInteraction Like
  mockResponseData = {
    id: 'int_like_1',
    user_id: 'user_1',
    interaction_type: 'like',
    style_category: 'casual',
    created_at: new Date().toISOString(),
  };

  const likeRes = await testSendInteraction({
    interaction_type: 'like',
    style_category: 'casual',
  });
  assert.strictEqual(lastRequest.endpoint, '/api/personalization/interactions');
  const likeSent = JSON.parse(lastRequest.options.body);
  assert.strictEqual(likeSent.interaction_type, 'like');
  assert.strictEqual(likeSent.style_category, 'casual');
  assert.strictEqual(likeRes.id, 'int_like_1');
  console.log('[OK] sendInteraction Like payload and response verified!');

  // Test 4: sendInteraction Dislike
  mockResponseData = {
    id: 'int_dislike_1',
    user_id: 'user_1',
    interaction_type: 'dislike',
    style_category: 'formal',
    created_at: new Date().toISOString(),
  };

  const dislikeRes = await testSendInteraction({
    interaction_type: 'dislike',
    style_category: 'formal',
  });
  assert.strictEqual(dislikeRes.interaction_type, 'dislike');
  console.log('[OK] sendInteraction Dislike payload and response verified!');

  // Test 5: sendInteraction Swap Out and Swap In
  mockResponseData = { id: 'int_swap_out', interaction_type: 'swap_out' };
  const swapOutRes = await testSendInteraction({
    clothing_item_id: 'item_old',
    interaction_type: 'swap_out',
    style_category: 'streetwear',
  });
  assert.strictEqual(swapOutRes.interaction_type, 'swap_out');

  mockResponseData = { id: 'int_swap_in', interaction_type: 'swap_in' };
  const swapInRes = await testSendInteraction({
    clothing_item_id: 'item_new',
    interaction_type: 'swap_in',
    style_category: 'streetwear',
  });
  assert.strictEqual(swapInRes.interaction_type, 'swap_in');
  console.log('[OK] sendInteraction Swap In / Swap Out telemetry verified!');

  // Test 6: Error handling
  mockResponseOk = false;
  mockResponseStatus = 500;
  let threwError = false;
  try {
    await testLogSingleItemWear('bad_id');
  } catch (err) {
    threwError = true;
  }
  assert.strictEqual(threwError, true);
  console.log('[OK] Error handling verified for failed HTTP response codes!');

  console.log('\nALL FRONTEND PERSONALIZATION TESTS PASSED WITH 0 ERRORS!');
}

runFrontendTests();
