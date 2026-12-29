import test from 'node:test'

for (const file of [
  'resource-form', 'segment-targets', 'skill-tables',
  'wip-shields', 'wip-status', 'wip-wards', 'wip-breaks', 'wip-counters',
  'wip-dots', 'wip-elation', 'wip-servants', 'wip-turns'
]) test('Roster · '+file, async()=>{ await import('../lab/'+file+'.test.mjs') })
