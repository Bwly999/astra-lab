import { readFileSync } from 'node:fs'
import { development } from './development.mjs'
import { holdout } from './holdout.mjs'
import { reverse } from './reverse.mjs'
import { synthesize } from '../src/synthesize.mjs'
const {seed}=JSON.parse(readFileSync(new URL('./seed.json',import.meta.url)))
export const held=holdout(seed)
export const tasks=[...development,...held]
export const gallery=[...tasks,...reverse.map(r=>({...r,source:synthesize(r.scene)}))]
