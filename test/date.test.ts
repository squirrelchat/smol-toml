/*!
 * Copyright (c) Squirrel Chat et al., All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its contributors
 *    may be used to endorse or promote products derived from this software without
 *    specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

import { expect, it } from 'vitest'
import { parse } from '../src/index.ts'
import { TomlDate } from '../src/date.ts'

it('does properly handle date offsets', () => {
	expect(new TomlDate('1979-05-27T07:32:00-08:00')).toEqual(new Date('1979-05-27T07:32:00-08:00'))
	expect(new TomlDate('1979-05-27T07:32:00-08:00')).toEqual(new TomlDate('1979-05-27T08:32:00-07:00'))
	expect(new TomlDate('1979-05-27T07:32:00-08:00')).toEqual(new Date('1979-05-27T08:32:00-07:00'))
	expect(new TomlDate('1979-05-27T07:32:00-08:00')).not.toEqual(new Date('1979-05-27T07:32:00-07:00'))
})

it('handles extreme datetimes', () => {
	expect(new TomlDate('0001-01-01 00:00:00Z').toISOString()).toBe('0001-01-01T00:00:00.000Z')
	expect(new TomlDate('0001-01-01 00:00:00').toISOString()).toBe('0001-01-01T00:00:00.000')
	expect(new TomlDate('0001-01-01').toISOString()).toBe('0001-01-01')

	expect(new TomlDate('9999-12-31 23:59:59Z').toISOString()).toBe('9999-12-31T23:59:59.000Z')
	expect(new TomlDate('9999-12-31 23:59:59').toISOString()).toBe('9999-12-31T23:59:59.000')
	expect(new TomlDate('9999-12-31').toISOString()).toBe('9999-12-31')
})

it('rejects a day past the end of its month', () => {
	for (const date of ['2100-02-29', '1988-02-30', '2023-04-31', '2023-06-31', '2023-09-31', '2023-11-31', '2023-02-29']) {
		expect(new TomlDate(date).isValid(), date).toBe(false)
		expect(new TomlDate(date + 'T15:15:15').isValid(), date).toBe(false)
		expect(new TomlDate(date + 'T15:15:15Z').isValid(), date).toBe(false)
		expect(new TomlDate(date + ' 15:15:15+02:00').isValid(), date).toBe(false)
	}
})

it('accepts the last day of every month, including a leap day', () => {
	for (const date of ['2024-02-29', '2000-02-29', '2023-02-28', '2023-04-30', '2023-01-31', '2023-12-31']) {
		expect(new TomlDate(date).isValid(), date).toBe(true)
		expect(new TomlDate(date).toISOString()).toBe(date)
	}
})

it('refuses to parse a day past the end of its month', () => {
	expect(() => parse('a = 2100-02-29')).toThrow('invalid date')
	expect(() => parse('a = 1988-02-30T15:15:15Z')).toThrow('invalid date')
	expect(() => parse('a = 2023-04-31T15:15:15')).toThrow('invalid date')
	expect(parse('a = 2024-02-29').a).toEqual(new TomlDate('2024-02-29'))
})

