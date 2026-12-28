import test from 'node:test'

// Run the same language and authoring assertions against the public catalog.
for (const [name,file] of [
  ['Project exchange with CLI','sre-project'],
  ['Fractional resources and change events','sre-resources'],
  ['Prototypes, status changes and inter-role signals','sre-mechanics'],
  ['Bilingual custom damage formulas','sre-custom-damage'],
  ['Original characters with independent gear','sre-equipment'],
  ['Native role traces and ranks','sre-native'],
  ['Battle rules and independent role files','sre-battle'],
  ['Interception and lethal damage','sre-interception'],
  ['Role sheets and historic parameter overlays','studio'],
  ['Skill descriptions and offline helper templates','description'],
  ['Source tracing, equivalent dialects and linked definitions','sre-studio']
]) test(name,async()=>{await import('../lab/'+file+'.test.mjs')})
