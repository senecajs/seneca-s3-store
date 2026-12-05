/* MIT License, Copyright (c) 2020, Richard Rodger and other contributors. */
'use strict'

const LOCAL = 'true' !== process.env.SENECA_TEST_LIVE_S3_STORE

const Seneca = require('seneca')
const Shared = require('@seneca/store-test')

const NodeTest = require('node:test')
const assert = require('node:assert/strict')

const { test, before } = NodeTest

const deep = Seneca.util.deep

const Plugin = require('..')

const { LocalS3 } = require('./local-s3.js')

const test_opts = {
  name: 's3-store',
  options: {
    s3: {
      region: 'eu-west-1',
    },
  },
}

before(async function () {
  test_opts.options = await makeOptions()

  test_opts.seneca = Seneca({ legacy: false })
    .test()
    .use('@seneca/entity', { mem_store: false })
})

test('happy', async function () {
  let s0 = Seneca({ legacy: false })
    .test()
    .use('@seneca/entity', { mem_store: false })
    .use(Plugin, {
      s3: {},
    })

  await s0.ready()
  // console.log(s0.version)
})

const local_opts = {
  name: 's3-store',
  options: {
    local: {
      active: true,
      folder: __dirname + '/s3files/data',
      suffixMode: 'genid',
      onObjectCreated: { '': 'aim:local-s3,cmd:object-created' },
    },
  },
}

before(async function () {
  local_opts.seneca = Seneca({ legacy: false })
    .test()
    .use('@seneca/entity', { mem_store: false })
})

test('jsonl-s3', async function () {
  let options = Seneca.util.deep(test_opts.options, {
    ent: {
      '-/optent/color': { jsonl: 'parts' },
    },
  })

  let s0 = Seneca({ legacy: false })
    .test()
    .use('@seneca/entity', { mem_store: false })
    .use(Plugin, options)

  let color0 = await s0.entity('optent/color').save$({
    parts: [{ val: 50 }, { val: 100 }, { val: 150 }],
  })

  contains(color0, {
    parts: [{ val: 50 }, { val: 100 }, { val: 150 }],
  })

  let color0r = await s0.entity('optent/color').load$(color0.id)
  contains(color0r, {
    id: color0.id,
    parts: [{ val: 50 }, { val: 100 }, { val: 150 }],
  })

  let color1 = await s0.entity('directive/color').save$({
    directive$: { jsonl$: 'parts' },
    parts: [{ val: 50 }, { val: 100 }, { val: 150 }],
  })

  contains(color1, {
    parts: [{ val: 50 }, { val: 100 }, { val: 150 }],
  })

  let color1r = await s0.entity('directive/color').load$({
    id: color1.id,
    jsonl$: 'parts',
  })
  contains(color1r, {
    id: color1.id,
    parts: [{ val: 50 }, { val: 100 }, { val: 150 }],
  })
})

test('jsonl-s3-customid', async function () {
  const s0 = makeSeneca(
    deep(test_opts.options, {
      folder: '',
      ent: {
        '-/optent/color': { jsonl: 'parts' },
      },
    }),
  )

  let color2 = await s0.entity('optent/color').save$({
    id$: 'color2',
    parts: [{ val: 40 }, { val: 80 }, { val: 120 }],
  })
  assert.equal(color2.id, 'color2')
  let color2r = await s0.entity('optent/color').load$(color2.id)
  contains(color2r, {
    id: color2.id,
    parts: [{ val: 40 }, { val: 80 }, { val: 120 }],
  })
})

test('jsonl-local-basic', async function () {
  let options = Seneca.util.deep(test_opts.options, {
    ent: {
      '-/optent/color': { jsonl: 'parts' },
    },
    local: {
      active: true,
      folder: __dirname + '/s3files/data',
      suffixMode: 'genid',
    },
  })

  let s0 = Seneca({ legacy: false })
    .test()
    .use('@seneca/entity', { mem_store: false })
    .use(Plugin, options)

  let color0 = await s0.entity('optent/color').save$({
    parts: [{ val: 50 }, { val: 100 }, { val: 150 }],
  })

  contains(color0, {
    parts: [{ val: 50 }, { val: 100 }, { val: 150 }],
  })

  let color0r = await s0.entity('optent/color').load$(color0.id)
  contains(color0r, {
    id: color0.id,
    parts: [{ val: 50 }, { val: 100 }, { val: 150 }],
  })

  let color1 = await s0.entity('directive/color').save$({
    directive$: { jsonl$: 'parts' },
    parts: [{ val: 50 }, { val: 100 }, { val: 150 }],
  })

  contains(color1, {
    parts: [{ val: 50 }, { val: 100 }, { val: 150 }],
  })

  let color1r = await s0.entity('directive/color').load$({
    id: color1.id,
    jsonl$: 'parts',
  })
  contains(color1r, {
    id: color1.id,
    parts: [{ val: 50 }, { val: 100 }, { val: 150 }],
  })
})

test('bin-s3-basic', async function () {
  let options = Seneca.util.deep(test_opts.options, {
    ent: {
      '-/optent/planet': { bin: 'map' },
    },
  })

  let s0 = Seneca({ legacy: false })
    .test()
    .use('@seneca/entity', { mem_store: false })
    .use(Plugin, options)

  let planet0 = await s0.entity('optent/planet').save$({
    map: Buffer.from([1, 2, 3]),
  })

  contains(planet0, {
    map: Buffer.from([1, 2, 3]),
  })

  let planet0r = await s0.entity('optent/planet').load$(planet0.id)
  contains(planet0r, {
    id: planet0.id,
    map: Buffer.from([1, 2, 3]),
  })

  let exists0 = await s0
    .entity('optent/planet')
    .load$({ id: planet0r.id, exists$: true })
  //console.log('exists0',exists0)
  // exists0 is an Entity: compare its own properties, as @hapi/code did.
  assert.deepEqual(
    { ...exists0 },
    { entity$: '-/optent/planet', id: planet0r.id },
  )

  let exists0n = await s0
    .entity('optent/planet')
    .load$({ id: planet0r.id + '-NOT', exists$: true })
  assert.equal(exists0n, null)

  let planet1 = await s0.entity('directive/planet').save$({
    directive$: { bin$: 'map' },
    map: Buffer.from([1, 2, 3]),
  })

  contains(planet1, {
    map: Buffer.from([1, 2, 3]),
  })

  let planet1r = await s0.entity('directive/planet').load$({
    id: planet1.id,
    bin$: 'map',
  })
  contains(planet1r, {
    id: planet1.id,
    map: Buffer.from([1, 2, 3]),
  })
})

test('bin-local-basic', async function () {
  let options = Seneca.util.deep(test_opts.options, {
    ent: {
      '-/optent/planet': { bin: 'map' },
    },
    local: {
      active: true,
      folder: __dirname + '/s3files/data',
      suffixMode: 'genid',
    },
  })

  let s0 = Seneca({ legacy: false })
    .test()
    .use('@seneca/entity', { mem_store: false })
    .use(Plugin, options)

  let planet0 = await s0.entity('optent/planet').save$({
    map: Buffer.from([1, 2, 3]),
  })

  contains(planet0, {
    map: Buffer.from([1, 2, 3]),
  })

  let planet0r = await s0.entity('optent/planet').load$(planet0.id)
  contains(planet0r, {
    id: planet0.id,
    map: Buffer.from([1, 2, 3]),
  })

  let exists0 = await s0
    .entity('optent/planet')
    .load$({ id: planet0.id, exists$: true })
  //console.log('exists0',exists0)
  // exists0 is an Entity: compare its own properties, as @hapi/code did.
  assert.deepEqual(
    { ...exists0 },
    { entity$: '-/optent/planet', id: planet0.id },
  )

  let exists0n = await s0
    .entity('optent/planet')
    .load$({ id: planet0.id + '-NOT', exists$: true })
  assert.equal(exists0n, null)

  let planet1 = await s0.entity('directive/planet').save$({
    directive$: { bin$: 'map' },
    map: Buffer.from([1, 2, 3]),
  })

  contains(planet1, {
    map: Buffer.from([1, 2, 3]),
  })

  let planet1r = await s0.entity('directive/planet').load$({
    id: planet1.id,
    bin$: 'map',
  })
  contains(planet1r, {
    id: planet1.id,
    map: Buffer.from([1, 2, 3]),
  })
})

test('bin-local-customid', async function () {
  let s0 = makeSeneca(
    deep(test_opts.options, {
      folder: '',
      ent: {
        '-/optent/planet': { bin: 'map' },
      },
      local: {
        active: true,
        folder: __dirname + '/s3files/data',
        suffixMode: 'genid',
      },
    }),
  )

  let planet0 = await s0.entity('optent/planet').save$({
    id$: 'planet0',
    map: Buffer.from([1, 2, 3]),
  })

  assert.equal(planet0.id, 'planet0')

  let planet0r = await s0.entity('optent/planet').load$(planet0.id)
  contains(planet0r, {
    id: planet0.id,
    map: Buffer.from([1, 2, 3]),
  })
})

// The shared store tests run after the tests above, the order in which lab
// ran them: lab ran the tests at the top level of a script before its
// describe blocks.
Shared.test.init(NodeTest, test_opts)
Shared.test.keyvalue(NodeTest, test_opts)

Shared.test.init(NodeTest, local_opts)
Shared.test.keyvalue(NodeTest, local_opts)

async function makeOptions() {
  if (LOCAL) {
    return LocalS3().config
  } else {
    return require('./aws-s3-opts')
  }
}

function makeSeneca(s3opts) {
  return Seneca({ legacy: false })
    .test()
    .use('@seneca/entity', { mem_store: false })
    .use(Plugin, s3opts)
}

// @hapi/code's include on an object: every key of the expected object is
// present, with a deep strict equal value.
function contains(actual, expected) {
  assert.partialDeepStrictEqual(actual, expected)
  for (const key of Object.keys(expected)) {
    if (null != expected[key] && 'object' === typeof expected[key]) {
      assert.deepEqual(actual[key], expected[key])
    }
  }
}
