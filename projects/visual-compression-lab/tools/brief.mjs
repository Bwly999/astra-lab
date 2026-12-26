// Render the research presentation with the language being evaluated.
import { readFileSync } from 'node:fs'
import { compileBook } from '../src/book.mjs'
import { render } from './render.mjs'

const pages=compileBook(readFileSync('examples/research.book','utf8'))
render(pages.map(({source},i)=>({source,id:'B'+String(i+1).padStart(2,'0')})),'artifacts/brief')
