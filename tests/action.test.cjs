const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ProjectFlow } = require('../dist/nodes/ProjectFlow/ProjectFlow.node.js');

const node = new ProjectFlow();

async function request(params) {
  const calls = [];
  await node.execute.call({
    getInputData: () => [{ json: {} }],
    getNodeParameter: (name, _index, fallback) => params[name] ?? fallback ?? {},
    getCredentials: async () => ({ baseUrl: 'https://pf.example/' }),
    continueOnFail: () => false,
    getNode: () => ({ name: 'ProjectFlow' }),
    helpers: {
      requestWithAuthentication: async (_type, options) => { calls.push(`${options.method} ${options.uri}`); return { id: 'x' }; },
      returnJsonArray: value => [{ json: value }],
      constructExecutionMetaData: value => value,
    },
  });
  return calls;
}

const M = 'https://pf.example/api/v1/messages';
for (const [resource, operation, expected] of [
  ['discussion', 'getAll', `GET ${M}/project/p1`],
  ['discussion', 'get', `GET ${M}/m1`],
  ['discussion', 'create', `POST ${M}`],
  ['discussion', 'update', `PATCH ${M}/m1`],
  ['discussion', 'convertItem', `POST ${M}/m1/convert-item`],
  ['discussion', 'delete', `DELETE ${M}/m1`],
  ['reply', 'getAll', `GET ${M}/m1/replies`],
  ['reply', 'create', `POST ${M}/m1/replies`],
  ['reply', 'update', `PATCH ${M}/replies/r1`],
  ['reply', 'delete', `DELETE ${M}/replies/r1`],
]) {
  test(`${resource} ${operation} uses the current message path`, async () => {
    assert.deepEqual(await request({ authentication: 'tokenApi', resource, operation, projectId: 'p1', channelId: 'c1', discussionId: 'm1', postId: 'r1' }), [expected]);
  });
}

test('fields the API ignores or refuses are not offered', () => {
  const fields = (name, resource) => node.description.properties
    .filter(p => p.name === name && p.displayOptions?.show?.resource?.includes(resource))
    .flatMap(p => p.options.map(o => o.name));
  for (const field of ['value', 'effort', 'draft']) {
    assert.ok(!fields('additionalFields', 'item').includes(field));
    assert.ok(!fields('updateFields', 'item').includes(field));
  }
  assert.ok(!fields('updateFields', 'item').includes('type'));
  assert.ok(fields('additionalFields', 'item').includes('type'));
  assert.ok(!fields('additionalFields', 'discussion').includes('linkedItemIds'));
});
