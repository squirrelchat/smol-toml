# smol-toml
[![TOML 1.1.0](https://img.shields.io/badge/TOML-1.1.0-9c4221?style=flat-square)](https://toml.io/en/v1.1.0)
[![License](https://img.shields.io/github/license/squirrelchat/smol-toml.svg?style=flat-square)](https://github.com/squirrelchat/smol-toml/blob/mistress/LICENSE)
[![npm](https://img.shields.io/npm/v/smol-toml?style=flat-square)](https://npmx.dev/smol-toml)
[![Build](https://img.shields.io/github/actions/workflow/status/squirrelchat/smol-toml/build.yaml?style=flat-square&logo=github)](https://github.com/squirrelchat/smol-toml/actions/workflows/build.yaml)

[![GitHub Sponsors](https://img.shields.io/badge/GitHub%20Sponsors-support%20me-EA4AAA?style=flat-square)](https://github.com/sponsors/cyyynthia)
[![Weekly downloads](https://img.shields.io/npm/dw/smol-toml?style=flat-square)](https://npmx.dev/smol-toml)
[![Monthly downloads](https://img.shields.io/npm/dm/smol-toml?style=flat-square)](https://npmx.dev/smol-toml)

A small, fast, and correct TOML parser and serializer. smol-toml is fully spec-compliant with TOML v1.1.0, passing
all[^toml-test-asterisk] tests from the [official `toml-test` suite](https://github.com/toml-lang/toml-test).

[^toml-test-asterisk]: By default, certain invalid datetimes (e.g. `2020-02-30`) are gracefully accepted. Due to
JavaScript's lax handling of Unicode, some invalid byte sequences are accepted. Requires using the `integersAsBigInt`
option for full type preservation. Use the `run-toml-test.bash` script to run the tests.

> [!IMPORTANT]
> - By default, the behaviour regarding integers doesn't preserve type information, nor does it allow deserializing
>   integers larger than 53 bits. See [Integers](#integers).
> - The library currently uses the legacy `Date` object by default. See [Date, Time, and Datetime](#date-time-and-datetime).

## Usage

```js
import { parse, stringify } from 'smol-toml'

const doc = '...'
const parsed = parse(doc)
console.log(parsed)

const toml = stringify(parsed)
console.log(toml)
```

Alternatively, if you prefer something similar to the JSON global, you can import the library as follows
```js
import * as TOML from 'smol-toml'

TOML.stringify({ ... })
```

A few notes on the `stringify` function:
- `undefined` and `null` values on objects are ignored (they do not produce a key/value).
- `undefined` and `null` values in arrays are **rejected**.
- Functions, classes and symbols are **rejected**.
- By default, floats will be serialized as integers if they don't have a decimal part.
  - i.e. `stringify(parse('a = 1.0'))` will produce `a = 1`, despite the source value being a float.
  - See [Integers](#integers) for end-to-end type preservation using `BigInt`.
- JS `Date` will be serialized as an Offset Date-Time in UTC.
  - Use the [Temporal API] for representing other types (or alternatively the legacy [`TomlDate` object](#tomldate-object)).

### Options

Both `parse` and `stringify` accept an options object as 2nd argument.

#### Parse options

| Option               | Type                          | Default  | Description                                                                                                     | Introduced in |
|----------------------|-------------------------------|----------|-----------------------------------------------------------------------------------------------------------------|---------------|
| `integersAsBigInt`   | `boolean \| 'asNeeded'`       | `false`  | Parse integers as `BigInt`. See [Integers](#integers).                                                          | 1.4.0         |
| `useLegacyDate`      | `boolean`                     | `true`   | Use the legacy `TomlDate` instead of the Temporal API. See [Date, Time, and Datetime](#date-time-and-datetime). | 1.9.0         |
| `unsafeKeyBehaviour` | `'keep' \| 'drop' \| 'throw'` | `'keep'` | Reject potentially dangerous keys such as `__proto__` or `constructor`. See [Key safety](#key-safety).          | 1.9.0         |

##### Key safety

Internally, `smol-toml` is protected against prototype pollution and will correctly assign a plain property named e.g.
`__proto__` on the object, similar to what JavaScript-native `JSON.parse` does.

However, careless use of the object returned by the parser in your application code may lead to prototype pollution.
This is for instance the case in this example taken from Fastify's `secure-json-parse` helper which exists to address
this caveat.

```js
import { parse } from 'smol-toml'

const a = parse('__proto__.b = 5')
console.log(a.b) // ~> undefined

const b = Object.assign({}, a)
console.log(b.b) // ~> 5
```

Similarly to `secure-json-parse`, the library offers 3 modes to deal with these keys:
- `keep` (default): preserve potentially unsafe properties and return the object as-is.
- `drop`: silently drop potentially unsafe properties, returning the object as if the properties were not there.
- `throw`: reject documents with potentially unsafe properties and throw a `TomlError`.

#### Stringify options

| Option           | Type      | Default    | Description                                                                                                                    | Introduced in |
|------------------|-----------|------------|--------------------------------------------------------------------------------------------------------------------------------|---------------|
| `numbersAsFloat` | `boolean` | `false`    | Always render plain numbers as floating point values. See [Type preservation](#type-preservation).                             | 1.4.0         |
| `strictTemporal` | `boolean` | `false`    | Reject Temporal values with an IANA timezone or a calendar. See [IANA timezones and calendars](#iana-timezones-and-calendars). | 1.9.0         |

## Dealing with values

### Integers

When parsing, both integers and floats are parsed as plain JavaScript numbers by default, which are double-precision
floating point numbers. That means that the library does not preserve type information between e.g. `1.0` and `1`, and
that it is not able to parse integers beyond 53 bits.

While this is sufficient for the vast majority of use-cases, if support of larger integers is needed, it is possible
to [enable BigInt support](#enabling-bigint).

When serializing, numbers without a decimal part are serialized as integers (except if they're outside of the safe
range; i.e. they cannot be represented as a signed 53-bit integer). This is generally a good enough heuristic for most
usages, but it is possible to leverage BigInts for [full type preservation](#type-preservation).

#### Enabling BigInt

To parse integers beyond 53 bits, it's possible to tell the parser to return all integers as BigInt. This will
therefore preserve the type information at the cost of using a more expensive container (approx. 5% slowdown).

```js
import { parse } from 'smol-toml'

const doc = '...'
const parsed = parse(doc, { integersAsBigInt: true })
```

If you want to only use BigInt for numbers that cannot safely be represented as plain JavaScript numbers, you can pass
`"asNeeded"` instead.

##### Type preservation

To get end-to-end type preservation, you can tell the serializer to always treat numbers as floating point numbers.
Then, only BigInts will be serialized as integers and numbers without a decimal part will still be serialized as float.

```js
import { stringify } from 'smol-toml'

const obj =  { ... }
const toml = stringify(obj, { numbersAsFloat: true })
```

### Date, Time, and Datetime

`smol-toml` can emit time-related types in 2 ways: the modern [Temporal API], or the legacy (_but currently default_)
`Date` object, using a custom [`TomlDate` object](#tomldate-object).

> [!NOTE]
> While `TomlDate` is 2-3x faster than Temporal in microbenchmarks, the performance difference in practice on parse
> time is insignificant (or even slower[^temporal-slow-or-fast]) for `smol-toml`. See the [benchmarks](BENCHMARKS.md).
>
> `TomlDate` is limited to millisecond precision and has a more lax behaviour. It gracefully accepts certain invalid
> inputs, such as "the 30th of February", converting it to the 2nd (or 1st) of March. The Temporal implementation is
> stricter and properly rejects these invalid dates.
>
> The next major version of the library will use Temporal by default.

[^temporal-slow-or-fast]: The `Temporal` implementation dispatches more instructions to the CPU; however, it is much
                          more friendly to the branch predictor. At the microarchitecture level, this allows the CPU
                          to reach a higher number of _instructions per clock_, which results in a net positive
                          performance impact. The CPU has to do _more_, but it can do it _faster_.

The different TOML types and Temporal types are mapped as described below.

#### TOML type to Temporal mapping

| TOML type                                                      | Temporal type              |
|----------------------------------------------------------------|----------------------------|
| [Offset Date-Time](https://toml.io/en/v1.1.0#offset-date-time) | [`Temporal.ZonedDateTime`] |
| [Local Date-Time](https://toml.io/en/v1.1.0#local-date-time)   | [`Temporal.PlainDateTime`] |
| [Local Date](https://toml.io/en/v1.1.0#local-date)             | [`Temporal.PlainDate`]     |
| [Local Time](https://toml.io/en/v1.1.0#local-time)             | [`Temporal.PlainTime`]     |

#### Temporal to TOML type mapping

| Temporal type               | TOML type                                                      | Notes                                                                            |
|-----------------------------|----------------------------------------------------------------|----------------------------------------------------------------------------------|
| [`Temporal.Duration`]       | **Unsupported** (throws)                                       | There is an ongoing [feature request][toml-lang/toml#514] and an [active proposal][toml-lang/toml#1105]. Note that the current draft does not allow multi-part values (e.g. `1min 20sec`), making it likely that `Duration` will not always be convertible to a TOML value. |
| [`Temporal.Instant`]        | [Offset Date-Time](https://toml.io/en/v1.1.0#offset-date-time) | Always in UTC.                                                                    |
| [`Temporal.PlainDate`]      | [Local Date](https://toml.io/en/v1.1.0#local-date)             | Calendar info lost, [see below](#iana-timezones-and-calendars).                   |
| [`Temporal.PlainDateTime`]  | [Local Date-Time](https://toml.io/en/v1.1.0#local-date-time)   | Calendar info lost, [see below](#iana-timezones-and-calendars).                   |
| [`Temporal.PlainMonthDay`]  | **Unsupported** (throws)                                       |                                                                                   |
| [`Temporal.PlainTime`]      | [Local Time](https://toml.io/en/v1.1.0#local-time)             |                                                                                   |
| [`Temporal.PlainYearMonth`] | **Unsupported** (throws)                                       |                                                                                   |
| [`Temporal.ZonedDateTime`]  | [Offset Date-Time](https://toml.io/en/v1.1.0#offset-date-time) | IANA timezone and calendar info lost, [see below](#iana-timezones-and-calendars). |

##### IANA timezones and calendars

`ZonedDateTime` objects may have 2 different types of timezone identifier attached to them: either an offset such as
`+02:00`, or an [IANA Time Zone Identifier](https://www.iana.org/time-zones) such as `Europe/Paris`. The latter carries
information about the currently observed offset in that region, daylight savings policies, and other timekeeping quirks
such as leap seconds. It is a much more precise information than the offset alone. Additionally, `ZonedDateTime` allows
keeping track of a specific calendar to use, such as for example the *Japanese imperial era*.

TOML can only represent offsets, not precise timezones nor a calendar[^tz-request]. As such, when serializing a
`ZonedDateTime`, this information is **lost** and only the offset is preserved; effectively treating the `ZonedDateTime`
as if it were an `Instant`. To prevent silent loss of timezone information, the `strictTemporal` option can be
enabled to throw an error instead. Timezones that aren't simple offsets, or objects using a calendar that isn't
the default ISO 8601 will be rejected.

[^tz-request]: There was a request to support the [RFC 9557] syntax, but it has been rejected. See [toml-lang/toml#1034].

#### TomlDate object
> [!NOTE]
> This object is not formally deprecated yet, but it is a legacy API. It will be deprecated in v2 and removed in v3.

The object directly inherits the JavaScript `Date` object, with a handful of extra APIs for distinguishing between
different types of time components.

`TomlDate` preserves the offset, whereas the native `Date` object usually normalises everything to UTC.

> [!CAUTION]
> Unlike the [Temporal API] which supports nanosecond precision, `Date` is limited to millisecond precision.

```js
import { TomlDate } from 'smol-toml'

// Offset Date Time
const date = new TomlDate('1979-05-27T07:32:00.000-08:00')
console.log(date.isDateTime(), date.isDate(), date.isTime(), date.isLocal()) // ~> true, false, false, false
console.log(date.toISOString()) // ~> 1979-05-27T07:32:00.000-08:00

// Local Date Time
const date = new TomlDate('1979-05-27T07:32:00.000')
console.log(date.isDateTime(), date.isDate(), date.isTime(), date.isLocal()) // ~> true, false, false, true
console.log(date.toISOString()) // ~> 1979-05-27T07:32:00.000

// Local Date
const date = new TomlDate('1979-05-27')
console.log(date.isDateTime(), date.isDate(), date.isTime(), date.isLocal()) // ~> false, true, false, true
console.log(date.toISOString()) // ~> 1979-05-27

// Local Time
const date = new TomlDate('07:32:00')
console.log(date.isDateTime(), date.isDate(), date.isTime(), date.isLocal()) // ~> false, false, true, true
console.log(date.toISOString()) // ~> 07:32:00.000
```

You can also wrap a native `Date` object and specify using different methods depending on the type of date you wish
to represent:

```js
import { TomlDate } from 'smol-toml'

const jsDate = new Date()

const offsetDateTime = TomlDate.wrapAsOffsetDateTime(jsDate)
const localDateTime = TomlDate.wrapAsLocalDateTime(jsDate)
const localDate = TomlDate.wrapAsLocalDate(jsDate)
const localTime = TomlDate.wrapAsLocalTime(jsDate)
```

[Temporal API]: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Temporal
[`Temporal.Duration`]: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Temporal/Duration
[`Temporal.Instant`]: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Temporal/Instant
[`Temporal.PlainDate`]: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainDate
[`Temporal.PlainDateTime`]: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainDateTime
[`Temporal.PlainMonthDay`]: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainMonthDay
[`Temporal.PlainTime`]: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainTime
[`Temporal.PlainYearMonth`]: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Temporal/PlainYearMonth
[`Temporal.ZonedDateTime`]: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime

[toml-lang/toml#514]: https://github.com/toml-lang/toml/issues/514
[toml-lang/toml#1034]: https://github.com/toml-lang/toml/issues/1034
[toml-lang/toml#1105]: https://github.com/toml-lang/toml/issues/1105

[RFC 9557]: https://www.rfc-editor.org/info/rfc9557
