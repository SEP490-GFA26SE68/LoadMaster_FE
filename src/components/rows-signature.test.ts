import { describe, expect, it } from 'vitest'
import { rowsSignature } from './rows-signature'

const rows = (...ids: string[]) => ids.map((id, index) => ({ id: String(index), original: { id, note: Math.random() } }))
const keyedRows = (...ids: string[]) => ids.map((id) => ({ id, original: {} }))

describe('chữ ký các dòng đang hiện', () => {
  it('đọc lại cùng các dòng thì không đổi', () => {
    expect(rowsSignature(rows('A', 'B'), false)).toBe(rowsSignature(rows('A', 'B'), false))
    expect(rowsSignature(keyedRows('A', 'B'), true)).toBe(rowsSignature(keyedRows('A', 'B'), true))
  })

  it('đổi trang, lọc, sắp xếp thì đổi', () => {
    const before = rowsSignature(keyedRows('A', 'B'), true)
    for (const after of [keyedRows('C', 'D'), keyedRows('A'), keyedRows('B', 'A'), keyedRows()]) {
      expect(rowsSignature(after, true)).not.toBe(before)
    }
  })

  it('mã có dấu phẩy không trùng với hai dòng', () => {
    expect(rowsSignature(keyedRows('A,B'), true)).not.toBe(rowsSignature(keyedRows('A', 'B'), true))
  })

  it('không khai getRowId và dữ liệu không có mã: không so được', () => {
    expect(rowsSignature([{ id: '0', original: { name: 'Thùng' } }], false)).toBeNull()
  })
})
