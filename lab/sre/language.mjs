// Parser-only Node entry. Never evaluates character source.
import {readFileSync} from 'node:fs'
const core=['parser','link','gear','api','dialect'].map(k=>readFileSync(new URL(k+'.js',import.meta.url),'utf8')).join('\n;\n')
export const {srLex,srParse,srAPI,srDialect,srWithLibraries,srWorkspace,srBundleProject,srUnbundleProject,srGearDeclarations,srCollectProjects,srReadCollection}=new Function(core+'\nreturn {srLex,srParse,srAPI,srDialect,srWithLibraries,srWorkspace,srBundleProject,srUnbundleProject,srGearDeclarations,srCollectProjects,srReadCollection}')()
