'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const Fs = require('node:fs/promises')
const Os = require('node:os')
const Path = require('node:path')
const Seneca = require('seneca')
const Plugin = require('..')

test('generate_id is optional and must be a function when supplied', () => {
  const valid = Seneca.util.Shape
  const options = valid(Plugin.defaults({ valid }))
  assert.equal(options({}).generate_id, undefined)
  assert.throws(() => options({ generate_id: 'fixed' }), /generate_id/)
})

test('generate_id supplies missing ids but does not replace explicit ids', async (t) => {
  const folder = await Fs.mkdtemp(Path.join(Os.tmpdir(), 's3-store-'))
  const seneca = Seneca({ legacy: false }).test()
  t.after(async () => {
    await seneca.close()
    await Fs.rm(folder, { recursive: true, force: true })
  })

  seneca.use('@seneca/entity', { mem_store: false }).use(Plugin, {
    local: { active: true, folder },
    generate_id: (ent) => 'item-' + ent.code,
  })
  await seneca.ready()

  const item = seneca.entity('item')
  const generated = await item.save$({ code: 42 })
  assert.equal(generated.id, 'item-42')
  assert.equal((await item.load$('item-42')).code, 42)

  const explicit = await item.save$({ id$: 'manual', code: 43 })
  assert.equal(explicit.id, 'manual')
})
