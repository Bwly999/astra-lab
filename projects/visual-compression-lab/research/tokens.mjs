import { getEncoding } from 'js-tiktoken'

export const tokenizer = 'o200k_base'
const enc = getEncoding(tokenizer)
export function size(s) {
  return {
    chars: [...s].length,
    bytes: Buffer.byteLength(s),
    tokens: enc.encode(s, [], []).length,
  }
}
