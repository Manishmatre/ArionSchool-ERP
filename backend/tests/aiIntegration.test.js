const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const AiUsageLog = require('../models/AiUsageLog');
const AiConversation = require('../models/AiConversation');
const aiService = require('../services/aiService');

test('AiUsageLog schema validates module, tokens, status and response time', () => {
  const dummyUserId = new mongoose.Types.ObjectId();
  const dummyFranchiseId = new mongoose.Types.ObjectId();

  const log = new AiUsageLog({
    user: dummyUserId,
    franchise: dummyFranchiseId,
    module: 'assistant',
    action: 'chat',
    provider: 'groq',
    model: 'openai/gpt-oss-120b',
    promptTokens: 120,
    completionTokens: 85,
    totalTokens: 205,
    responseTimeMs: 840,
    status: 'success'
  });

  const err = log.validateSync();
  assert.equal(err, undefined, 'AiUsageLog with valid attributes should pass validation');
  assert.equal(log.totalTokens, 205);
  assert.equal(log.status, 'success');
});

test('AiConversation schema stores messages with role constraints and timestamps', () => {
  const dummyUserId = new mongoose.Types.ObjectId();

  const conversation = new AiConversation({
    user: dummyUserId,
    title: 'Attendance Queries for Grade 10',
    module: 'assistant',
    messages: [
      { role: 'user', content: 'How many students were absent today in Class 10?' },
      { role: 'assistant', content: 'Based on verified records, 2 students are absent today in Class 10.' }
    ]
  });

  const err = conversation.validateSync();
  assert.equal(err, undefined, 'AiConversation should validate with valid roles');
  assert.equal(conversation.messages.length, 2);
  assert.equal(conversation.messages[0].role, 'user');
  assert.equal(conversation.messages[1].role, 'assistant');
});

test('missing provider credentials reject before making a request', async () => {
  const oldKey = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  try {
    await assert.rejects(aiService.callLlmProvider({ messages: [] }), /credentials missing/);
  } finally {
    if (oldKey !== undefined) process.env.GROQ_API_KEY = oldKey;
  }
});

test('only administrators receive operational data in chat context', () => {
  for (const role of ['teacher', 'student', 'parent', 'staff', undefined]) {
    assert.equal(aiService.canReadOperationalStats(role), false);
  }
  for (const role of ['school_owner', 'school_admin', 'super_admin']) {
    assert.equal(aiService.canReadOperationalStats(role), true);
  }
});
