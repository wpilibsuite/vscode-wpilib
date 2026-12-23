'use strict';

import * as assert from 'assert';
import {
  isNewerProjectVersion,
  isNewerVersion,
  parseProjectVersion,
  stripProjectVersionNonBreaking,
} from '../versions';

class TestData {
  public readonly a: string;
  public readonly b: string;
  public readonly result: boolean;

  constructor(a: string, b: string, result: boolean) {
    this.a = a;
    this.b = b;
    this.result = result;
  }
}

const data = [
  new TestData('2', '1', true),
  new TestData('1', '2', false),
  new TestData('5.10.0', '5.9.0', true),
  new TestData('5.9.0', '5.9.0-1', true),
  new TestData('5.9.0', '5.9', true),
  new TestData('5.9.1', '5.9', true),
  new TestData('5.9', '5.9.0', false),
  new TestData('5.9', '5.9.1', false),
  new TestData('5.10.0', '5.9.0-1', true),
  new TestData('5.8.0', '5.9.0-1', false),
  new TestData('5.8.0-1', '5.8.0-2', false),
  new TestData('2019.1.1', '2019.1.1-beta-1', true),
  new TestData('2019.1.1-beta-2', '2019.1.1-beta-1', true),
  new TestData('2019.1.1-beta-2b', '2019.1.1-beta-2', true),
  new TestData('2019.1.1-beta-2b', '2019.1.1-beta-2a', true),
  new TestData('2019.1.1-beta-3', '2019.1.1-beta-2a', true),
  new TestData('2019.1.1-beta-3a', '2019.1.1-beta-2a', true),
  new TestData('2019.1.1-beta-3a', '2019.1.1-beta-3', true),
  new TestData('2019.1.1-beta-3', '2019.1.1-beta-3-pre5', true),
  new TestData('2019.1.1-beta-3-pre7', '2019.1.1-beta-3-pre6', true),
  new TestData('2019.1.1-beta-3a', '2019.1.1-beta-3-pre1', true),
  new TestData('2019.4.1', '0', true),
];

suite('Version Tests', () => {
  data.forEach((x) => {
    test(`Version Test: a: ${x.a} b: ${x.b} result: ${x.result}`, () => {
      assert.strictEqual(isNewerVersion(x.a, x.b), x.result);
    });
    test(`Invert Version Test: a: ${x.a} b: ${x.b} result: ${!x.result}`, () => {
      assert.strictEqual(!isNewerVersion(x.a, x.b), !x.result);
    });
    test(`Reverse Version Test: a: ${x.b} b: ${x.a} result: ${!x.result}`, () => {
      assert.strictEqual(isNewerVersion(x.b, x.a), !x.result);
    });
    test(`Reverse Invert Version Test: a: ${x.b} b: ${x.a} result: ${x.result}`, () => {
      assert.strictEqual(!isNewerVersion(x.b, x.a), x.result);
    });
  });
});

class EqualTestData {
  public readonly a: string;
  public readonly b: string;

  constructor(a: string, b: string) {
    this.a = a;
    this.b = b;
  }
}

const equalData = [
  new EqualTestData('0', '0'),
  new EqualTestData('0.0', '0.0'),
  new EqualTestData('0.0.0', '0.0.0'),
  new EqualTestData('0.0.0-0', '0.0.0-0'),
];

suite('Equal Version Tests', () => {
  equalData.forEach((x) => {
    test(`Version Test: a: ${x.a} b: ${x.b}`, () => {
      assert.strictEqual(isNewerVersion(x.a, x.b), false);
    });
    test(`Invert Version Test: a: ${x.a} b: ${x.b}`, () => {
      assert.strictEqual(!isNewerVersion(x.a, x.b), true);
    });
    test(`Reverse Version Test: a: ${x.b} b: ${x.a}`, () => {
      assert.strictEqual(isNewerVersion(x.b, x.a), false);
    });
    test(`Reverse Invert Version Test: a: ${x.b} b: ${x.a}`, () => {
      assert.strictEqual(!isNewerVersion(x.b, x.a), true);
    });
  });
});

suite('Project Version Scheme Tests', () => {
  test('Parses all four version fields', () => {
    assert.deepStrictEqual(parseProjectVersion('2027.1-2.3'), {
      imageBreaking: 1,
      version: '2027.1-2.3',
      wpilibBreaking: 2,
      wpilibNonBreaking: 3,
      year: 2027,
    });
  });

  test('Parses a version without the nonbreaking field', () => {
    assert.deepStrictEqual(parseProjectVersion('2027.1-2'), {
      imageBreaking: 1,
      version: '2027.1-2',
      wpilibBreaking: 2,
      year: 2027,
    });
  });

  test('Preserves the prerelease qualifier in the full version', () => {
    assert.deepStrictEqual(parseProjectVersion('2027.1-1.0-beta'), {
      imageBreaking: 1,
      version: '2027.1-1.0-beta',
      wpilibBreaking: 1,
      wpilibNonBreaking: 0,
      year: 2027,
    });
  });

  test('Strips the nonbreaking field and prerelease qualifier', () => {
    assert.strictEqual(stripProjectVersionNonBreaking('2027.1-2.3'), '2027.1-2');
    assert.strictEqual(stripProjectVersionNonBreaking('2027.1-2'), '2027.1-2');
    assert.strictEqual(stripProjectVersionNonBreaking('2027.1-1.0-beta'), '2027.1-1');
    assert.strictEqual(stripProjectVersionNonBreaking('2027.1-1-alpha'), '2027.1-1');
    assert.strictEqual(stripProjectVersionNonBreaking('2027.1-1.1-rc'), '2027.1-1');
    assert.strictEqual(stripProjectVersionNonBreaking('invalid'), 'invalid');
  });

  test('Rejects versions outside the scheme', () => {
    for (const version of [
      '',
      '2027',
      '2027_beta1',
      '2027.1',
      '2027.1-1.0.1',
      '2027.1-1.x',
      '2027.1-1.0-beta-1',
      '2027.1-1.0-gamma',
      '2027.a-1.0',
      '2027.01-1.0',
      '2027.1-01.0',
      '2027.1-1.01',
    ]) {
      assert.strictEqual(parseProjectVersion(version), undefined, version);
    }
  });

  const comparisonData: Array<[string, string, boolean]> = [
    ['2027.1-1.0', '2027.1-1.0', false],
    ['2027.1-1.1', '2027.1-1.0', false],
    ['2027.1-1.0', '2027.1-1.1', false],
    ['2027.1-1.0-beta', '2027.1-1', false],
    ['2027.1-2.0-beta', '2027.1-1', true],
    ['2027.1-2', '2027.1-1.0-beta', true],
    ['2027.1-2.0', '2027.1-1.9', true],
    ['2027.1-2', '2027.1-1.9', true],
    ['2027.1-1.0', '2027.1-2.0', false],
    ['2027.10-1.0', '2027.9-9.9', true],
    ['2027.1-9.9', '2027.10-1.0', false],
    ['2027.20-1.0', '2027.10-1.0', true],
    ['2028.1-1.0', '2027.20-9.9', true],
    ['2026.20-9.9', '2027.1-1.0', false],
    ['bad-version', '2027.1-1.0', false],
    ['2027.1-1.0', 'bad-version', false],
  ];

  comparisonData.forEach(([newer, older, expected]) => {
    test(`isNewerProjectVersion(${newer}, ${older}) is ${expected}`, () => {
      assert.strictEqual(isNewerProjectVersion(newer, older), expected);
    });
  });
});
